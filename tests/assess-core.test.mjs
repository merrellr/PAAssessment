// Tests for assess-core.js (course module assessments: the quiz, the frozen artifact, grading modes and undo).
//   Run:  node tests/assess-core.test.mjs
import '../course-content.js';
import '../course-core.js';
import '../assess-core.js';
const A = globalThis.AssessCore, C = globalThis.CourseCore;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2013\u2014]/;
const m = C.find('pm320'), right = m.quiz.map(q => q.a), wrong = m.quiz.map(q => (q.a + 1) % q.opts.length);
const art = { data: 'eyJ2IjoxfQ', title: 'PM 320 lab: enrollment by August', summary: 'Fake summary' };

console.log('--- the quiz ---');
let q = A.gradeQuiz(m, right);
t('all right: 3 of 3, passed', q.score === 3 && q.total === 3 && q.passed && q.complete);
q = A.gradeQuiz(m, [right[0], right[1], wrong[2]]);
t('2 of 3 passes', q.score === 2 && q.passed);
q = A.gradeQuiz(m, [right[0], wrong[1], wrong[2]]);
t('1 of 3 does not', q.score === 1 && !q.passed);
q = A.gradeQuiz(m, [right[0], null]);
t('a skipped question is incomplete', !q.complete && q.rows[1].pick === null && q.rows[2].pick === null);

console.log('--- building a submission ---');
let s = A.build({ uid: 'u1', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'self', self: [2, 1, 1, 2] });
t('self: graded at once with their own scores', s.status === 'graded' && s.mode === 'self' && s.grade.by === 'self' && s.grade.scores.join() === '2,1,1,2' && s.grade.total === 6 && s.grade.passed);
t('the artifact is frozen into it, with the automatic score', s.artifact.data === art.data && s.auto.total === 7 && s.orgId === '' && !s.reviewed && s.reviewerUid === '');
t('the quiz answers are kept, skipped as -1', A.build({ uid: 'u1', module: m, answers: [right[0]], artifact: art, auto: [2, 2, 2, 2], mode: 'self' }).quiz.answers.join() === right[0] + ',-1,-1');
s = A.build({ uid: 'u1', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'ai', ai: { scores: [1, 1, 1, 1], feedback: 'Fake feedback.' } });
t('ai: graded by the AI scores, with its feedback', s.status === 'graded' && s.grade.by === 'ai' && s.grade.total === 4 && s.grade.level === 'Solid' && s.grade.passed && s.grade.feedback === 'Fake feedback.');
s = A.build({ uid: 'u1', module: m, answers: right, artifact: art, auto: [2, 1, 1, 1], mode: 'ai', ai: null });
t('ai with no AI answer falls back to the toolkit engine', s.grade.by === 'engine' && s.grade.total === 5);
s = A.build({ uid: 'u1', module: m, answers: wrong, artifact: art, auto: [2, 2, 2, 2], mode: 'self', self: [2, 2, 2, 2] });
t('a perfect artifact with a failed quiz does not pass', !s.grade.passed && s.grade.total === 8);
t('and says why', /the quiz needs 2 of 3/.test(A.why(s)) && !/artifact/.test(A.why(s)));
s = A.build({ uid: 'u1', module: m, answers: right, artifact: art, auto: [1, 1, 1, 0], mode: 'self', self: [1, 1, 1, 0] });
t('a 3 of 8 artifact does not pass, and says why', !s.grade.passed && /needs 4 of 8/.test(A.why(s)) && s.grade.level === 'Draft');
t('a bad self score falls back to the automatic one', A.build({ uid: 'u1', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'self', self: [3, 0, 0, 0] }).grade.scores.join() === '2,2,1,2');
t('on their own, a company mode becomes self', A.build({ uid: 'u1', module: m, answers: right, artifact: art, auto: [2, 2, 2, 2], mode: 'manual' }).mode === 'self');

console.log('--- company modes ---');
s = A.build({ uid: 'u2', orgId: 'orgA', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'manual' });
t('manual: waits for a reviewer, with no grade and no suggestion', s.status === 'submitted' && s.grade === null && s.suggest === null && s.orgId === 'orgA');
s = A.build({ uid: 'u2', orgId: 'orgA', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'semi', ai: { scores: [2, 1, 1, 2], feedback: 'Fake suggestion.' } });
t('semi: waits, carrying the AI suggestion', s.status === 'submitted' && s.grade === null && s.suggest.scores.join() === '2,1,1,2');
t('semi with no AI answer suggests the engine score', A.build({ uid: 'u2', orgId: 'orgA', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'semi' }).suggest.scores.join() === '2,2,1,2');
s = A.build({ uid: 'u2', orgId: 'orgA', module: m, answers: right, artifact: art, auto: [2, 2, 1, 2], mode: 'auto', ai: { scores: [2, 2, 2, 1], feedback: '' } });
t('auto: graded at once', s.status === 'graded' && s.grade.by === 'ai' && s.grade.total === 7);
t('in a company, a solo mode becomes manual', A.build({ uid: 'u2', orgId: 'orgA', module: m, answers: right, artifact: art, auto: [2, 2, 2, 2], mode: 'self' }).mode === 'manual');
const g = A.reviewerGrade({ quiz: { score: 3 } }, [2, 1, 2, 1], 'Fake reviewer note.');
t('a reviewer grade', g.by === 'reviewer' && g.total === 6 && g.passed && g.feedback === 'Fake reviewer note.');
t('a reviewer grade needs four scores of 0 to 2', A.reviewerGrade({ quiz: { score: 3 } }, [2, 2, 2], '') === null);
t('a reviewer grade still needs the quiz', !A.reviewerGrade({ quiz: { score: 1 } }, [2, 2, 2, 2], '').passed);

console.log('--- state and undo ---');
t('no submission', A.state(null) === 'none' && A.stateText(null) === 'Not submitted' && !A.canUndo(null));
t('waiting: undo allowed', A.state({ status: 'submitted', reviewed: false }) === 'waiting' && A.canUndo({ status: 'submitted', reviewed: false }));
t('in review: no undo', A.state({ status: 'in_review' }) === 'in_review' && !A.canUndo({ status: 'in_review', reviewed: false }));
t('graded by a reviewer: no undo', !A.canUndo({ status: 'graded', reviewed: true, grade: { passed: true } }));
t('graded on their own: undo allowed, to try again', A.canUndo({ status: 'graded', reviewed: false, grade: { passed: false } }));
t('passed and not passed', A.state({ status: 'graded', grade: { passed: true } }) === 'passed' && A.state({ status: 'graded', grade: { passed: false } }) === 'failed');

console.log('--- AI grading through Compass ---');
const labels = ['Scope fits the capacity', 'Every must has a reason', 'Cuts are explicit', 'Decision with a say no rationale'];
const qn = A.aiQuestion('MoSCoW Scope Triage', labels);
t('the question fits in 400 characters and names every criterion', qn.length <= 400 && labels.every(l => qn.includes(l)), qn.length);
let p = A.parseAi('1: 2\n2: 1\n3: 2\n4: 0\nThe musts fit, but the say no has no reason.', [0, 0, 0, 0]);
t('reads one line per criterion, and the feedback', p.scores.join() === '2,1,2,0' && p.scored === 4 && p.feedback === 'The musts fit, but the say no has no reason.');
p = A.parseAi('Criterion 1: scope fits, 2/2. Criterion 3. 1 of 2 [1]\nGood work overall [1].', [1, 1, 1, 1]);
t('tolerates other wording, and fills the rest from the fallback', p.scores.join() === '2,1,1,1' && p.scored === 2 && !/\[1\]/.test(p.feedback), p.scores.join() + ' ' + p.feedback);
p = A.parseAi('I cannot grade this.', [2, 2, 1, 2]);
t('nothing readable: all fallback, scored 0', p.scores.join() === '2,2,1,2' && p.scored === 0);
const rp = A.reviewPrompts(labels, [2, 1, 0, 2], ['Nothing is in Won\'t have.']);
t('review prompts for scores under 2, and the toolkit checks', rp.length === 3 && /Suggested 1 on Every must/.test(rp[0]) && /Suggested 0 on Cuts/.test(rp[1]) && /flagged/.test(rp[2]));
t('all 2s still gives the reviewer something to do', /did well/.test(A.reviewPrompts(labels, [2, 2, 2, 2], [])[0]));

console.log('--- drafts and pasted links ---');
const d = A.cleanDraft({ answers: [1, 'x', 9, 2], pick: 'saved:abc123', mode: 'ai', self: [2, 2, 2, 2], junk: 1 }, m);
t('a draft keeps valid answers, the pick and the mode', d.answers.join() === '1,,' && d.pick === 'saved:abc123' && d.mode === 'ai' && d.self.join() === '2,2,2,2', JSON.stringify(d));
t('an odd draft comes back blank', JSON.stringify(A.cleanDraft('nope', m)) === JSON.stringify({ answers: [null, null, null], pick: '', mode: 'self', self: null }));
t('a share link gives its data', A.dataFromPaste('https://www.productadvisory.co/moscow-prioritization#k=eyJ2IjoxLCJhYmMiOjF9') === 'eyJ2IjoxLCJhYmMiOjF9');
t('raw data works, junk does not', A.dataFromPaste('eyJ2IjoxLCJhYmMiOjF9eyJ2') === 'eyJ2IjoxLCJhYmMiOjF9eyJ2' && A.dataFromPaste('hello there') === '' && A.dataFromPaste('') === '');

console.log('--- words people read ---');
const visible = Object.values(A.MODE_NAME).concat(Object.values(A.ORG_MODE).flatMap(o => [o.name, o.lead]),
  [A.stateText(null), A.stateText({ status: 'submitted' }), A.stateText({ status: 'in_review' }), A.stateText({ status: 'graded', grade: { passed: true } }), A.stateText({ status: 'graded', grade: { passed: false } })], rp);
t('no dashes', !visible.some(x => DASH.test(x)), visible.filter(x => DASH.test(x)).join(' | '));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
