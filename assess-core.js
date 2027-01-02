/* assess-core.js: course module assessments (course.html and course-review.html). Pure logic only (no Firebase,
   no page code), tested in tests/assess-core.test.mjs.

   Every module needs two parts, both passed:
     1. the scenario quiz (course-content.js), passed at 2 of 3;
     2. a toolkit artifact, graded against that toolkit's rubric (four criteria, 0 to 2 each), passed at 4 of 8.
   At submission an exact copy of the artifact is frozen into the submission (courseSubmissions/{uid}_{moduleId}).
   The learner keeps editing their own copy in the toolkit; the grade always belongs to the frozen one.

   How it is graded:
     on their own:  self  (they score each criterion, with the automatic score as a guide)
                    ai    (Compass scores it against the rubric and writes feedback)
     a company:     manual (a reviewer grades it)
                    semi   (Compass suggests scores and feedback, with prompts for the reviewer; a reviewer confirms)
                    auto   (the Compass score stands at once)
   Undo takes a submission back (deletes it) only while no reviewer has opened it and no reviewer graded it.
   After a grade that did not pass, even a reviewer's, they can submit again: the new submission replaces it.
   Visible text uses no hyphens or dashes. */
(function (root) {
  'use strict';
  const QUIZ_PASS = 2, RUBRIC_PASS = 4, RUBRIC_MAX = 8, CRITERIA = 4;
  const SOLO = ['self', 'ai'], ORG = ['manual', 'semi', 'auto'];
  const MODE_NAME = { self: 'Self graded', ai: 'AI graded', manual: 'Graded by a reviewer', semi: 'AI suggested, reviewer confirmed', auto: 'Graded automatically' };
  const ORG_MODE = {
    manual: { name: 'Manual', lead: 'A reviewer in your company grades every submission.' },
    semi: { name: 'Semi automated', lead: 'Compass suggests scores and feedback, with prompts for the reviewer, and a reviewer confirms or changes them.' },
    auto: { name: 'Fully automated', lead: 'The Compass score stands at once, with no reviewer.' }
  };
  const FEEDBACK_MAX = 2000, DATA_MAX = 20000;
  const ID = /^pm[1-4][0-9]{2}$/;
  const KITS = ['rice', 'moscow', 'kano', 'aarrr', 'jtbd', 'swot'];

  const subId = (uid, moduleId) => String(uid) + '_' + String(moduleId);
  const okScores = (s) => Array.isArray(s) && s.length === CRITERIA && s.every(n => n === 0 || n === 1 || n === 2);
  const sum = (s) => s.reduce((a, n) => a + n, 0);
  function level(total) { return total >= RUBRIC_MAX - 1 ? 'Strong' : total >= RUBRIC_MAX / 2 ? 'Solid' : 'Draft'; }

  // The quiz: answers are option indexes, one per question (null when skipped).
  function gradeQuiz(module, answers) {
    const qs = (module && module.quiz) || [], a = Array.isArray(answers) ? answers : [];
    const rows = qs.map((q, i) => ({ pick: Number.isInteger(a[i]) ? a[i] : null, right: a[i] === q.a }));
    const score = rows.filter(r => r.right).length;
    return { score, total: qs.length, passed: score >= QUIZ_PASS, complete: rows.every(r => r.pick !== null), rows };
  }

  // The rubric as the toolkit engine scored it (PMKitsCore.rubric(state)): [{ id, label, tip, score }]
  function autoScores(rubric) { return rubric && Array.isArray(rubric.rows) ? rubric.rows.slice(0, CRITERIA).map(r => Math.max(0, Math.min(2, r.score | 0))) : [0, 0, 0, 0]; }

  /* ---------------------------------------------------------------- AI grading, through Compass */
  // A short question (Compass takes up to 400 characters); the artifact goes as the page.
  function aiQuestion(kitName, labels) {
    return ('Grade the ' + kitName + ' on this page against 4 criteria, 0 to 2 each. Reply with one line per criterion, like "1: 2", then one sentence of feedback. ' +
      labels.map((l, i) => (i + 1) + ' ' + l + '.').join(' ')).slice(0, 400);
  }
  // Reads "1: 2" style lines (also "Criterion 1 ... 2/2"); criteria it did not score fall back to the automatic score.
  function parseAi(text, fallback) {
    const t = String(text || ''), scores = (fallback || [0, 0, 0, 0]).slice(0, CRITERIA), got = [false, false, false, false];
    const re = /(?:^|\n|\s)(?:criterion\s*)?([1-4])\s*[:.)]\s*(?:[^\n\d]{0,60}?)([0-2])(?:\s*(?:\/|of|out of)\s*2)?\b/gi;
    let m;
    while ((m = re.exec(t))) { const i = +m[1] - 1; if (!got[i]) { scores[i] = +m[2]; got[i] = true; } }
    const lines = t.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const feedback = lines.filter(s => !/^(?:criterion\s*)?[1-4]\s*[:.)]/i.test(s)).join(' ').replace(/\s*\[\d+\]/g, '').replace(/\s+/g, ' ').trim().slice(0, FEEDBACK_MAX);
    return { scores, scored: got.filter(Boolean).length, feedback };
  }

  // Prompts for a reviewer (semi automated): what to look at, criterion by criterion, from the suggestion and the checks
  function reviewPrompts(labels, suggested, checks) {
    const out = [];
    labels.forEach((l, i) => {
      const s = suggested[i];
      if (s === 0) out.push('Suggested 0 on ' + l + '. Confirm it is missing, and say what a passing version needs.');
      else if (s === 1) out.push('Suggested 1 on ' + l + '. Name the one change that would make it a 2.');
    });
    (checks || []).slice(0, 3).forEach(c => out.push('The toolkit flagged: ' + c + ' Does the learner address it?'));
    if (!out.length) out.push('Everything scored 2. Add one thing they did well, and one question to push their thinking.');
    return out;
  }

  /* ---------------------------------------------------------------- building a submission */
  // o: { uid, orgId, module, answers, artifact: { data, title, summary }, auto: [4 scores], mode, self: [4], ai: { scores, feedback } }
  function build(o) {
    const m = o.module, quiz = gradeQuiz(m, o.answers);
    const orgId = o.orgId || '';
    const mode = orgId ? (ORG.indexOf(o.mode) > -1 ? o.mode : 'manual') : (SOLO.indexOf(o.mode) > -1 ? o.mode : 'self');
    const auto = okScores(o.auto) ? o.auto.slice() : [0, 0, 0, 0];
    const doc = {
      uid: o.uid, orgId: orgId, moduleId: m.id, kit: m.kit, mode: mode, status: 'submitted',
      quiz: { answers: quiz.rows.map(r => r.pick === null ? -1 : r.pick), score: quiz.score, total: quiz.total },
      artifact: { data: String(o.artifact.data || '').slice(0, DATA_MAX), title: String(o.artifact.title || '').slice(0, 100), summary: String(o.artifact.summary || '').slice(0, 200) },
      auto: { scores: auto, total: sum(auto) },
      suggest: null, grade: null, reviewed: false, reviewerUid: ''
    };
    const ai = o.ai && okScores(o.ai.scores) ? { scores: o.ai.scores.slice(), feedback: String(o.ai.feedback || '').slice(0, FEEDBACK_MAX) } : null;
    if (mode === 'self') doc.grade = grade(okScores(o.self) ? o.self : auto, 'self', '', quiz);
    else if (mode === 'ai' || mode === 'auto') doc.grade = grade(ai ? ai.scores : auto, ai ? 'ai' : 'engine', ai ? ai.feedback : '', quiz);
    else if (mode === 'semi') doc.suggest = ai || { scores: auto, feedback: '' };
    if (doc.grade) doc.status = 'graded';
    return doc;
  }
  // A grade: both parts must pass
  function grade(scores, by, feedback, quiz) {
    const total = sum(scores);
    return { scores: scores.slice(), total: total, level: level(total), passed: total >= RUBRIC_PASS && !!(quiz && quiz.score >= QUIZ_PASS),
      by: by, feedback: String(feedback || '').slice(0, FEEDBACK_MAX) };
  }
  // A reviewer's grade on a stored submission
  function reviewerGrade(sub, scores, feedback) {
    if (!okScores(scores)) return null;
    return grade(scores, 'reviewer', feedback, { score: sub.quiz.score });
  }

  /* ---------------------------------------------------------------- reading a submission */
  function state(sub) {
    if (!sub) return 'none';
    if (sub.status === 'in_review') return 'in_review';
    if (sub.status === 'graded' && sub.grade) return sub.grade.passed ? 'passed' : 'failed';
    return 'waiting';
  }
  const canUndo = (sub) => !!sub && sub.status !== 'in_review' && sub.reviewed !== true;
  // Submit again: after a grade that did not pass, even a reviewer's (the new submission replaces it)
  const canResubmit = (sub) => !!sub && sub.status === 'graded' && !!sub.grade && sub.grade.passed === false;
  function stateText(sub) {
    const s = state(sub);
    if (s === 'passed') return 'Passed';
    if (s === 'failed') return 'Not passed yet';
    if (s === 'in_review') return 'In review';
    if (s === 'waiting') return 'Waiting for a reviewer';
    return 'Not submitted';
  }
  // Why it did not pass, in plain words
  function why(sub) {
    if (!sub || !sub.grade) return '';
    const parts = [];
    if (sub.quiz.score < QUIZ_PASS) parts.push('the quiz needs ' + QUIZ_PASS + ' of ' + sub.quiz.total + ' (you got ' + sub.quiz.score + ')');
    if (sub.grade.total < RUBRIC_PASS) parts.push('the artifact needs ' + RUBRIC_PASS + ' of ' + RUBRIC_MAX + ' on the rubric (it got ' + sub.grade.total + ')');
    return parts.length ? 'To pass, ' + parts.join(', and ') + '.' : '';
  }

  // A draft, kept in this browser while they work on it: { answers, pick, mode, self }
  function cleanDraft(raw, module) {
    const n = module && module.quiz ? module.quiz.length : 3, d = raw && typeof raw === 'object' ? raw : {};
    return {
      answers: Array.from({ length: n }, (_, i) => Array.isArray(d.answers) && Number.isInteger(d.answers[i]) && d.answers[i] >= 0 && d.answers[i] < 5 ? d.answers[i] : null),
      pick: typeof d.pick === 'string' && /^[A-Za-z0-9_:-]{1,60}$/.test(d.pick) ? d.pick : '',
      mode: SOLO.indexOf(d.mode) > -1 ? d.mode : 'self',
      self: okScores(d.self) ? d.self.slice() : null
    };
  }
  // A pasted share link (#k=DATA) or the raw data: the encoded state, or ''
  function dataFromPaste(text) {
    const t = String(text || '').trim(), m = t.match(/#k=([A-Za-z0-9_-]+)/);
    const d = m ? m[1] : /^[A-Za-z0-9_-]{20,}$/.test(t) ? t : '';
    return d.length <= DATA_MAX ? d : '';
  }

  root.AssessCore = { QUIZ_PASS, RUBRIC_PASS, RUBRIC_MAX, CRITERIA, SOLO, ORG, MODE_NAME, ORG_MODE, FEEDBACK_MAX, DATA_MAX, KITS, ID,
    subId, okScores, level, gradeQuiz, autoScores, aiQuestion, parseAi, reviewPrompts, build, grade, reviewerGrade, state, canUndo, canResubmit, stateText, why, cleanDraft, dataFromPaste };
})(typeof window !== 'undefined' ? window : globalThis);
