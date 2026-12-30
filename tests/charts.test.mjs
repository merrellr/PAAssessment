// Tests for the chart helpers: charts.js (Reports and the company dashboard) and coach-charts.js (Practice).   Run:  node tests/charts.test.mjs
import fs from 'node:fs';
globalThis.window = globalThis;
eval(fs.readFileSync(new URL('../charts.js', import.meta.url), 'utf8'));
eval(fs.readFileSync(new URL('../coach-charts.js', import.meta.url), 'utf8'));
const C = globalThis.Charts, CC = globalThis.CoachCharts;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };

// every gridline is a round number that the axis label shows exactly (no 12.5 shown as "13")
const round = (sc) => [1, 2, 5].some(m => { const p = sc.step / m; return Math.abs(Math.log10(p) - Math.round(Math.log10(p))) < 1e-9; });
const ok = (f, vals) => vals.every(v => { const sc = f(v); const n = sc.max / sc.step; return sc.max >= v && Math.abs(n - Math.round(n)) < 1e-9 && n >= 1 && n <= 6 && round(sc); });
t('Practice charts: the axis top is at or above the largest value, in 1 to 6 round steps', ok(CC.scale, [1, 3, 4, 6, 9, 24, 48, 82, 90, 140, 420, 900]));
t('Practice charts: a top of 9 is drawn to 10 in steps of 2, and 24 to 25 in steps of 5', CC.scale(9).max === 10 && CC.scale(9).step === 2 && CC.scale(24).max === 25 && CC.scale(24).step === 5);
t('Reports charts: counts get whole-number steps and an axis that fits them (3 people on 0 to 3, not 0 to 8)', ok(v => C.scale(v, true), [1, 2, 3, 5, 13, 40, 250]) && C.scale(3, true).max === 3 && C.scale(0, true).max >= 3 && C.scale(0.4, true).step === 1);

// every chart question draws, and series on very different scales get a panel each
const html = CC.questions.map(q => CC.svg(q.chart));
t('every Practice chart draws an SVG and a table of its numbers', html.every(h => h.includes('<svg') && h.includes('<table>')));
const votes = CC.svg(CC.questions.find(q => q.id === 'chart:prioritization:2').chart);
t('votes and revenue (very different scales) are drawn as two panels, each named, with no shared legend', votes.includes('class="ch-pt"') && (votes.match(/class="ch-pt"/g) || []).length === 2 && !votes.includes('ch-legend'));
const same = CC.svg(CC.questions.find(q => q.id === 'chart:strategy:1').chart);
t('two series on one scale share one panel and a legend', !same.includes('class="ch-pt"') && same.includes('ch-legend'));
t('no Practice chart uses a second axis that makes two unrelated lines cross', html.every(h => !h.includes('right scale')));
const long = CC.svg(CC.questions.find(q => q.id === 'chart:discovery:1').chart);
t('a long axis label wraps onto two lines instead of running into its neighbour', long.includes('<tspan') && long.includes('>Confusing</tspan>'));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
