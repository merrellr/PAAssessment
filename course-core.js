/* course-core.js: the Complete Course to Product Management (course.html), PM 110 to PM 440.
   Pure logic only (no Firebase, no page code), tested in tests/course-core.test.mjs. The text is in course-content.js.

   - Progress is kept on the person's own record: progress/{uid}.course = { done: { moduleId: { at } }, last }.
   - Signed out, the same record is kept in this browser (pa_course) and merged into the account at sign in,
     so nothing done before signing in is lost.
   - Every module is open: people are trusted to go in any order. The course suggests the next one.
   - Each module's lab opens the matching toolkit on www with the lab's name as the title.
   Visible text uses no hyphens or dashes. */
(function (root) {
  'use strict';
  const KIT_FILE = { rice: 'rice-scoring', moscow: 'moscow-prioritization', kano: 'kano-model', aarrr: 'aarrr-funnel', jtbd: 'jobs-to-be-done', swot: 'swot-analysis' };
  const KIT_NAME = { rice: 'RICE Scoring', moscow: 'MoSCoW Scope Triage', kano: 'Kano Model', aarrr: 'AARRR Funnel', jtbd: 'Jobs to Be Done', swot: 'SWOT Analysis' };
  const WWW = 'https://www.productadvisory.co/';
  const content = () => root.CourseContent || { LEVELS: [], modules: [] };
  const ID = /^pm[1-4][0-9]{2}$/;

  const levels = () => content().LEVELS;
  const all = () => content().modules;
  const inLevel = (n) => all().filter(m => m.level === n);
  const find = (id) => all().find(m => m.id === id) || null;
  const minutes = (n) => (n ? inLevel(n) : all()).reduce((s, m) => s + (Number(m.minutes) || 0), 0);

  function clean(raw) {
    const out = { done: {}, last: '' };
    if (!raw || typeof raw !== 'object') return out;
    const d = raw.done && typeof raw.done === 'object' ? raw.done : {};
    Object.keys(d).forEach(id => {
      if (!ID.test(id) || !find(id) || !d[id] || typeof d[id] !== 'object') return;
      const at = typeof d[id].at === 'string' && !isNaN(Date.parse(d[id].at)) ? d[id].at.slice(0, 40) : '';
      if (at) out.done[id] = { at: at };
    });
    if (ID.test(raw.last) && find(raw.last)) out.last = raw.last;
    return out;
  }
  const isDone = (r, id) => !!(r && r.done && r.done[id]);
  function count(r, n) {
    const list = n ? inLevel(n) : all();
    return { done: list.filter(m => isDone(r, m.id)).length, total: list.length };
  }
  // The next module to do: the one last opened if it is not done yet, else the first not done after it,
  // else the first not done at all.
  function next(r) {
    const list = all(), i = list.findIndex(m => m.id === (r && r.last));
    if (i > -1 && !isDone(r, list[i].id)) return list[i];
    const after = list.slice(i + 1).find(m => !isDone(r, m.id));
    return after || list.find(m => !isDone(r, m.id)) || null;
  }
  const after = (id) => { const list = all(), i = list.findIndex(m => m.id === id); return i > -1 ? list[i + 1] || null : null; };
  const before = (id) => { const list = all(), i = list.findIndex(m => m.id === id); return i > 0 ? list[i - 1] : null; };

  function open(r, id) {
    const c = clean(r);
    if (find(id)) c.last = id;
    return c;
  }
  function markDone(r, id, at) {
    const c = clean(r);
    if (!find(id)) return c;
    c.done[id] = { at: String(at || new Date().toISOString()).slice(0, 40) };
    c.last = id;
    return c;
  }
  function undo(r, id) { const c = clean(r); delete c.done[id]; return c; }
  // This browser's copy and the account's, as one: done in either counts, keeping the earlier date.
  function merge(a, b) {
    const x = clean(a), y = clean(b), out = { done: Object.assign({}, x.done), last: y.last || x.last };
    Object.keys(y.done).forEach(id => { if (!out.done[id] || y.done[id].at < out.done[id].at) out.done[id] = y.done[id]; });
    return out;
  }
  const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

  // The lab: the toolkit page, opened with the lab's name as its title (the same hand off the selector uses)
  function b64(str) {
    const b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(str))) : Buffer.from(str, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function labUrl(m, base) {
    if (!m || !KIT_FILE[m.kit]) return '';
    return (base || WWW) + KIT_FILE[m.kit] + '.html#q=' + b64(JSON.stringify({ c: m.lab.title.slice(0, 100), n: '', q: '' }));
  }
  const moduleUrl = (id) => '/course?m=' + id;
  const kitName = (k) => KIT_NAME[k] || '';

  root.CourseCore = { KIT_FILE, KIT_NAME, WWW, levels, all, inLevel, find, minutes, clean, isDone, count, next, after, before,
    open, markDone, undo, merge, same, labUrl, moduleUrl, kitName };
})(typeof window !== 'undefined' ? window : globalThis);
