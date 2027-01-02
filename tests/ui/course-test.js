import { __store } from './fake-firebase.js';
// Drives course.html against the fake Firebase: the course, a module, the lab link, the assessment (quiz and a frozen
// toolkit artifact, graded by the learner, by AI, or by a company reviewer), undo, and progress moving into the account.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const rec = () => (__store['progress/uC'] || {}).course;
const sub = (id) => __store['courseSubmissions/uC_' + (id || 'pm320')];
const cards = () => [...document.querySelectorAll('#levels .mcard')];
const card = (id) => document.querySelector('#levels .mcard[data-m="' + id + '"]');
const Q = () => window.CourseCore.find('pm320').quiz;
async function answer(right){ Q().forEach((q, i) => { const k = right === true || (Array.isArray(right) && right[i]) ? q.a : (q.a + 1) % q.opts.length; document.querySelectorAll('input[name=q' + i + ']')[k].click(); }); await sleep(50); }
async function pick(v){ $('asPick').value = v; $('asPick').dispatchEvent(new Event('change', { bubbles: true })); await sleep(300); }
async function mode(v){ document.querySelector('input[name=asMode][value=' + v + ']').click(); await sleep(100); }
async function submit(){ $('asSubmit').click(); await sleep(500); }
function fakeCompass(text){
  window.__asked = [];
  const acct = window.PAAccount || (window.PAAccount = {});
  acct.idToken = async () => 'tok';
  acct.backend = async (p) => { window.__asked.push(p); return text === null ? null : { ok: true, text }; };
}
(async function(){
  try {
    await sleep(900);
    if (scn === 'new'){
      t('the course shows four levels of four modules', !$('courseView').hidden && document.querySelectorAll('#levels .level').length === 4 && cards().length === 16);
      t('levels run PM 100s to PM 400s', [...document.querySelectorAll('#levels h2')].map(h => h.textContent.slice(0, 7)).join() === 'PM 100s,PM 200s,PM 300s,PM 400s');
      t('every card has a code, title, minutes and its lab toolkit', cards().every(c => /^PM \d{3}$/.test(c.querySelector('.code').textContent) && c.querySelector('b').textContent && /min/.test(c.textContent) && /Lab: /.test(c.textContent)));
      t('nothing done yet, and up next is PM 110', /0 of 16/.test($('courseCount').textContent) && /PM 110/.test($('upTitle').textContent) && /Start with PM 110/.test($('upGo').textContent));
      t('signed in, no sign in note', $('signedOutNote').hidden);
      card('pm320').click(); await sleep(400);
      t('a card opens the module: lesson, scenario, lab and the assessment', !$('moduleView').hidden && $('mTitle').textContent === 'Scope to a fixed date' && document.querySelectorAll('#mBody h3').length >= 2 && /Scenario: /.test($('scH').textContent) && document.querySelectorAll('#qzBody .qitem').length === 3 && !$('asForm').hidden && $('asResult').hidden);
      t('the address names the module', /m=pm320/.test(location.search));
      t('opening it makes it the one to come back to', rec() && rec().last === 'pm320');
      const lab = $('labGo').getAttribute('href');
      t('the lab opens MoSCoW with the lab name as its title', lab.startsWith('http://127.0.0.1:8799/faketool-moscow-prioritization.html#q=') && /MoSCoW/.test($('labGo').textContent) && $('labGo').target === '_blank');
      t('previous and next name the neighbours', /PM 310/.test($('pPrev').textContent) && /PM 330/.test($('pNext').textContent));
      const opts = [...$('asPick').options].map(o => o.textContent);
      t('the work to submit lists only their own MoSCoW work, newest first, and a paste option', opts.join('|') === 'Choose your work|Fake scope for August|Fake thin scope|Paste a share link instead', opts.join('|'));
      t('self grading is the default on their own', document.querySelector('input[name=asMode][value=self]').checked && !$('asSolo').hidden && $('asOrg').hidden);
      await submit();
      t('submitting with no answers asks for them', /Answer all three/.test($('asStatus').textContent) && !sub());
      await answer(true);
      await submit();
      t('with no work chosen, it asks for the artifact', /Choose the MoSCoW/.test($('asStatus').textContent) && !sub());
      await pick('t1');
      t('choosing the work shows its rubric score from the toolkit', /7 of 8/.test($('asPreview').textContent) && document.querySelectorAll('#asPreview .as-row').length === 4 && /Fake tip 3/.test($('asPreview').textContent));
      t('self grading fills in the toolkit score as a guide', [0, 1, 2, 3].map(i => $('asS' + i).value).join() === '2,2,1,2');
      t('the quiz and the pick are kept as a draft in this browser', JSON.parse(localStorage.getItem('pa_course_draft_pm320')).pick === 't1');
      $('asS2').value = '2'; $('asS2').dispatchEvent(new Event('change', { bubbles: true })); await sleep(50);
      await submit();
      const s1 = sub();
      t('submitted: saved under their uid and the module, graded by themselves', s1 && s1.uid === 'uC' && s1.mode === 'self' && s1.status === 'graded' && s1.grade.by === 'self' && s1.grade.scores.join() === '2,2,2,2' && s1.grade.passed && s1.orgId === '');
      t('a frozen copy of the artifact is in the submission, with the toolkit score', s1.artifact.data === window.__art.good && s1.artifact.title === 'Fake scope for August' && s1.auto.total === 7 && s1.quiz.score === 3);
      t('the result shows Passed, with the scores', !$('asResult').hidden && $('asForm').hidden && $('asState').textContent === 'Passed' && /8 of 8/.test($('asRows').textContent));
      t('the quiz explanations show after submitting', document.querySelectorAll('#asQuiz li').length === 3 && /Right\./.test($('asQuiz').textContent));
      t('passing marks the module done', rec().done.pm320 && rec().done.pm320.at);
      t('the frozen copy opens in the toolkit', $('asFrozen').href.includes('#k=' + window.__art.good) && $('asFrozen').target === '_blank');
      t('the draft is cleared', localStorage.getItem('pa_course_draft_pm320') === null);
      __store['savedTools/t1'].data = window.__art.weak;
      t('changing their own copy later leaves the frozen one as it was', sub().artifact.data === window.__art.good);
      t('undo is offered, as nobody reviews it', !$('asUndo').hidden && $('asUndo').textContent === 'Undo submission');
      $('asUndo').click(); await sleep(400);
      t('undo takes it back, and the module is no longer done', !sub() && !rec().done.pm320 && !$('asForm').hidden && /Taken back/.test($('asStatus').textContent));
      __store['savedTools/t1'].data = window.__art.good;
      // AI grading
      fakeCompass('1: 2\n2: 1\n3: 2\n4: 2\nThe musts fit. Fake feedback from Compass [1].');
      await answer(true); await pick('t1'); await mode('ai');
      t('AI grading hides the self scores', !$('asS0'));
      await submit();
      const s2 = sub(), a = window.__asked[0] || {};
      t('Compass is asked to grade the artifact against the rubric', a.action === 'compass' && a.idToken === 'tok' && /Grade the MoSCoW/.test(a.q) && a.q.length <= 400 && JSON.parse(a.page).k === 'tool' && /Fake scope/.test(JSON.parse(a.page).t));
      t('AI graded: its scores and feedback are the grade', s2 && s2.mode === 'ai' && s2.grade.by === 'ai' && s2.grade.scores.join() === '2,1,2,2' && s2.grade.total === 7 && /Fake feedback from Compass\.$/.test(s2.grade.feedback), JSON.stringify(s2 && s2.grade));
      t('the feedback shows', !$('asFeedback').hidden && /Fake feedback from Compass/.test($('asFeedback').textContent));
      $('asUndo').click(); await sleep(400);
      // AI with no answer
      fakeCompass(null);
      await answer(true); await pick('t1'); await mode('ai'); await submit();
      t('if Compass does not answer, the toolkit score is used, and it says so', sub() && sub().grade.by === 'engine' && sub().grade.total === 7 && /did not answer/.test($('asUndoNote').textContent));
      $('asUndo').click(); await sleep(400);
      // not passing
      await answer([true, false, false]); await pick('t2'); await mode('self');
      t('weak work shows it needs 4 of 8', /needs 4 of 8/.test($('asPreview').textContent));
      await submit();
      t('not passed: the quiz and the artifact say why', $('asState').textContent === 'Not passed yet' && !$('asWhy').hidden && /quiz needs 2 of 3/.test($('asWhy').textContent) && /needs 4 of 8/.test($('asWhy').textContent) && !rec().done.pm320);
      t('on the course, the card says so', (() => { $('backBtn').click(); return true; })());
      await sleep(300);
      t('the card shows Not passed yet', /Not passed yet/.test(card('pm320').textContent) && !/Done/.test(card('pm320').textContent));
      t('nothing is left in this browser while signed in', localStorage.getItem('pa_course') === null);
    } else if (scn === 'paste'){
      card('pm320').click(); await sleep(400);
      await answer(true); await pick('paste');
      t('paste shows a box for a share link', !$('asPasteBox').hidden);
      $('asPaste').value = 'hello'; $('asPaste').dispatchEvent(new Event('input')); await sleep(100);
      t('something that is not a share link says so', /does not look like a share link/.test($('asPreview').textContent));
      $('asPaste').value = 'https://www.productadvisory.co/rice-scoring#k=' + window.__art.rice; $('asPaste').dispatchEvent(new Event('input')); await sleep(100);
      t('work from another toolkit is refused', /is not a MoSCoW/.test($('asPreview').textContent));
      $('asPaste').value = 'https://www.productadvisory.co/moscow-prioritization#k=' + window.__art.good; $('asPaste').dispatchEvent(new Event('input')); await sleep(100);
      t('a MoSCoW share link shows its score', /7 of 8/.test($('asPreview').textContent));
      await submit();
      t('a pasted link is frozen into the submission', sub() && sub().artifact.data === window.__art.good && sub().grade.passed);
    } else if (scn === 'orgmanual'){
      card('pm320').click(); await sleep(400);
      t('in a company with manual grading, there is no grading choice, and it says so', $('asSolo').hidden && !$('asOrg').hidden && /Manual/.test($('asOrg').textContent));
      await answer(true); await pick('t1'); await submit();
      const s = sub();
      t('submitted to the company, waiting for a reviewer, with no grade', s && s.orgId === 'orgA' && s.mode === 'manual' && s.status === 'submitted' && s.grade === null && s.suggest === null);
      t('it shows Waiting for a reviewer, and the module is not done yet', $('asState').textContent === 'Waiting for a reviewer' && !(rec().done || {}).pm320);
      t('undo is allowed until a reviewer opens it', !$('asUndo').hidden && /until a reviewer opens it/.test($('asUndoNote').textContent));
    } else if (scn === 'orgsemi'){
      fakeCompass('1: 2\n2: 2\n3: 1\n4: 1\nFake suggestion.');
      card('pm320').click(); await sleep(400);
      await answer(true); await pick('t1'); await submit();
      const s = sub();
      t('semi automated: Compass suggests, and it waits for a reviewer', s && s.mode === 'semi' && s.status === 'submitted' && s.grade === null && s.suggest.scores.join() === '2,2,1,1' && s.suggest.feedback === 'Fake suggestion.');
    } else if (scn === 'orgauto'){
      fakeCompass('1: 2\n2: 2\n3: 2\n4: 1\nFake.');
      card('pm320').click(); await sleep(400);
      await answer(true); await pick('t1'); await submit();
      const s = sub();
      t('fully automated: graded at once by Compass', s && s.mode === 'auto' && s.status === 'graded' && s.grade.by === 'ai' && s.grade.total === 7 && $('asState').textContent === 'Passed' && rec().done.pm320);
    } else if (scn === 'inreview'){
      card('pm320').click(); await sleep(400);
      t('in review: it shows, with no undo', $('asState').textContent === 'In review' && $('asUndo').hidden && /can no longer be undone/.test($('asUndoNote').textContent));
      $('backBtn').click(); await sleep(300);
      t('the card says In review', /In review/.test(card('pm320').textContent));
    } else if (scn === 'reviewed'){
      t('a module a reviewer passed is done when they come back', rec().done.pm330 && !rec().done.pm320 && /Done/.test(card('pm330').textContent));
      card('pm320').click(); await sleep(400);
      t('not passed by a reviewer: their feedback, and Submit again', $('asState').textContent === 'Not passed yet' && /Fake reviewer feedback/.test($('asFeedback').textContent) && $('asUndo').textContent === 'Submit again' && /replaces this one/.test($('asUndoNote').textContent));
      $('asUndo').click(); await sleep(400);
      t('Submit again brings the form back', !sub() && !$('asForm').hidden);
      card && $('pNext').click(); await sleep(400);
      t('passed by a reviewer: final, no undo', $('asState').textContent === 'Passed' && $('asUndo').hidden && /final/.test($('asUndoNote').textContent));
    } else if (scn === 'merge'){
      t('progress from this browser and the account are merged', rec() && ['pm110', 'pm120', 'pm210'].every(id => rec().done[id]) && /3 of 16/.test($('courseCount').textContent));
      t('and the browser copy is cleared once it is in the account', localStorage.getItem('pa_course') === null);
      t('up next follows where they were in this browser', /PM 220/.test($('upTitle').textContent));
    } else if (scn === 'deeplink'){
      t('a link to a module opens it', !$('moduleView').hidden && $('mTitle').textContent === 'Scope to a fixed date');
    } else if (scn === 'signedout'){
      t('signed out, the course shows with a note to sign in for the assessments', !$('courseView').hidden && !$('signedOutNote').hidden && /this browser/.test($('signedOutNote').textContent) && /assessments/.test($('signedOutNote').textContent));
      card('pm110').click(); await sleep(300);
      t('a module reads fine signed out, with a sign in note in place of the assessment', !$('asSignIn').hidden && $('asForm').hidden && $('asResult').hidden);
      t('where they are is kept in this browser', JSON.parse(localStorage.getItem('pa_course')).last === 'pm110');
      t('nothing is written to the account', !__store['progress/uC']);
      localStorage.removeItem('pa_course');
    }
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e)); }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  document.documentElement.setAttribute('data-results', out.join(' || '));
})();
