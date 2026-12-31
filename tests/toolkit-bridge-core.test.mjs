// Tests for toolkit-bridge-core.js (the assessment to toolkit bridge).   Run:  node --experimental-default-type=module tests/toolkit-bridge-core.test.mjs
import fs from 'node:fs';
globalThis.window = globalThis;
for (const f of fs.readdirSync(new URL('../content/', import.meta.url))) if (f.endsWith('.js')) (0, eval)(fs.readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
await import('../downloads-core.js');
await import('../toolkit-bridge-core.js');
const B = globalThis.ToolkitBridgeCore;

let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2010-\u2015\u2212]/;
const score = (o) => Object.assign({ discovery: 70, strategy: 70, prioritization: 70, execution: 70, stakeholder: 70, aiIndividual: 70, aiOrg: 70 }, o);

console.log('--- every area has its exact download ---');
t('the seven areas', B.ORDER.length === 7);
for (const a of B.ORDER) {
  const d = B.deliverable(a);
  t(a + ': a CSV tracker or a Markdown AI prompt pack', d && (d.fmt === 'csv' ? d.kind === 'CSV tracker' && /\.csv$/.test(d.fileName) : /^AI prompt/.test(d.kind) && /\.md$/.test(d.fileName)), d && d.kind);
  t(a + ': the file has content', d && d.text.length > 80);
  t(a + ': its title, kind and reason have no dashes', d && !DASH.test(d.title + d.kind + d.why), d && d.title);
  if (d && d.fmt === 'csv') {
    t(a + ': CSV headers have no dashes', d.cols.every((c) => !DASH.test(c)), d.cols.join('|'));
    t(a + ': every CSV field is quoted', d.text.trim().split('\r\n').every((line) => /^"(?:[^"]|"")*"(?:,"(?:[^"]|"")*")*$/.test(line)), d.text.split('\r\n')[0]);
  }
}
t('the CSV formats in the mapping are the trackers', ['strategy', 'prioritization', 'execution', 'aiOrg'].every((a) => B.deliverable(a).fmt === 'csv'));
t('the Markdown ones are AI prompt packs or prompts', ['discovery', 'stakeholder', 'aiIndividual'].every((a) => B.deliverable(a).fmt === 'md'));
t('each area has a different file', new Set(B.ORDER.map((a) => B.deliverable(a).fileName)).size === 7);

console.log('--- formula escaping for Excel and Google Sheets ---');
for (const [v, want] of [['=SUM(A1)', '"\'=SUM(A1)"'], ['+1', '"\'+1"'], ['-2', '"\'-2"'], ['@cmd', '"\'@cmd"'], ['\tx', '"\'\tx"'], ['\rx', '"\'\rx"'],
  ['   =1', '"\'   =1"'], ['plain', '"plain"'], ['say "hi"', '"say ""hi"""'], [3, '"3"'], [null, '""']]) t('cell ' + JSON.stringify(v), B.cell(v) === want, B.cell(v));
t('a whole file', B.csv(['A', 'B'], [['=1', 'x,y']]) === '"A","B"\r\n"\'=1","x,y"\r\n');

console.log('--- gaps and the executive summary ---');
const g = B.gaps(score({ prioritization: 20, aiOrg: 30, stakeholder: 40 }));
t('gaps lowest first', g[0].area === 'prioritization' && g[1].area === 'aiOrg' && g[2].area === 'stakeholder');
t('ties keep the area order', B.gaps(score({}))[0].area === 'discovery');
t('no scores, no gaps', B.gaps(null).length === 0 && B.gaps({ x: 1 }).length === 0);
const s = B.summary({ overallPct: 61.6, overallTotal: 43, overallMax: 70, tier: 'Moderate Experience', catPct: score({ prioritization: 20, aiOrg: 30, stakeholder: 40 }) });
t('the summary has the score', /Score: 62% overall \(43 of 70\), Moderate Experience/.test(s), s);
t('the summary lists the top three gaps', /1\. Prioritization and Tradeoffs, 20%\n2\. AI Fluency, Organizational, 30%\n3\. Stakeholder Communication and Influence, 40%/.test(s), s);
t('the summary names the next deliverable and where to get it', /Next deliverable: Initiative ROI Scorecard \(CSV tracker\)/.test(s) && /templates#initiative_roi/.test(s), s);
t('the summary has no dashes outside the address', !DASH.test(s.replace(/https:\/\/\S+/g, '')), s);
t('a summary without scores still reads', /Score: 0% overall/.test(B.summary({})) && !/Top gaps/.test(B.summary({})));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
