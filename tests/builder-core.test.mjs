// Tests for builder-core.js and builder-content.js (the Builder Path).
// Run: node tests/builder-core.test.mjs
import '../builder-content.js';
import '../builder-core.js';
const B = globalThis.BuilderCore, C = globalThis.BuilderContent;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const NOW = '2027-01-01T20:00:00.000Z';
const DASH = /[\u2010-\u2015-]/;

// content
for (const r of B.ROUTE_IDS) {
  t(r + ': three levels of lessons', [1, 2, 3].every(n => B.steps(r, n).length >= 3), [1, 2, 3].map(n => B.steps(r, n).length).join());
  t(r + ': one level fits one sitting (45 to 90 minutes)', [1, 2, 3].every(n => B.minutes(r, n) >= 45 && B.minutes(r, n) <= 90), [1, 2, 3].map(n => B.minutes(r, n)).join());
  t(r + ': every lesson on the route exists', C.routes[r].levels.flat().every(id => !!C.steps[id]));
}
const ids = Object.keys(C.steps);
t('every lesson is on a route', ids.every(id => !!B.routeOf(id)), ids.filter(id => !B.routeOf(id)).join());
t('every lesson has a known tag, a title, a blurb, minutes, sections, watch outs and an apply task with a tool',
  ids.every(id => { const s = C.steps[id]; return B.TAGS.includes(s.tag) && s.title && s.blurb && s.minutes > 0 && s.sections.length >= 2 && s.watch.length && s.apply.task && s.apply.steps.length && s.apply.tool.url.startsWith('/'); }));
const words = (s) => [s.title, s.blurb, ...s.sections.flatMap(x => [x.h, ...(x.p || []), ...(x.list || [])]), ...s.watch, s.apply.task, ...s.apply.steps, s.apply.tool.label].join(' ');
const dashed = ids.filter(id => DASH.test(words(C.steps[id])));
t('no hyphens or dashes in any lesson text', !dashed.length, dashed.join());
t('no hyphens or dashes in route names and leads', B.ROUTE_IDS.every(r => !DASH.test(C.routes[r].name + C.routes[r].who + C.routes[r].lead)) && B.LEVELS.every(l => !DASH.test(l.name + l.lead)));
t('the strategy lesson is shared by both routes', B.find('design', 'strategy') && B.find('engineering', 'strategy'));

// clean
t('clean drops unknown routes, bad ids and entries with no time', JSON.stringify(B.clean({ route: 'sales', done: { dfail: { at: NOW }, 'bad id': { at: NOW }, dprompt: { note: 'x' } } })) === JSON.stringify({ routes: [], route: '', done: { dfail: { at: NOW, note: '' } } }));
t('clean of nothing is an empty record', JSON.stringify(B.clean(null)) === '{"routes":[],"route":"","done":{}}');
t('an older record with one route keeps it as its only choice', JSON.stringify(B.clean({ route: 'design', done: {} }).routes) === '["design"]');
t('chosen routes keep the page order and drop unknown ones', JSON.stringify(B.clean({ routes: ['engineering', 'sales', 'product'] }).routes) === '["product","engineering"]' && B.clean({ routes: ['engineering', 'product'] }).route === 'product');

// choosing several routes
let ch = B.choose(null, ['design', 'product'], 'design');
t('choosing Product and Design keeps both, with Design on screen', JSON.stringify(ch.routes) === '["product","design"]' && ch.route === 'design');
t('switching to another chosen route keeps the choice', B.choose(ch, null, 'product').route === 'product' && B.choose(ch, null, 'product').routes.length === 2);
t('opening a route from a link adds it to the choice', JSON.stringify(B.choose(ch, null, 'engineering').routes) === '["product","design","engineering"]');
t('dropping the route on screen moves to another chosen one', B.choose(ch, ['product'], 'design').route === 'product' && B.choose(ch, ['product'], 'design').routes.join() === 'product');
let shared = B.markDone(B.clean(null), 'product', 'strategy', '', NOW, false).record;
t('a lesson on several routes is done once for all of them', B.isDone(shared, 'strategy') && B.levelCount(shared, 'design', 3).done === 1 && B.levelCount(shared, 'engineering', 3).done === 1 && B.levelCount(shared, 'product', 3).done === 1);
t('a link to a shared lesson prefers a route they chose', B.routeOf('strategy', ['engineering']) === 'engineering' && B.routeOf('strategy') === 'product' && B.routeOf('epair', ['design']) === 'engineering');

// trusted (no company lock): every level open, no note needed
let rec = B.clean(null);
t('on their own, every level is open', [1, 2, 3].every(n => !B.locked(rec, 'design', n, false)));
let r1 = B.markDone(rec, 'design', 'strategy', '', NOW, false);
t('on their own, a level 3 lesson can be marked done first, with no note', r1.record && r1.record.done.strategy.at === NOW && r1.record.route === 'design' && r1.record.routes.join() === 'design');
t('a lesson from the other route is refused', !!B.markDone(rec, 'design', 'epair', '', NOW, false).error);

// company lock
t('with the lock on, level 2 and 3 start locked', B.locked(rec, 'design', 2, true) && B.locked(rec, 'design', 3, true) && !B.locked(rec, 'design', 1, true));
t('with the lock on, a locked lesson cannot be marked done', /order/.test(B.markDone(rec, 'design', 'dproto', 'Built a prototype of onboarding', NOW, true).error || ''));
t('with the lock on, a note is needed', /sentence/.test(B.markDone(rec, 'design', 'dfail', 'ok', NOW, true).error || ''));
for (const s of B.steps('design', 1)) rec = B.markDone(rec, 'design', s.id, 'Applied it to the checkout flow today', NOW, true).record;
t('finishing every level 1 lesson opens level 2, not level 3', B.levelDone(rec, 'design', 1) && !B.locked(rec, 'design', 2, true) && B.locked(rec, 'design', 3, true));
t('undo takes a lesson back and locks level 2 again', B.locked(B.undo(rec, 'dfail'), 'design', 2, true));
t('counts per level and route', B.levelCount(rec, 'design', 1).done === 3 && B.routeCount(rec, 'design').done === 3 && B.routeCount(rec, 'design').total === 10);

// placement and tonight's level
t('the assessment suggests a level from AI Fluency: Individual', B.suggestedLevel(null) === 1 && B.suggestedLevel({ categoryPct: { aiIndividual: 40 } }) === 1
  && B.suggestedLevel({ categoryPct: { aiIndividual: 60 } }) === 2 && B.suggestedLevel({ categoryPct: { aiIndividual: 90 } }) === 3);
t('tonight starts at the suggested level when trusted', B.currentLevel(B.clean(null), 'engineering', false, 2) === 2);
t('with the lock on, tonight starts at level 1 whatever the suggestion', B.currentLevel(B.clean(null), 'engineering', true, 3) === 1);
t('after level 1 is done under the lock, tonight is level 2', B.currentLevel(rec, 'design', true, 1) === 2);
let all = B.clean(null);
for (const s of B.allSteps('design')) all = B.markDone(all, 'design', s.id, '', NOW, false).record;
t('a finished route has no level left', B.currentLevel(all, 'design', false, 1) === 0 && B.nextStep(all, 'design', 3) === null);
t('next lesson and the lesson after', B.nextStep(B.clean(null), 'design', 2).id === 'dproto' && B.after('design', 'worth').id === 'dproto' && B.after('design', 'strategy') === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
