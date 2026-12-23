// Tests for guides-core.js (company guides inside Learning).
// Run: node tests/guides-core.test.mjs
import '../assignments-core.js';
import '../guides-core.js';
const G = globalThis.GuidesCore;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };

const doc = (steps, over = {}) => Object.assign({ title: 'Submit an expense', description: 'For new starters', updatedByName: 'Ann', doc: JSON.stringify({ title: 'x', steps }) }, over);
const g = G.parse('g1', doc([
  { order: 2, title: 'Click Save', body: 'Bottom right.', action: 'click', screenshot: { storagePath: 'local:step_abcd.png', width: 1600, height: 900 }, highlight: { x: 1200, y: 800, width: 200, height: 50 } },
  { order: 1, title: 'Type the merchant', action: 'input', syntheticSampleValue: 'Coffee Example', screenshot: { storagePath: 'sample://step-1' } },
  { order: 3, title: '', action: 'teleport' },
]));
t('a stored guide reads back with its steps in order', g && g.steps.map(s => s.title).join('|') === 'Type the merchant|Click Save|Step 3');
t('the title and description come from the stored fields', g.title === 'Submit an expense' && g.description === 'For new starters');
t('only screenshots the guide site stored are fetched', g.steps[1].shotId === 'step_abcd' && g.steps[0].shotId === null);
t('unknown step kinds become clicks; sample values kept for typing steps', g.steps[2].action === 'click' && g.steps[0].sample === 'Coffee Example' && g.steps[1].sample === '');
t('a damaged document is skipped', G.parse('bad', { doc: '{oops' }) === null && G.parse('none', {}) === null);
const box = G.highlightBox(g.steps[1]);
t('the highlight becomes percentages of the screenshot', box.left === 75 && Math.round(box.top) === 89 && box.width === 12.5);
t('no highlight, no box', G.highlightBox(g.steps[0]) === null);
const rec = G.markDone(null, 'g1', 'Jane', '2026-12-04T10:00:00Z');
t('finishing a guide records when', G.isDone(rec, 'g1') && !G.isDone(rec, 'g2') && rec.name === 'Jane');
const g2 = { id: 'g2', title: 'Approve a request', steps: [] };
t('guides not yet finished come first', G.forMember([g, g2], rec).map(x => x.id).join() === 'g2,g1');
const rows = G.whoFinished([g, g2], [{ uid: 'u1', name: 'Jane' }, { uid: 'u2', name: 'Ben' }], { u1: rec });
t('the company sees who has finished each guide', rows[0].done.join() === 'Jane' && rows[0].todo.join() === 'Ben' && rows[0].pct === 50 && rows[1].done.length === 0);

// Assigned guides (trainings), stored next to assigned courses in orgAssignments
{
  const A = globalThis.AssignmentsCore;
  const pub = [{ id: 'guide_abc123', title: 'Submit an expense' }, { id: 'guide_def456', title: 'Approve a request' }];
  const courses = [{ id: 'a1', course: 'discovery-novice', due: '', note: '', assignedAt: '2026-12-01' }];
  const r = G.assignGuide(courses, [], { guide: 'guide_abc123', due: '2026-12-20', note: '  Before   payday ' }, pub, '2026-12-08', 'gid1');
  t('a published guide can be assigned, with a due date and a note', r.guides && r.guides[0].kind === 'guide' && r.guides[0].title === 'Submit an expense' && r.guides[0].note === 'Before payday' && r.guides[0].assignedAt === '2026-12-08');
  t('it can only be a published guide, assigned once', G.assignGuide(courses, [], { guide: 'nope' }, pub, '2026-12-08', 'x').error === 'Choose a guide.'
    && /already assigned/.test(G.assignGuide(courses, r.guides, { guide: 'guide_abc123' }, pub, '2026-12-08', 'x').error));
  t('no due date in the past', /in the past/.test(G.assignGuide(courses, [], { guide: 'guide_def456', due: '2026-12-01' }, pub, '2026-12-08', 'x').error));
  const full = Array.from({ length: A.MAX - 1 }, (_, i) => ({ id: 'c' + i, course: 'x' }));
  t('courses and guides together stay within the limit of ' + A.MAX, /up to 20/.test(G.assignGuide(full, r.guides, { guide: 'guide_def456' }, pub, '2026-12-08', 'x').error));
  const stored = G.withGuides(courses, r.guides);
  t('saving keeps both kinds; the course logic still sees only the course', stored.length === 2 && A.normalize(stored, { 'discovery-novice': 5 }).length === 1);
  t('reading back keeps only well-formed guide entries, once each', G.assignedGuides(stored.concat([{ kind: 'guide', guide: 'bad id!' }, { kind: 'guide', guide: 'guide_abc123' }, null])).length === 1);
  t('removing one leaves the rest', G.unassignGuide(r.guides, 'gid1').length === 0);

  const two = G.assignGuide(courses, r.guides, { guide: 'guide_def456', due: '2026-12-09' }, pub, '2026-12-08', 'gid2').guides;
  const rec2 = G.markDone(null, 'guide_abc123', 'Jane', '2026-12-08T10:00:00Z');
  const cards = G.guidesForLearner(two, rec2, pub, '2026-12-08');
  t('a learner sees what is left first, with the due date', cards.map(c => c.guide).join() === 'guide_def456,guide_abc123' && cards[0].dueLabel === 'Due tomorrow' && cards[0].soon && cards[1].finished && cards[1].dueLabel === 'Finished');
  t('a guide that is no longer published drops off', G.guidesForLearner(two, rec2, [pub[0]], '2026-12-08').length === 1);
  t('if the guide list could not be read, the saved titles are shown', G.guidesForLearner(two, null, null, '2026-12-08').length === 2);
  const tp = G.guideTeamProgress(two[0], [{ uid: 'u1', name: 'Jane' }, { uid: 'u2', name: 'Ben' }, { uid: 'u3', email: 'c@x.com' }], { u1: rec2 }, '2026-12-08');
  t('the admin sees how many have finished, and who has not', tp.finished === 1 && tp.people === 3 && tp.pct === 33 && tp.behind.join() === 'Ben,c@x.com' && tp.dueLabel === 'Due Dec 20');
  t('everyone finished: said plainly', G.guideTeamProgress(two[0], [{ uid: 'u1', name: 'Jane' }], { u1: rec2 }, '2026-12-30').dueLabel === 'Everyone has finished');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
