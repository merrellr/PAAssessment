import { __store } from './fake-firebase.js';
// Drives course-review.html against the fake Firebase: the queue, opening a submission (in review), the Compass
// suggestion and review prompts, grading with feedback, and who may not review.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const items = () => [...document.querySelectorAll('#slist .sitem')];
(async function(){
  try {
    await sleep(900);
    if (scn === 'admin'){
      t('the queue shows the company\'s waiting submissions, with names', !$('listView').hidden && items().length === 2 && /Cara Course · PM 320/.test($('slist').textContent) && /Rae Reviewer · PM 120/.test($('slist').textContent), $('slist').textContent);
      t('not other companies\' submissions', !/uZ/.test($('slist').innerHTML) && !/orgB/.test($('slist').innerHTML));
      t('it names the company grading mode', /Semi automated/.test($('modeLine').textContent) && $('orgName').textContent === 'Fake Co');
      document.querySelector('.tab[data-tab=graded]').click(); await sleep(100);
      t('the Graded tab shows graded ones', items().length === 1 && /PM 110/.test($('slist').textContent) && /Passed/.test($('slist').textContent));
      document.querySelector('.tab[data-tab=waiting]').click(); await sleep(100);
      items().find(a => /PM 320/.test(a.textContent)).click(); await sleep(500);
      const s = __store['courseSubmissions/uC_pm320'];
      t('opening it puts it in review, with the reviewer named', s.status === 'in_review' && s.reviewerUid === 'uR' && /In review/.test($('oFacts').textContent));
      t('it shows the quiz, the frozen artifact and the toolkit score', /3 of 3/.test($('oFacts').textContent) && /Fake scope for August/.test($('oFacts').textContent) && $('oFrozen').href.includes('#k=') && /5 of 8/.test($('oAuto').textContent));
      t('the Compass suggestion shows', !$('oSuggest').hidden && /Fake suggestion from Compass/.test($('oSuggestText').textContent));
      const pr = [...document.querySelectorAll('#oPrompts li')].map(li => li.textContent);
      t('review prompts follow the suggestion and the toolkit checks', pr.some(p => /Suggested 1 on Second criterion/.test(p)) && pr.some(p => /Suggested 1 on Third criterion/.test(p)) && pr.some(p => /flagged: Fake check/.test(p)), pr.join(' | '));
      t('the scores start at the suggestion, with its feedback', [0, 1, 2, 3].map(i => $('g' + i).value).join() === '2,1,1,2' && $('gFeedback').value === 'Fake suggestion from Compass.' && /6 of 8/.test($('gTotal').textContent) && /This passes/.test($('gTotal').textContent));
      $('g1').value = '2'; $('g1').dispatchEvent(new Event('change', { bubbles: true })); await sleep(50);
      t('changing a score updates the total', /7 of 8/.test($('gTotal').textContent));
      $('gFeedback').value = 'Fake: clear cuts. Add a reason to each must.';
      $('gSave').click(); await sleep(500);
      const g = __store['courseSubmissions/uC_pm320'];
      t('saving grades it: reviewed, by the reviewer, with feedback', g.status === 'graded' && g.reviewed === true && g.grade.by === 'reviewer' && g.grade.scores.join() === '2,2,1,2' && g.grade.total === 7 && g.grade.passed && g.grade.feedback === 'Fake: clear cuts. Add a reason to each must.');
      t('the frozen copy is untouched', g.artifact.title === 'Fake scope for August' && g.auto.total === 5);
      t('the page shows the grade', !$('oDone').hidden && $('gForm').hidden && $('oState').textContent === 'Passed' && /Fake: clear cuts/.test($('oFeedback').textContent));
      $('backBtn').click(); await sleep(200);
      items().find(a => /PM 120/.test(a.textContent)).click(); await sleep(500);
      t('their own submission cannot be graded by them, or opened into review', !$('oOwn').hidden && $('gForm').hidden && __store['courseSubmissions/uR_pm120'].status === 'submitted');
    } else if (scn === 'member'){
      t('a member who is not an admin is told only admins review', !$('stateNo').hidden && /Only company admins/.test($('noText').textContent) && $('listView').hidden);
    } else if (scn === 'signedout'){
      t('signed out, it asks to sign in', !$('stateNo').hidden && /Sign in as a company admin/.test($('noText').textContent));
    }
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e)); }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  document.documentElement.setAttribute('data-results', out.join(' || '));
})();
