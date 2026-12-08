// Drives the real index.html (the free Skill Check): the Compass flow, follow-ups, "Not sure", editing,
// resuming, the results, what is logged, the locked "Enterprise" scenario question, and saving to an account.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const textOf = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const active = () => Array.prototype.map.call(document.querySelectorAll('[data-screen].active'), e => e.getAttribute('data-screen')).join(',');
const funnel = () => window.__posts.filter(p => p.action === 'funnel');
const events = () => funnel().map(p => p.event);
const row = () => window.__posts.filter(p => p.action !== 'funnel' && p.tier).pop();
const SC = window.SkillCheck;
const coach = () => textOf($('coachText'));
const opts = () => Array.prototype.slice.call(document.querySelectorAll('#optionsWrap .option'));

function done(){
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  const all = out.join(' || ');
  document.title = all;
  document.body.setAttribute('data-results', all);
}

// Tap answer k on the step on screen, then wait for the page to move on.
async function tap(k){ opts()[k].click(); await sleep(330); }
// The option index with these points on a question ('ns' = "Not sure").
const idx = (id, p) => SC.QUESTIONS.find(q => q.id === id).options.findIndex(o => p === 'ns' ? o.notSure : (o.points === p && !o.notSure));
async function profile(){ await tap(0); await tap(1); await tap(2); }
// Answer every skill question by points: { id: points }, default `dflt`. Follow-ups are handled by onFollow(id).
async function answerAll(want, dflt, onFollow){
  for (const q of SC.QUESTIONS) {
    const p = q.id in want ? want[q.id] : dflt;
    await tap(idx(q.id, p));
    if (document.querySelector('#optionsWrap [data-f]')) await onFollow(q.id);
  }
  await sleep(250);
}

(async function run(){
  try {
    await sleep(400);
    if (scn === 'retake') {
      const res = { overallPct: 78, overallTotal: 30, overallMax: 40, tier: 'Lots of Experience', categoryPct: { discovery: 80 }, assessmentId: 'a3', answers: [{ n: 1 }] };
      await window.saveAssessmentResult(res);
      await window.saveAssessmentResult(res);   // the page can save the same result twice
      const d = window.__store['progress/uR'];
      const h = (d.assessmentHistory || []).map(e => e.overallPct + (e.partial ? 'p' : ''));
      t('a retake becomes the latest result, and the first attempt is still remembered', d.assessmentResult.overallPct === 78 && d.assessmentResult.firstOverallPct === 40 && d.assessmentResult.firstTier === 'Limited Experience');
      t('every earlier assessment is kept in the history, once each, oldest first', JSON.stringify(h) === '["40p","60","78"]', JSON.stringify(d.assessmentHistory));
      t('the history keeps the area scores but not the answers', d.assessmentHistory[2].categoryPct.discovery === 80 && !('answers' in d.assessmentHistory[2]) && !!d.assessmentResult.answers);
      done(); return;
    }

    // Peer figures by company size (action=benchmarks): in "low" the Apps Script answers with a band for
    // this person's size ("50 to 250", the second choice) and one for another size.
    let benchAsks = 0;
    if (scn === 'low') {
      const real = window.PAJsonp;
      window.PAJsonp = function (script) {
        const m = /[?&]action=benchmarks&callback=([\w$]+)/.exec(script.src);
        if (!m) return real(script);
        benchAsks++;
        const cat = { discovery: 55, strategy: 60, prioritization: 45, execution: 50, stakeholder: 65, aiIndividual: 40, aiOrg: 30 };
        setTimeout(() => window[m[1]]({ ok: true, set: SC.QUESTION_SET_VERSION, min: 30, bands: { '50 to 250': { n: 34, overallPct: 49, catPct: cat }, 'Under 50': { n: 31, overallPct: 70, catPct: cat } } }), 50);
      };
    }

    // ---- intro
    t('the analytics script is on the page but does nothing on a local test server', !!document.querySelector('script[src="analytics.js"]') && window.dataLayer === undefined && !document.querySelector('script[src*="googletagmanager"]'));
    t('the intro screen is showing', active() === 'intro', active());
    if (scn === 'high') {
      const intro = document.querySelector('[data-screen="intro"]');
      t('the intro sets expectations: time, count, areas, one tap', /About 4 minutes/.test(textOf(intro)) && /3 about you, then 14 questions/.test(textOf(intro)) && /7 skill areas/.test(textOf(intro)) && /One tap per answer/.test(textOf(intro)));
      t('it lists the seven areas, two questions each', document.querySelectorAll('#introAreas li').length === 7 && /Customer & Market Discovery\s*2 questions/.test(textOf($('introAreas'))));
      t('"What you get" makes no peer comparison while benchmarks are hidden', /One first step to take this week/.test(textOf(intro)) && !/compared with|companies your size/i.test(textOf(intro)));
    }
    t('no half-finished attempt is offered', $('resumeBar').style.display === 'none');
    if (scn === 'edit') t('a half-finished attempt at the earlier question set is cleared, not offered', sessionStorage.getItem('pa_quiz_progress') === null);
    document.querySelector('button[onclick="startQuiz()"]').click();
    await sleep(60);
    t('starting shows the first question, about you', active() === 'quiz' && /About you · 1 of 3/.test(textOf($('qCount'))), active() + ' ' + textOf($('qCount')));
    t('Compass says hello', /Hi, I'm Compass/.test(coach()) && $('coachSay').getAttribute('aria-live') === 'polite');
    t('the start was counted with the question-set version', funnel().some(p => p.event === 'assessmentStarted' && p.questionSetVersion === SC.QUESTION_SET_VERSION));
    t('a segment for each of the 17 steps', document.querySelectorAll('#progressRail .progress-seg').length === 17 && document.querySelectorAll('#progressRail .cur').length === 1);

    if (scn === 'edit') {
      // keyboard: 1 to 5 pick an answer and move on
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
      await sleep(330);
      t('pressing 2 picks the second answer and moves on', /2 of 3/.test(textOf($('qCount'))) && /Senior or lead PM/.test(textOf($('railTrail'))));
      t('Compass reacts to it', coach() === SC.PROFILE[0].react);
      await tap(0); await tap(0);
      t('the first area is introduced', /First area: discovery/.test(coach()) && /Question 1 of 14/.test(textOf($('qCount'))));
      await tap(0); await tap(0); await tap(0);
      t('the area map fills in', /6 of 17 answered/.test(textOf($('railCount'))) && document.querySelectorAll('#railAreas .sc-dots i.f').length === 6);
      $('backBtn').click(); await sleep(50);
      t('Back shows the answer already chosen', opts()[0].classList.contains('selected') && opts()[0].getAttribute('aria-pressed') === 'true' && /Shared strategy|team were asked/.test(textOf($('qText'))));
      // change an earlier answer from the trail
      document.querySelector('#railTrail [data-j="0"]').click(); await sleep(50);
      t('tapping an answer in the trail goes back to it', /About you · 1 of 3/.test(textOf($('qCount'))) && coach() === SC.LINES.edit);
      t('with a way back to where you were', !!$('resumeBtn'));
      await tap(3);
      t('changing it is counted (which step, never the answer)', funnel().some(p => p.event === 'answerEdited' && p.step === 'role' && !('answer' in p)));
      t('the other answers stay as they were', /Founder or GM/.test(textOf($('railTrail'))) && /6 of 17 answered/.test(textOf($('railCount'))));
      $('resumeBtn').click(); await sleep(50);
      t('"Return to where I was" goes to the furthest step', /Product Strategy & Roadmapping · Question 4 of 14/.test(textOf($('qCount'))), textOf($('qCount')));
      await tap(0);
      t('a new area is introduced', /Now prioritization/.test(coach()) && /Prioritization & Trade-offs · Question 5 of 14/.test(textOf($('qCount'))));
      // "What does this mean?"
      const hb = $('helpBtn');
      t('the RICE question explains itself on request', hb && hb.getAttribute('aria-expanded') === 'false' && $('helpDef').hidden);
      hb.click();
      t('opening it shows the definition', $('helpBtn').getAttribute('aria-expanded') === 'true' && !$('helpDef').hidden && /Reach, Impact, Confidence and Effort/.test(textOf($('helpDef'))));
      // resume
      const saved = JSON.parse(sessionStorage.getItem('pa_quiz_progress_' + SC.QUESTION_SET_VERSION) || 'null');
      t('progress is saved under a versioned key', saved && saved.v === SC.QUESTION_SET_VERSION && saved.step === 7 && saved.answers.d1 === 0 && saved.profile.role === 3, JSON.stringify(saved));
      showScreen('intro'); await sleep(30);   // as if the page were reloaded
      if (loadQuizProgress()) $('resumeBar').style.display = 'block';   // as on a fresh load
      t('back on the intro, resuming is offered', $('resumeBar').style.display === 'block');
      window.resumeQuiz(); await sleep(50);
      t('resume picks up at the same question with the same answers', active() === 'quiz' && /Question 5 of 14/.test(textOf($('qCount'))) && /7 of 17 answered/.test(textOf($('railCount'))) && /Welcome back/.test(coach()));
      t('the phone answer list shows the count', textOf($('mobSummary')) === 'Your answers (7)' && $('mobTrail').querySelectorAll('.sc-chip').length === 7);
      done(); return;
    }

    await profile();
    t('three "about you" answers, then the skill questions', /Question 1 of 14/.test(textOf($('qCount'))) && /3 of 17 answered/.test(textOf($('railCount'))));

    if (scn === 'high' || scn === 'low') {
      await answerAll({}, scn === 'high' ? 3 : 0, async () => { t('no follow-up for consistent answers', false); await tap(0); });
    }

    if (scn === 'followups') {
      let shown = [];
      await answerAll({ s1: 3, s2: 3, p2: 0, e2: 0, a1: 3, o1: 1 }, 2, async (id) => {
        shown.push(id);
        t('follow-up after ' + id + ': Compass asks, not scored', /quick follow-up, not scored/.test(textOf($('coachWho'))) && coach() === SC.FOLLOW_UPS.find(f => f.id === id).ask);
        if (id === 'p2') { await tap(0); }
        if (id === 'e2') {
          t('own words are optional, capped, with a note to leave out names', $('fuText').maxLength === 500 && /leave out names and customer details/.test(textOf($('fuHint'))));
          $('fuText').value = 'Fake example words about a dashboard'; $('fuSend').click(); await sleep(330);
        }
        if (id === 'o1') { await tap(2); }
        if (['p2', 'e2', 'o1'].indexOf(id) < 0) { t('unexpected follow-up ' + id, false); await tap(0); }
        t('Compass thanks you after ' + id, coach().indexOf(SC.LINES.followThanks) === 0);
      });
      t('all three follow-ups were asked, each once', shown.join() === 'p2,e2,o1', shown.join());
      t('each was counted as shown and answered', ['p2', 'e2', 'o1'].every(id => funnel().some(p => p.event === 'followUpShown' && p.followUp === id) && funnel().some(p => p.event === 'followUpAnswered' && p.followUp === id)));
      t('own words are noted as given, never sent in an event', funnel().some(p => p.event === 'followUpAnswered' && p.followUp === 'e2' && p.ownWords === true) && !JSON.stringify(funnel()).includes('Fake example words'));
    }

    if (scn === 'notsure') {
      await answerAll({ s1: 'ns', s2: 3, p2: 'ns', e2: 'ns', o1: 0 }, 2, async (id) => {
        t('the follow-up after ' + id + ' can be skipped', (id === 'e2' || id === 'o1') && !!$('fuSkip'));
        $('fuSkip').click(); await sleep(330);
        t('skipping moves on', coach().indexOf(SC.LINES.followSkip) === 0);
      });
      t('the skips were counted', funnel().filter(p => p.event === 'followUpSkipped').map(p => p.followUp).join() === 'e2,o1');
    }

    if (scn === 'signedin') {
      await answerAll({}, 1, async () => { await tap(3); });
    }

    // ---- the end of the questions
    const r = row();
    if (scn === 'high') {
      t('someone who scored well on the AI questions sees the scenario question, locked', active() === 'scenarioLocked', active());
      const screen = document.querySelector('[data-screen="scenarioLocked"]');
      t('it shows the real question', /Your VP of Engineering/.test(textOf(screen)) && /write what you'd actually say to this VP/.test(textOf(screen)));
      t('it carries an Enterprise badge', /Enterprise/.test(textOf(screen.querySelector('.lock-badge'))));
      const ta = screen.querySelector('textarea');
      t('the answer box cannot be used', ta.disabled === true && ta.value === '');
      t('it says why, in plain words, and that the result is complete without it', /part of our Enterprise assessment/.test(textOf($('lockedScenarioNote'))) && /switched off in the free assessment/.test(textOf($('lockedScenarioNote'))) && /complete without it/.test(textOf($('lockedScenarioNote'))));
      const a = $('enterpriseContactLink');
      t('"Contact us about Enterprise" opens the request form for organizations in a new tab', a.getAttribute('href') === '/request-info?src=assessment-enterprise&who=org' && a.target === '_blank' && /noopener/.test(a.rel));
      t('the lock was noted as a drop-off signal', events().indexOf('scenarioLockedShown') > -1, events().join());
      a.addEventListener('click', e => e.preventDefault());
      a.click();
      t('clicking the contact link records that someone was interested', events().indexOf('enterpriseInterest') > -1, events().join());
      t('there is one obvious way on', $('lockedScenarioContinueBtn').textContent.trim() === 'See my results →' && !$('lockedScenarioContinueBtn').disabled);
      $('lockedScenarioContinueBtn').click();
      await sleep(400);
      t('it carries on to the results', active() === 'results', active());
      t('no written answer was ever sent for grading', !document.querySelector('script[src*="gradeScenario"]'));
    } else if (scn === 'low') {
      t('someone who did not score on the AI questions goes straight to their results, with no locked question', active() === 'results' && events().indexOf('scenarioLockedShown') === -1, active());
    } else {
      t('above 25% on AI in your org: the locked scenario question, then on', active() === 'scenarioLocked', active());
      $('lockedScenarioContinueBtn').click();
      await sleep(400);
      t('and the results', active() === 'results', active());
    }
    t('the results were counted as viewed, with the version', funnel().some(p => p.event === 'resultsViewed' && p.questionSetVersion === SC.QUESTION_SET_VERSION), events().join());
    t('nothing is left to resume', !sessionStorage.getItem('pa_quiz_progress_' + SC.QUESTION_SET_VERSION));

    // ---- results
    const watch = Array.prototype.map.call(document.querySelectorAll('#watchWrap .sc-watch b'), b => b.textContent);
    t('a first step for this week', textOf($('firstStepText')).length > 20);
    t('a 30/60/90-day plan', document.querySelectorAll('#planWrap dt').length === 3 && /30 days.*60 days.*90 days/.test(textOf($('planWrap'))));
    t('the lowest areas are named', /^Your lowest areas are .+ and .+\.$/.test(textOf($('lowestLine'))));
    if (scn === 'low') {
      await sleep(300);
      const marks = Array.prototype.map.call(document.querySelectorAll('#barsWrap .bar-peer'), m => m.style.left);
      t('peers at the same company size: a line on each area bar', marks.length === 7 && marks[0] === '55%' && marks[6] === '30%', marks.join());
      t('with a legend naming the size band and how many results it rests on', !$('barsLegend').hidden && textOf($('barsLegend')) === 'The line is the average for PMs at companies with 50 to 250 people (34 results).', textOf($('barsLegend')));
      t('the figures are asked for once', benchAsks === 1, String(benchAsks));
    } else {
      t('no peer line when no figures come back for this size', $('barsLegend').hidden && !document.querySelector('.bar-peer'));
    }
    t('the badge and the course link are still there', !!$('badgeSvg').innerHTML && !!textOf($('firstCourseCtaText')));
    if (scn === 'high') {
      t('consistent strong answers: no conflicts found', watch.join() === 'No conflicts found', watch.join());
      t('no area is marked low', !document.querySelector('.bar-fill.lo'));
    }
    if (scn === 'low') {
      t('every area at 0% is marked low (amber)', document.querySelectorAll('#barsWrap .bar-fill.lo').length === 7 && /\(low\)/.test(textOf($('barsWrap'))));
      t('weak discovery is a watch-out', watch.indexOf('Building on requests, not evidence') > -1, watch.join());
      t('the first step comes from the lowest area', textOf($('firstStepText')) === SC.FIRST_STEPS.discovery);
    }
    if (scn === 'followups') {
      t('three watch-outs from the patterns, at most', watch.join('|') === 'Strategy without the "no"|Outcomes you can\'t see|AI use ahead of guidance', watch.join('|'));
      t('they use the follow-up replies', /You said: "Leadership overrides it"/.test(textOf($('watchWrap'))) && /often use customer or company data/.test(textOf($('watchWrap'))));
    }
    if (scn === 'notsure') {
      t('"Not sure" answers are a blind-spots watch-out', /whether your team shares the strategy or how many requests you declined or whether your last launch worked/.test(textOf($('watchWrap'))), textOf($('watchWrap')));
    }

    // ---- what was logged and saved
    const signedIn = scn === 'signedin';
    if (!signedIn) {
      t('signed out: the signup box is offered and nothing is logged yet', $('dashboardAccessSignup').style.display === 'block' && !r);
      window.logAssessmentRow('Test Person', 'test@example.com');   // as the signup does
    }
    const logged = row();
    t('the logged row carries the version and the 14 answers', logged && logged.questionSetVersion === SC.QUESTION_SET_VERSION && logged.q14 && logged.q1 && !('q15' in logged), JSON.stringify(logged || {}).slice(0, 200));
    t('and the unscored profile answers, in the existing Company Size column', logged.role === 'Product manager' && logged.companySize === '50 to 250' && logged.toolFit === 'Lots of spreadsheets and side tools');
    if (scn === 'followups') {
      const fu = JSON.parse(logged.followUps || '{}');
      t('the follow-up answers and own words are logged', fu.p2.choice === 'Leadership overrides it' && fu.e2.text === 'Fake example words about a dashboard' && fu.o1.choice === 'Often', logged.followUps);
    }
    if (scn === 'notsure') {
      t('the "Not sure" questions are logged by number, scoring 0', logged.notSure === '3,6,8' && logged.q3 === 'Not sure' && logged.strategyPct === 50, logged.notSure + ' ' + logged.strategyPct);
      t('the skipped follow-up is logged as skipped', JSON.parse(logged.followUps).e2.skipped === true);
      t('the area map and the answer trail mark "Not sure" in amber', document.querySelectorAll('#railAreas .sc-dots i.u').length === 3 && document.querySelectorAll('#railTrail .sc-chip.u').length === 3);
    }
    const obj = window.__assessmentResultObj;
    t('the result for the account carries the version, profile and follow-ups', obj.questionSetVersion === SC.QUESTION_SET_VERSION && obj.profile.companySize === '50 to 250' && Object.keys(obj.followUps).join() === 'p2,e2,o1');
    if (signedIn) {
      await sleep(200);
      const d = window.__store['progress/uS'];
      t('signed in: the results show here, with a link to the dashboard', active() === 'results' && $('dashboardAccessLoggedIn').style.display === 'block' && location.search.indexOf('scn=signedin') > -1);
      t('the new result is saved with its version', d.assessmentResult.questionSetVersion === SC.QUESTION_SET_VERSION && d.assessmentResult.assessmentId !== 'old1');
      t('a new question set is a new starting point for "since you started"', d.assessmentResult.firstOverallPct === d.assessmentResult.overallPct && d.assessmentResult.firstSubmittedAt === d.assessmentResult.submittedAt);
      t('the earlier result stays in the history, without a version (v1)', d.assessmentHistory.length === 2 && d.assessmentHistory[0].overallPct === 45 && !d.assessmentHistory[0].questionSetVersion && d.assessmentHistory[1].questionSetVersion === SC.QUESTION_SET_VERSION, JSON.stringify(d.assessmentHistory));
      t('a stale follow-up from the earlier attempt does not linger', d.assessmentResult.followUps.p2 === null);
      t('the row was logged straight away, with the account name', logged.email === 's@example.com');
    }
    t('no sideways scroll', document.documentElement.scrollWidth <= window.innerWidth + 1, document.documentElement.scrollWidth + ' > ' + window.innerWidth);
  } catch (e) {
    out.push('FAIL [' + scn + '] test script crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e));
  }
  done();
})();
