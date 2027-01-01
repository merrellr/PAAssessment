/* builder-core.js: the Builder Path (builder.html). Three routes, Product, Design and Engineering, each three levels
   of short lessons, and every lesson ends with a task to apply it. The lesson text lives in builder-content.js.
   Pure logic only (no Firebase, no page code), tested in tests/builder-core.test.mjs.

   - Progress is kept on the person's own record: progress/{uid}.builder = { routes, route, done: { stepId: { at, note } } }:
     routes are the ones they chose (any of the three), route the one they last looked at. A lesson on more than one
     route is done once for all of them, because done is kept by lesson.
   - On their own, people are trusted: every level is open and they mark lessons applied themselves.
   - A company can turn on lockLevels (orgBuilder/{orgId}): then a level opens once every lesson in the level
     before it is done, and marking a lesson done asks for a sentence on how they applied it.
   - The assessment suggests where to start (AI Fluency: Individual); it never locks or skips anything.
   Visible text uses no hyphens or dashes. */
(function (root) {
  'use strict';

  const LEVELS = [
    { n: 1, name: 'Foundations', lead: 'How AI changes your craft, and the habits to start with.' },
    { n: 2, name: 'Build for real', lead: 'Real builder work: prototypes, evals, agents and shipping safely.' },
    { n: 3, name: 'Lead the change', lead: 'The leadership lens: shared ways of working, strategy and teams.' }
  ];
  const ROUTE_IDS = ['product', 'design', 'engineering'];
  const TAGS = ['Design', 'Engineering', 'Product', 'Leadership'];
  const NOTE_MIN = 12;      // characters, when a company asks how it was applied
  const NOTE_MAX = 1000;

  const content = () => (root.BuilderContent || { routes: {}, steps: {} });

  function route(id) {
    const r = content().routes[id];
    return r ? Object.assign({ id: id }, r) : null;
  }

  // The lessons of one level of a route, in order (ids the content no longer has are skipped).
  function steps(routeId, level) {
    const r = route(routeId), all = content().steps;
    if (!r || !r.levels || !r.levels[level - 1]) return [];
    return r.levels[level - 1].map(id => all[id] ? Object.assign({ id: id, level: level }, all[id]) : null).filter(Boolean);
  }

  function allSteps(routeId) { return LEVELS.reduce((a, l) => a.concat(steps(routeId, l.n)), []); }
  function minutes(routeId, level) { return steps(routeId, level).reduce((s, x) => s + (Number(x.minutes) || 0), 0); }
  function find(routeId, stepId) { return allSteps(routeId).find(s => s.id === stepId) || null; }
  // Which route a lesson belongs to, for links that name only the lesson: the first of `prefer` that has it, else any.
  function routeOf(stepId, prefer) {
    const order = (prefer || []).filter(r => ROUTE_IDS.indexOf(r) > -1).concat(ROUTE_IDS);
    return order.find(r => !!find(r, stepId)) || '';
  }

  // A stored record as a safe one (anything odd is dropped).
  function clean(raw) {
    const out = { routes: [], route: '', done: {} };
    if (!raw || typeof raw !== 'object') return out;
    out.routes = ROUTE_IDS.filter(r => Array.isArray(raw.routes) && raw.routes.indexOf(r) > -1);
    if (ROUTE_IDS.indexOf(raw.route) > -1){
      out.route = raw.route;
      if (out.routes.indexOf(raw.route) === -1) out.routes = ROUTE_IDS.filter(r => r === raw.route || out.routes.indexOf(r) > -1);   // older records had one route
    } else if (out.routes.length) out.route = out.routes[0];
    const d = raw.done && typeof raw.done === 'object' ? raw.done : {};
    Object.keys(d).forEach(id => {
      if (!/^[a-z0-9]{1,24}$/.test(id) || !d[id] || typeof d[id] !== 'object') return;
      const at = String(d[id].at || '');
      if (!at) return;
      out.done[id] = { at: at.slice(0, 40), note: String(d[id].note || '').slice(0, NOTE_MAX) };
    });
    return out;
  }

  const isDone = (rec, stepId) => !!(rec && rec.done && rec.done[stepId]);
  function levelCount(rec, routeId, level) {
    const s = steps(routeId, level);
    return { done: s.filter(x => isDone(rec, x.id)).length, total: s.length };
  }
  function levelDone(rec, routeId, level) { const c = levelCount(rec, routeId, level); return c.total > 0 && c.done === c.total; }

  // With the company lock on, a level opens once every lesson of the level before is done.
  function locked(rec, routeId, level, lockOn) {
    if (!lockOn || level <= 1) return false;
    return !levelDone(rec, routeId, level - 1) || locked(rec, routeId, level - 1, lockOn);
  }

  // Where the assessment suggests starting: 1, 2 or 3 (AI Fluency: Individual; no result means 1).
  function suggestedLevel(assessmentResult) {
    const pct = Number(assessmentResult && assessmentResult.categoryPct && assessmentResult.categoryPct.aiIndividual);
    if (!isFinite(pct)) return 1;
    return pct > 75 ? 3 : pct > 50 ? 2 : 1;
  }

  // The level to work on tonight: the first open level with a lesson left, from the suggested level on;
  // then any earlier open level with a lesson left; 0 when the route is finished.
  function currentLevel(rec, routeId, lockOn, suggested) {
    const open = LEVELS.map(l => l.n).filter(n => !locked(rec, routeId, n, lockOn) && !levelDone(rec, routeId, n));
    if (!open.length) return 0;
    const from = lockOn ? 1 : (suggested || 1);
    return open.find(n => n >= from) || open[0];
  }

  // The next lesson to open in a level, or null when the level is done.
  function nextStep(rec, routeId, level) { return steps(routeId, level).find(s => !isDone(rec, s.id)) || null; }

  // The lesson after this one on the route (whether done or not), or null at the end.
  function after(routeId, stepId) {
    const list = allSteps(routeId), i = list.findIndex(s => s.id === stepId);
    return i > -1 && i < list.length - 1 ? list[i + 1] : null;
  }

  // Marking a lesson applied: a new record, or { error } saying why not.
  function markDone(rec, routeId, stepId, note, nowIso, lockOn) {
    const s = find(routeId, stepId);
    if (!s) return { error: 'That lesson is not on this route.' };
    if (locked(rec, routeId, s.level, lockOn)) return { error: 'Finish the level before this one first. Your company asks for the levels in order.' };
    const text = String(note || '').trim().slice(0, NOTE_MAX);
    if (lockOn && text.length < NOTE_MIN) return { error: 'Your company asks for a sentence on how you applied this lesson.' };
    const out = choose(rec, null, routeId);
    out.done[stepId] = { at: nowIso, note: text };
    return { record: out };
  }

  // A record with these routes chosen (null keeps the current ones) and `current` as the route on screen.
  // The current route is always one of the chosen ones. With routes given, that choice wins; without, a route
  // opened from a link is added to them.
  function choose(rec, routes, current) {
    const out = clean(rec);
    if (routes) out.routes = ROUTE_IDS.filter(r => routes.indexOf(r) > -1);
    if (!routes && ROUTE_IDS.indexOf(current) > -1 && out.routes.indexOf(current) === -1) out.routes = ROUTE_IDS.filter(r => r === current || out.routes.indexOf(r) > -1);
    out.route = out.routes.indexOf(current) > -1 ? current : out.routes.indexOf(out.route) > -1 ? out.route : (out.routes[0] || '');
    return out;
  }

  function undo(rec, stepId) { const out = clean(rec); delete out.done[stepId]; return out; }

  function routeCount(rec, routeId) {
    const s = allSteps(routeId);
    return { done: s.filter(x => isDone(rec, x.id)).length, total: s.length };
  }

  root.BuilderCore = { LEVELS, ROUTE_IDS, TAGS, NOTE_MIN, NOTE_MAX, route, steps, allSteps, minutes, find, routeOf, clean,
    isDone, levelCount, levelDone, locked, suggestedLevel, currentLevel, nextStep, after, markDone, choose, undo, routeCount };
})(typeof window !== 'undefined' ? window : globalThis);
