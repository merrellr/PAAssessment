// Tests for cv-core.js (CV / LinkedIn evidence for My shape).   Run:  node tests/cv-core.test.mjs
import '../cv-core.js';
const C = globalThis.CvCore;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };

const cv = 'Sam Example\nSenior Product Manager\nsam@example.com | +1 (555) 010-0199 | linkedin.com/in/sam-example | 12 Market Street\n' +
  'Led quarterly roadmap planning tied to company OKRs for a team of 9 engineers. Ran 40 customer interviews a year and turned them into themes. ' +
  'Card on file 4111 1111 1111 1111. See https://example.com/portfolio for work.';
const s = C.scrub(cv);
t('the name line is dropped', !/Sam Example/.test(s.split('\n')[0]) && !/^Sam Example/.test(s), s.slice(0, 60));
t('emails, phones, links, long numbers and street addresses are taken out', !/@|555|linkedin\.com|4111|https|Market Street/.test(s) && /\[email\]/.test(s) && /\[phone\]/.test(s) && /\[address\]/.test(s), s);
t('the work itself is kept', /Led quarterly roadmap planning tied to company OKRs/.test(s));
t('capped in length', C.scrub('Long heading line here\n' + 'x '.repeat(20000)).length <= C.MAX_TEXT);
t('too short to read: says so', !C.enough('A short note') && C.enough(s));

const keys = ['s.roadmap', 'd.research', 'p.tradeoff'];
const r = C.clean({ summary: '  A product manager  with roadmap depth. ', items: [
  { key: 's.roadmap', level: 3.2, quote: 'Led quarterly roadmap planning tied to company OKRs' },
  { key: 'd.research', level: 2, quote: 'Interviewed thousands of users in Paris' },
  { key: 'p.tradeoff', level: 9, quote: '' },
  { key: 'made.up', level: 2 },
  { key: 's.roadmap', level: 1 }] }, keys, s, 'linkedin', '2026-12-08T10:00:00Z');
t('known competencies only, whole levels 1 to 4, the first answer for each', JSON.stringify(r.levels) === '{"s.roadmap":3,"d.research":2}', JSON.stringify(r.levels));
t('a quote is kept only when it is really in the CV', r.quotes['s.roadmap'] === 'Led quarterly roadmap planning tied to company OKRs' && !('d.research' in r.quotes));
t('source and summary are tidied', r.source === 'linkedin' && r.summary === 'A product manager with roadmap depth.' && r.at === '2026-12-08T10:00:00Z');
t('nothing usable: null', C.clean({ items: [{ key: 'nope', level: 2 }] }, keys, s) === null && C.clean(null, keys, s) === null);

const saved = Object.assign({}, r, { share: true });
t('reading a saved record back checks it again', JSON.stringify(C.read(Object.assign({}, saved, { levels: { 's.roadmap': 3, 'x.y': 4, 'p.tradeoff': 7 } }), keys).levels) === '{"s.roadmap":3}');
t('the shape gets the levels', JSON.stringify(C.shapeInput(saved, keys)) === JSON.stringify(r.levels) && JSON.stringify(C.shapeInput(null, keys)) === '{}');
t('shared with the company by default (levels and quotes, no summary)', (() => { const f = C.forCompany(Object.assign({}, r), keys); return f && f.levels['s.roadmap'] === 3 && f.quotes['s.roadmap'] && !('summary' in f); })());
t('turned off: the company gets nothing', C.forCompany(Object.assign({}, r, { share: false }), keys) === null);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
