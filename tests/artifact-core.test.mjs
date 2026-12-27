// Tests for artifact-core.js (Next best artifact) and assistant-core.js (Compass's grounded Assistant).
// Run:  node tests/artifact-core.test.mjs
import fs from 'node:fs';
globalThis.window = globalThis;
await import('../saved-tools-core.js');
await import('../compass-core.js');
await import('../artifact-core.js');
await import('../assistant-core.js');
await import('../ask-index.js');
await import('../case-index.js');
const A = globalThis.ArtifactCore, S = globalThis.AssistantCore, T = globalThis.SavedToolsCore;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2010-\u2015\u2212]/;
const data = { ask: globalThis.PA_ASK, cases: globalThis.PA_CASES };

console.log('--- the artifacts ---');
t('every area has an artifact', A.ORDER.length === 7 && A.ORDER.every(k => A.ARTIFACTS[A.AREA_ARTIFACT[k]]));
t('the AI areas start with the AI Evaluation and Guardrails Kit', A.AREA_ARTIFACT.aiIndividual === 'guardrails' && A.AREA_ARTIFACT.aiOrg === 'guardrails');
t('toolkit and template names match My Toolkits', Object.keys(A.ARTIFACTS).every(id => { const a = A.ARTIFACTS[id]; return a.kind === 'Kit' || (a.kind === 'Toolkit' ? T.TOOLS[id] && T.TOOLS[id].name === a.name : T.TEMPLATES[id] === a.name); }));
t('links go to real pages', Object.values(A.ARTIFACTS).every(a => fs.existsSync(a.url.slice(1).split('?')[0] + '.html')));
t('visible names, area labels and blurbs have no hyphens or dashes', Object.values(A.ARTIFACTS).every(a => !DASH.test(a.name + a.blurb)) && Object.values(A.AREAS).every(l => !DASH.test(l)));
t('lesson names are cleaned for display', A.label('Prioritization & Trade-offs · AI Fluency — Individual') === 'Prioritization & Trade offs · AI Fluency, Individual');

console.log('--- picking ---');
const pct = { discovery: 70, strategy: 64, prioritization: 40, execution: 80, stakeholder: 55, aiIndividual: 40, aiOrg: 22 };
let p = A.pick(pct);
t('the lowest area wins', p.area === 'aiOrg' && p.id === 'guardrails' && p.pct === 22 && /AI Fluency, Organizational at 22%/.test(p.why));
t('a tie goes to the earlier area', A.pick({ prioritization: 40, aiIndividual: 40 }).area === 'prioritization');
const done = A.markDone({}, 'guardrails', 'aiOrg', '2026-12-27T10:00:00Z');
p = A.pick(pct, done);
t('a finished artifact moves on to the next open area', p.area === 'prioritization' && p.id === 'scorecard' && /lowest open area/.test(p.why));
const all = {}; Object.keys(A.ARTIFACTS).forEach(id => { all[id] = { doneAt: '2026-12-01' }; });
t('all done: the lowest area again, marked done', A.pick(pct, all).allDone && A.pick(pct, all).done && A.pick(pct, all).area === 'aiOrg');
t('no scores, no pick', A.pick(null) === null && A.pick({ nope: 3 }) === null);
t('scores are clamped and rounded', A.pick({ strategy: 140.4, execution: -3 }).pct === 0);

console.log('--- progress ---');
t('the progress patch holds just that artifact', JSON.stringify(A.progressPatch(done, 'guardrails')) === '{"artifacts":{"guardrails":{"doneAt":"2026-12-27T10:00:00Z","area":"aiOrg"}}}');
t('marking twice keeps the first date', A.markDone(done, 'guardrails', 'aiOrg', '2027-01-01').guardrails.doneAt === '2026-12-27T10:00:00Z');
t('device and account merge, earliest first', A.mergeDone({ bbp: { doneAt: '2026-12-10' } }, { bbp: { doneAt: '2026-12-01' }, impact: { doneAt: '2026-12-05' } }).bbp.doneAt === '2026-12-01');
t('unknown artifacts and junk are dropped', Object.keys(A.readDone({ evil: { doneAt: 'x' }, bbp: { doneAt: 5 } })).length === 0 && Object.keys(A.readDone('{bad')).length === 0);
t('saved scores read back', A.readScores(JSON.stringify(A.packScores(pct, '2026-12-27'))).pct.aiOrg === 22 && A.readScores('nope') === null);

console.log('--- the Assistant: starters ---');
t('three starters, named as the learning flow, with no hyphens', S.STARTERS.map(s => s.id).join() === 'next,bias,trade' && S.STARTERS.every(s => !DASH.test(s.label)));
let m = S.starter('next', Object.assign({ scores: A.packScores(pct, '2026-12-27T09:00:00Z'), done: {} }, data));
t('Next best artifact names the gap and the kit, with sources', /AI Fluency, Organizational at 22%/.test(m.t) && m.src[0].u === '/ai-guardrails-kit' && m.cited.includes(1) && m.local);
m = S.starter('next', Object.assign({ scores: null }, data));
t('no scores: it asks for the skill check, and links to it', m.fallback && m.src[0].u === '/' && /skill check/.test(m.t));
m = S.starter('bias', data, 0);
t('Spot the product bias quotes a lesson passage with its link', m.src.length === 1 && /^\/lesson\?course=/.test(m.src[0].u) && /\[1\]/.test(m.t) && !m.fallback);
t('it rotates to a different passage', S.starter('bias', data, 1).src[0].u !== m.src[0].u || S.starter('bias', data, 1).t !== m.t);
m = S.starter('trade', data, 0);
t('Trade off drill uses a case study scenario and lists its options', /^Trade off drill: /.test(m.t) && /Option A: /.test(m.t) && m.src[0].t.startsWith('Case study: ') && m.drill.best > -1);
t('without case studies it falls back to a trade off passage', !S.starter('trade', { ask: data.ask, cases: [] }, 0).fallback);

console.log('--- the Assistant: typed questions ---');
m = S.ask('How do I evaluate an AI agent before rollout?', data);
t('a matching question gets up to three local sources, each cited', !m.fallback && m.src.length >= 1 && m.src.length <= 3 && m.src.every((s, i) => m.t.includes('[' + (i + 1) + ']')));
t('sources are labelled by kind and link to clean addresses', m.src.every(s => /^(Lesson|Guide|Case study|Toolkit|Template|Kit): /.test(s.t) && !/\.html/.test(s.u)));
t('source labels carry no hyphens or dashes', m.src.every(s => !/[\u2014\u2013]/.test(s.t) && !/\w-\w/.test(s.t)));
m = S.ask('quantum chromodynamics gluon lattice', data);
t('no local match: a clear fallback, no sources', m.fallback && m.src.length === 0 && m.t.startsWith(S.FALLBACK));
t('an empty question falls back too', S.ask('   ', data).fallback);
t('toolkits are answerable', S.ask('compare build buy or partner', data).src.some(s => /Build, Buy, or Partner/.test(s.t)));
t('fallback text has no hyphens or dashes', !DASH.test(S.FALLBACK) && !DASH.test(S.fallback('x').t));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
