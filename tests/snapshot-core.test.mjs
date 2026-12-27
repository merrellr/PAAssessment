// Tests for snapshot-core.js (the Shareable Progress Card and Board Summary).   Run:  node --experimental-default-type=module tests/snapshot-core.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../snapshot-core.js');

let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const pct = (o) => Object.assign({ discovery: 60, strategy: 60, prioritization: 60, execution: 60, stakeholder: 60, aiIndividual: 60, aiOrg: 60 }, o);

console.log('--- the seven area profile ---');
const p = S.profile(pct({ discovery: 81.4, aiOrg: 12 }));
t('seven rows in the skill check order, rounded', p.length === 7 && p[0].area === 'discovery' && p[0].pct === 81 && p[6].pct === 12);
t('each row has a level', p[0].level === 'Advanced' && p[6].level === 'Limited');
t('a profile missing an area is not drawn', S.profile({ discovery: 50 }) === null && S.profile(null) === null);

console.log('--- the anonymized team benchmark ---');
const member = (o, i) => ({ identity: { name: 'Fake Person ' + i, email: 'fake' + i + '@example.com' }, answers: { q1: 'private answer ' + i }, assessment: { categoryPct: pct(o) } });
const team = [member({ discovery: 40 }, 1), member({ discovery: 60 }, 2), member({ discovery: 80 }, 3), { identity: { name: 'Not assessed' } }];
const b = S.benchmark(team);
t('averages the members who took the skill check', b.n === 3 && b.rows[0].pct === 60 && b.overall === 60);
const out = JSON.stringify(b);
t('no names, emails or answers come out', !/Fake Person|example\.com|private answer|identity|answers/.test(out), out);
t('fewer than three people: no benchmark, so no one can be singled out', S.benchmark(team.slice(0, 2)).tooFew === true && S.benchmark(team.slice(0, 2)).rows === null);
t('plain score objects work too', S.benchmark([pct({}), pct({}), pct({ aiOrg: 0 })]).rows[6].pct === 40);

console.log('--- completed work ---');
const c = S.completed({ scorecard: { doneAt: '2026-11-02T10:00:00Z' }, bogus: { doneAt: '2026-01-01' } },
  [{ tool: 'templates', title: 'Launch plan for the Example app', updatedAt: Date.UTC(2026, 11, 1) }, { tool: 'impact', title: 'Q1 initiatives', summary: 'Three of five scored high', updatedAt: Date.UTC(2026, 11, 5) }, { tool: 'scorecard', title: 'Not counted here' }]);
t('finished artifacts and saved templates are Playbook Templates, newest first', c.templates.length === 2 && c.templates[0].title === 'Launch plan for the Example app' && c.templates[1].title === 'Feature Prioritization Scorecard');
t('Impact Score summaries keep their title and summary', c.impact.length === 1 && c.impact[0].summary === 'Three of five scored high');
t('unknown artifacts and other tools are left out', !JSON.stringify(c).includes('bogus') && !JSON.stringify(c).includes('Not counted'));

console.log('--- the share link ---');
const code = S.shareCode({ rows: p, templates: 2, impact: 1, date: '2026-12-27', team: 0 });
const back = S.readShare(code);
t('a share code reads back to the same scores and counts', back && back.rows.map((r) => r.pct).join() === p.map((r) => r.pct).join() && back.templates === 2 && back.impact === 1 && back.date === '2026-12-27');
t('the code is short and URL safe', code.length < 80 && /^[A-Za-z0-9_-]+$/.test(code));
const decoded = Buffer.from(code.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
t('it holds numbers only: no names, emails or titles', /^[0-9.~]+$/.test(decoded), decoded);
t('a team card says how many people', S.readShare(S.shareCode({ rows: p, templates: 0, impact: 0, date: '', team: 12 })).team === 12);
t('anything else is refused', S.readShare('') === null && S.readShare('not a code!') === null && S.readShare(Buffer.from('1~200.1.1.1.1.1.1~0~0~~0').toString('base64')) === null && S.readShare(Buffer.from('<script>').toString('base64')) === null);

console.log('--- no dashes in what people see ---');
const visible = [].concat(Object.values(S.AREAS), Object.values(S.TEXT));
const dashed = visible.filter((s) => /[-\u2013\u2014]/.test(s));
t('no hyphens, en dashes or em dashes', dashed.length === 0, dashed.join(' | '));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
