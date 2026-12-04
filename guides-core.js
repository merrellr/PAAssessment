// guides-core.js: company guides inside Learning (guides.html, the company dashboard, the home page card).
// Guides are made on guide.productadvisory.co by a company's Guide Admins and stored in orgGuides/{orgId}/guides
// (one JSON string per guide; screenshots under shots/). Members see the published ones; what each person has
// finished is in orgGuideProgress/{orgId}/people/{uid}: { name, guides: { guideId: { doneAt } }, updatedAt }.
// Pure logic only, so it can be tested on its own (tests/guides-core.test.mjs).
(function (root) {
  'use strict';

  // A stored guide document as a plain guide: { id, title, description, steps: [...] } (null if it can't be read)
  function parse(id, data) {
    if (!data || typeof data.doc !== 'string') return null;
    let g;
    try { g = JSON.parse(data.doc); } catch (e) { return null; }
    if (!g || !Array.isArray(g.steps)) return null;
    const steps = g.steps.slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map((s, i) => ({
      n: i + 1,
      title: String(s.title || 'Step ' + (i + 1)).slice(0, 120),
      body: String(s.body || '').slice(0, 2000),
      callout: String(s.callout || '').slice(0, 300),
      action: ['click', 'input', 'select', 'navigate', 'read'].indexOf(s.action) > -1 ? s.action : 'click',
      sample: s.action === 'input' ? String(s.syntheticSampleValue || '').slice(0, 120) : '',
      shotId: shotIdOf(s.screenshot && s.screenshot.storagePath),
      width: Number(s.screenshot && s.screenshot.width) || 1280,
      height: Number(s.screenshot && s.screenshot.height) || 720,
      highlight: s.highlight && isFinite(s.highlight.x) ? { x: +s.highlight.x, y: +s.highlight.y, width: +s.highlight.width, height: +s.highlight.height } : null
    }));
    return { id: id, title: String(data.title || g.title || 'Untitled guide').slice(0, 120), description: String(data.description || g.description || '').slice(0, 300),
      steps: steps, updatedByName: String(data.updatedByName || ''), minutes: Math.max(1, Math.round(steps.length * 0.5)) };
  }

  // Screenshots the guide site stores: a step's "local:<id>.png" path is the shots/<id> document. Others have none here.
  function shotIdOf(path) {
    const m = /^local:([A-Za-z0-9_-]{4,80})\.png$/.exec(String(path || ''));
    return m ? m[1] : null;
  }

  // The highlight as percentages of the screenshot, for a box drawn over it (null if there isn't one)
  function highlightBox(step) {
    const h = step && step.highlight;
    if (!h || !step.width || !step.height || h.width <= 0 || h.height <= 0) return null;
    const pct = (v, of) => Math.max(0, Math.min(100, v / of * 100));
    return { left: pct(h.x, step.width), top: pct(h.y, step.height), width: pct(h.width, step.width), height: pct(h.height, step.height) };
  }

  // A person's progress record with one more guide finished (kept to the 300 most recent)
  function markDone(record, guideId, name, nowIso) {
    const guides = Object.assign({}, (record && record.guides) || {});
    guides[guideId] = { doneAt: nowIso };
    const keys = Object.keys(guides).sort((a, b) => String(guides[b].doneAt).localeCompare(String(guides[a].doneAt))).slice(0, 300);
    const kept = {}; keys.forEach(k => { kept[k] = guides[k]; });
    return { name: String(name || '').slice(0, 100), guides: kept };
  }
  function isDone(record, guideId) { return !!(record && record.guides && record.guides[guideId] && record.guides[guideId].doneAt); }

  // Newest first; guides the person hasn't finished come before the ones they have
  function forMember(guides, record) {
    return guides.slice().sort((a, b) => (isDone(record, a.id) - isDone(record, b.id)) || a.title.localeCompare(b.title));
  }

  // For the company dashboard: per guide, who has finished it among the company's active people
  // people: [{ uid, name }]; records: { uid: progress record }
  function whoFinished(guides, people, records) {
    return guides.map(g => {
      const done = [], todo = [];
      people.forEach(p => { (isDone(records[p.uid], g.id) ? done : todo).push(p.name || 'Someone'); });
      done.sort(); todo.sort();
      return { id: g.id, title: g.title, steps: g.steps.length, done: done, todo: todo, pct: people.length ? Math.round(done.length / people.length * 100) : 0 };
    });
  }

  root.GuidesCore = { parse, shotIdOf, highlightBox, markDone, isDone, forMember, whoFinished };
})(typeof window !== 'undefined' ? window : globalThis);
