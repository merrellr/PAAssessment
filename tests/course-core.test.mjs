// Tests for course-core.js and course-content.js (the Complete Course to Product Management, course.html).
//   Run:  node tests/course-core.test.mjs
import '../course-content.js';
import '../course-core.js';
const C = globalThis.CourseCore, K = globalThis.CourseContent;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2013\u2014]/;

console.log('--- the content ---');
const all = C.all();
t('sixteen modules, four per level', all.length === 16 && [1, 2, 3, 4].every(n => C.inLevel(n).length === 4));
t('codes run PM 110 to PM 440, in order, matching ids and levels', all[0].code === 'PM 110' && all[15].code === 'PM 440' &&
  all.every((m, i) => m.id === m.code.replace(' ', '').toLowerCase() && +m.code.slice(3, 4) === m.level && (i === 0 || m.code > all[i - 1].code)));
t('ids are unique', new Set(all.map(m => m.id)).size === 16);
t('every toolkit is used at least twice', Object.keys(C.KIT_FILE).every(k => all.filter(m => m.kit === k).length >= 2));
t('every module has a lesson, a scenario, a lab and three quiz questions', all.every(m => m.sections.length >= 2 && m.scenario.p.length && m.lab.task && m.lab.steps.length >= 3 && m.quiz.length === 3));
t('every quiz answer points at a real option, with a reason', all.every(m => m.quiz.every(q => q.opts.length >= 3 && q.a >= 0 && q.a < q.opts.length && q.why)));
t('answers are not always the same position', new Set(all.flatMap(m => m.quiz.map(q => q.a))).size >= 3);
t('every lab title names its module', all.every(m => m.lab.title.startsWith(m.code + ' lab')));
const text = (m) => [m.title, m.blurb, m.scenario.title, m.lab.title, m.lab.task].concat(m.scenario.p, m.lab.steps,
  m.sections.flatMap(s => [s.h].concat(s.p || [], s.list || [])), m.quiz.flatMap(q => [q.q, q.why].concat(q.opts)));
t('no hyphens or dashes anywhere people read', !all.some(m => text(m).some(s => DASH.test(s))), all.flatMap(text).filter(s => DASH.test(s)).slice(0, 3).join(' | '));
t('no links or web addresses in the course', !all.some(m => text(m).some(s => /https?:|www\.|\.com\b|\.org\b/i.test(s))));
t('levels are described, with no dashes', K.LEVELS.length === 4 && K.LEVELS.every(L => L.name && L.lead && !DASH.test(L.name + L.lead + L.code)));
t('minutes add up', C.minutes() === all.reduce((s, m) => s + m.minutes, 0) && C.minutes(1) === 80);

console.log('--- progress ---');
let r = C.clean(null);
t('a new record: nothing done, PM 110 is next', C.count(r).done === 0 && C.next(r).id === 'pm110');
r = C.markDone(r, 'pm110', '2027-01-02T10:00:00.000Z');
t('marking a module done counts it and moves next along', C.isDone(r, 'pm110') && C.count(r).done === 1 && C.count(r, 1).done === 1 && C.next(r).id === 'pm120');
r = C.open(r, 'pm310');
t('opening a module makes next the one after it', r.last === 'pm310' && C.next(r).id === 'pm310');
r = C.markDone(r, 'pm310', '2027-01-02T11:00:00.000Z');
t('after PM 310, next is PM 320', C.next(r).id === 'pm320');
t('undo takes it back', !C.isDone(C.undo(r, 'pm310'), 'pm310'));
t('an unknown module is ignored', !C.markDone(r, 'pm999').done.pm999 && C.open(r, 'nope').last === 'pm310');
let fin = C.clean(null); all.forEach(m => { fin = C.markDone(fin, m.id, '2027-01-02T12:00:00.000Z'); });
t('when everything is done there is no next', C.next(fin) === null && C.count(fin).done === 16);
const dirty = C.clean({ done: { pm110: { at: '2027-01-01T00:00:00Z', extra: 1 }, pm999: { at: '2027-01-01T00:00:00Z' }, 'x<y': {}, pm120: { at: 'soon' } }, last: 'pm999', junk: true });
t('cleaning drops unknown modules, bad dates and extra fields', JSON.stringify(dirty) === JSON.stringify({ done: { pm110: { at: '2027-01-01T00:00:00Z' } }, last: '' }), JSON.stringify(dirty));

console.log('--- this browser and the account, merged at sign in ---');
const local = { done: { pm110: { at: '2027-01-01T09:00:00.000Z' }, pm210: { at: '2027-01-01T10:00:00.000Z' } }, last: 'pm210' };
const acct = { done: { pm110: { at: '2027-01-02T09:00:00.000Z' }, pm120: { at: '2027-01-02T09:30:00.000Z' } }, last: 'pm120' };
const m = C.merge(acct, local);
t('done in either counts', ['pm110', 'pm120', 'pm210'].every(id => C.isDone(m, id)) && C.count(m).done === 3);
t('the earlier date is kept', m.done.pm110.at === '2027-01-01T09:00:00.000Z');
t('the browser copy decides where to come back to', m.last === 'pm210');
t('merging nothing into the account changes nothing', C.same(C.merge(acct, null), acct));

console.log('--- the lab link ---');
const lab = C.labUrl(C.find('pm320'));
t('the lab opens the matching toolkit on www with #q=', /^https:\/\/www\.productadvisory\.co\/moscow-prioritization\.html#q=[A-Za-z0-9_-]+$/.test(lab), lab);
const data = JSON.parse(Buffer.from(lab.split('#q=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
t('and carries the lab name as the title', data.c === 'PM 320 lab: enrollment by August');
t('a test base can stand in for www', C.labUrl(C.find('pm110'), 'http://127.0.0.1:1/x-').startsWith('http://127.0.0.1:1/x-jobs-to-be-done.html#q='));
t('module links', C.moduleUrl('pm110') === '/course?m=pm110' && C.after('pm140').id === 'pm210' && C.before('pm110') === null && C.after('pm440') === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
