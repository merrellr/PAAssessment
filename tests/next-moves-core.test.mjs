// Tests for next-moves-core.js (Recommended Next Moves).   Run:  node --experimental-default-type=module tests/next-moves-core.test.mjs
import fs from 'node:fs';
globalThis.window = globalThis;
for (const f of fs.readdirSync(new URL('../content/', import.meta.url))) if (f.endsWith('.js')) (0, eval)(fs.readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
await import('../topics-core.js');
await import('../saved-core.js');
await import('../downloads-core.js');
await import('../next-moves-core.js');
const N = globalThis.NextMovesCore, D = globalThis.DownloadsCore, S = globalThis.SavedCore;

let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const score = (o) => Object.assign({ discovery: 70, strategy: 70, prioritization: 70, execution: 70, stakeholder: 70, aiIndividual: 70, aiOrg: 70 }, o);

console.log('--- the gap mapping ---');
let m = N.nextMoves(score({ prioritization: 20, aiOrg: 30 }));
t('the two lowest areas, lowest first', m.length === 2 && m[0].area === 'prioritization' && m[1].area === 'aiOrg');
t('low Prioritization runs the Feature Prioritization Scorecard', m[0].tool.id === 'scorecard' && m[0].tool.url === '/my-tools?new=scorecard');
t('low AI Fluency, Organizational gets the AI PRD and Guardrail Builder pack', m[1].pack === 'pack_ai_prd' && /Guardrail/.test(D.find('pack_ai_prd').t));
t('each move has a Compass starter with its own id', m[0].starter.id === 'nm_prioritization' && m[1].starter.id === 'nm_aiorg');
m = N.nextMoves(score({ strategy: 10, prioritization: 15 }));
t('two areas never get the same pack', m[0].pack === 'pack_portfolio_roi' && m[1].pack === 'pack_ai_prd');
m = N.nextMoves(score({ aiIndividual: 10, aiOrg: 12 }));
t('the regulated AI starter kit is offered when the first pick is taken', m[0].pack === 'pack_ai_prd' && m[1].pack === 'kit_regulated_ai');
m = N.nextMoves(score({ prioritization: 20, aiOrg: 30 }), (id) => id !== 'pack_portfolio_roi');
t('a pack that cannot be offered is skipped for the next one', m[0].pack === 'pack_ai_prd');
m = N.nextMoves(score({ prioritization: 20, aiOrg: 30 }), () => false);
t('with downloads off the moves keep the tool and the starter, no pack', m.length === 2 && m.every((x) => x.pack === null && x.tool && x.starter));
t('ties keep the area order', N.lowest(score({})).slice(0, 2).join() === 'discovery,strategy');
t('no scores, or only one area, means no moves', N.nextMoves(null).length === 0 && N.nextMoves({ discovery: 10 }).length === 0);
t('scores out of range are clamped', N.nextMoves(score({ execution: -40, stakeholder: 250 }))[0].pct === 0);

console.log('--- every area is complete ---');
for (const a of N.ORDER) {
  const mv = N.MOVES[a];
  t(a + ': a real tool, real packs and a starter under 400 characters', !!N.TOOLS[mv.tool] && mv.packs.every((p) => !!D.find(p)) && mv.starter.length > 40 && mv.starter.length <= 400);
}

console.log('--- Compass starters ---');
t('starter() finds a starter by id, and only real ones', N.starter('nm_execution').area === 'execution' && N.starter('nm_nope') === null && N.starter('pack_ai_prd') === null);

console.log('--- saving ---');
m = N.nextMoves(score({ prioritization: 20, aiOrg: 30 }));
const st = S.pack(N.saveStarter(m[0])), tl = S.pack(N.saveTool(m[0]));
t('the starter saves as a template that opens Compass', st && st.id === 'template_nm_prioritization' && st.data.url === '/compass?prompt=nm_prioritization');
t('the tool saves as a toolkit', tl && tl.id === 'toolkit_move_scorecard' && tl.data.url === '/my-tools?new=scorecard');

console.log('--- no dashes in what people see ---');
const visible = [].concat(Object.values(N.AREAS), Object.values(N.TEXT), Object.values(N.TOOLS).map((x) => x.name + ' ' + x.blurb), N.ORDER.map((a) => N.MOVES[a].starter));
const dashed = visible.filter((s) => /[-\u2013\u2014]/.test(s));
t('no hyphens, en dashes or em dashes', dashed.length === 0, dashed.join(' | '));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
