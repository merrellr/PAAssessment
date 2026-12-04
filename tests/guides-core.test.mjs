// Tests for guides-core.js (company guides inside Learning).
// Run: node tests/guides-core.test.mjs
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

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
