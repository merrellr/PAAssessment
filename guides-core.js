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

  /* ---------------------------------------------------------------- assigned guides (trainings)
     A company admin can assign a published guide to the team, with an optional due date and note. These sit in
     the same orgAssignments/{orgId} list as assigned courses, marked kind: 'guide':
       { id, kind: 'guide', guide: guideId, title: 'snapshot of the title', due: 'YYYY-MM-DD' or '', note, assignedAt }
     The course logic (assignments-core.js, also used by the Apps Script) skips anything without a known course, so
     these never reach it; and a page that saves the list keeps both kinds (withGuides). Dates and labels come from
     AssignmentsCore. */
  const GUIDE_ID = /^[A-Za-z0-9_-]{1,80}$/;
  const AC = () => root.AssignmentsCore;

  // Assigned guides from the stored list: well formed, one per guide (the first), at most AssignmentsCore.MAX.
  function assignedGuides(items) {
    const A = AC(), out = [], seen = {};
    (Array.isArray(items) ? items : []).forEach(it => {
      if (!it || typeof it !== 'object' || it.kind !== 'guide' || out.length >= A.MAX) return;
      const guide = String(it.guide || '');
      if (!GUIDE_ID.test(guide) || seen[guide]) return;
      seen[guide] = true;
      out.push({
        id: /^[A-Za-z0-9_-]{4,40}$/.test(String(it.id || '')) ? String(it.id) : 'g' + guide.slice(0, 30),
        kind: 'guide', guide: guide,
        title: String(it.title || '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Company guide',
        due: A.isDay(it.due) ? it.due : '',
        note: String(it.note || '').replace(/\s+/g, ' ').trim().slice(0, A.NOTE_MAX),
        assignedAt: A.isDay(it.assignedAt) ? it.assignedAt : ''
      });
    });
    return out;
  }

  // The list to save: the assigned courses followed by the assigned guides (both already checked).
  function withGuides(courseItems, guideItems) { return (courseItems || []).concat(guideItems || []); }

  /* Adds one assigned guide. published: [{ id, title }]. Returns { guides } or { error } (a sentence for the admin). */
  function assignGuide(courseItems, guideItems, entry, published, todayIso, id) {
    const A = AC(), list = assignedGuides(guideItems);
    const gid = String((entry && entry.guide) || ''), due = String((entry && entry.due) || '');
    const g = (published || []).find(x => x.id === gid);
    if (!g) return { error: 'Choose a guide.' };
    if (list.some(x => x.guide === gid)) return { error: 'That guide is already assigned. Remove it first to change it.' };
    if ((courseItems || []).length + list.length >= A.MAX) return { error: 'You can have up to ' + A.MAX + ' assignments at a time. Remove a finished one first.' };
    if (due && !A.isDay(due)) return { error: 'Choose a valid due date, or leave it blank.' };
    if (due && due < todayIso) return { error: 'The due date is in the past.' };
    list.push({ id: id, kind: 'guide', guide: gid, title: String(g.title || '').slice(0, 120) || 'Company guide', due: due,
      note: String((entry && entry.note) || '').replace(/\s+/g, ' ').trim().slice(0, A.NOTE_MAX), assignedAt: todayIso });
    return { guides: list };
  }

  function unassignGuide(guideItems, id) { return assignedGuides(guideItems).filter(x => x.id !== id); }

  /* A learner's own view: one card per assigned guide that is still published, to do first (soonest due first).
     record: their orgGuideProgress record; published: [{ id, title }] or null when the list couldn't be read
     (then every assigned guide is shown, with its saved title). */
  function guidesForLearner(guideItems, record, published, todayIso) {
    const A = AC();
    const live = published ? {} : null;
    (published || []).forEach(g => { live[g.id] = g.title; });
    const cards = A.sorted(assignedGuides(guideItems)).filter(x => !live || x.guide in live).map(x => {
      const finished = isDone(record, x.guide), d = A.dueInfo(x.due, todayIso);
      return { id: x.id, guide: x.guide, title: (live && live[x.guide]) || x.title, note: x.note, due: x.due, finished: finished,
        dueLabel: finished ? 'Finished' : d.label, overdue: !finished && d.overdue, soon: !finished && d.soon };
    });
    return cards.filter(c => !c.finished).concat(cards.filter(c => c.finished));
  }

  /* The team's progress on one assigned guide, for the admin. people: [{ uid, name, email }]; records: { uid: record }. */
  function guideTeamProgress(item, people, records, todayIso) {
    const A = AC();
    let finished = 0;
    const behind = [];
    (people || []).forEach(p => { if (isDone((records || {})[p.uid], item.guide)) finished++; else behind.push(p.name || p.email || 'Someone'); });
    behind.sort((a, b) => a.localeCompare(b));
    const n = (people || []).length, d = A.dueInfo(item.due, todayIso);
    return { people: n, finished: finished, pct: n ? Math.round(finished / n * 100) : 0, behind: behind,
      dueLabel: n && finished === n ? 'Everyone has finished' : d.label, overdue: d.overdue && finished < n, soon: d.soon && finished < n };
  }

  root.GuidesCore = { parse, shotIdOf, highlightBox, markDone, isDone, forMember, whoFinished,
    assignedGuides, withGuides, assignGuide, unassignGuide, guidesForLearner, guideTeamProgress };
})(typeof window !== 'undefined' ? window : globalThis);
