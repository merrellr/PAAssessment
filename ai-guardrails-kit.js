/* The AI Evaluation and Guardrails Kit (ai-guardrails-kit.html): four steps of checks. Which boxes are ticked is kept
   on this device (pa_kit_guardrails_v1) and, when signed in, on the learner's own progress record
   (progress.kits.guardrails: { checked: [ids], updatedAt }). Only the ticks are kept: never anything typed.
   "Mark the kit complete" logs it as a finished artifact (ArtifactCore, progress.artifacts.guardrails). */
(function () {
  'use strict';
  var A = window.ArtifactCore, KEY = 'pa_kit_guardrails_v1';
  var STEPS = [
    { id: 'job', title: 'Define the job', text: 'Say what the feature is for before you measure it.', items: [
      ['job-user', 'We can name who it is for and the task it does for them in one sentence.'],
      ['job-good', 'We have written what a good answer looks like, with two or three real examples.'],
      ['job-never', 'We have listed what it must never do or say.'],
      ['job-measure', 'We picked one measure of success and the level that is good enough to launch.']] },
    { id: 'eval', title: 'Build an evaluation set', text: 'Test it like a product, on real cases, before anyone relies on it.', items: [
      ['eval-cases', 'We collected at least 20 real cases, including hard and unusual ones.'],
      ['eval-expected', 'Each case has the outcome we expect, agreed by someone who knows the work.'],
      ['eval-fake', 'The test cases use made up or scrubbed data, with no personal details.'],
      ['eval-rerun', 'We can run the same set again after every change and compare the scores.']] },
    { id: 'guard', title: 'Set the guardrails', text: 'Decide in advance what goes in, what comes out and when a person steps in.', items: [
      ['guard-input', 'We know which data may go into it, and sensitive data is kept out or masked first.'],
      ['guard-output', 'Answers are checked against the never list before anyone sees them.'],
      ['guard-human', 'A person reviews the output wherever a mistake would be costly.'],
      ['guard-unsure', 'When it is unsure, it says so and hands over instead of guessing.']] },
    { id: 'ship', title: 'Ship and monitor', text: 'Earn the next stage of rollout with evidence, not hope.', items: [
      ['ship-staged', 'We start with a small group and widen only when the measure holds.'],
      ['ship-log', 'Failures and complaints are logged and fed back into the evaluation set.'],
      ['ship-review', 'We review the results on a set date, with a named owner.'],
      ['ship-off', 'We can switch it off quickly, and everyone knows how.']] }
  ];
  var ALL = [];
  STEPS.forEach(function (s) { s.items.forEach(function (it) { ALL.push(it[0]); }); });

  var wrap = document.getElementById('kitSteps'), count = document.getElementById('kitCount'), bar = document.getElementById('kitBar');
  var btn = document.getElementById('kitComplete'), status = document.getElementById('kitStatus');
  if (!wrap) return;
  var checked = read();
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clean(list) { return (Array.isArray(list) ? list : []).filter(function (id, i, a) { return ALL.indexOf(id) > -1 && a.indexOf(id) === i; }); }
  function read() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return clean(s && s.checked); } catch (e) { return []; } }
  function track(name, extra) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, extra || {}); } catch (e) { /* no analytics */ } }
  function doneMap() { try { return A ? A.readDone(localStorage.getItem(A.DONE_KEY)) : {}; } catch (e) { return {}; } }

  wrap.innerHTML = STEPS.map(function (s, i) {
    return '<section class="kit-step" aria-labelledby="kh-' + s.id + '"><h2 id="kh-' + s.id + '"><span class="n" aria-hidden="true">' + (i + 1) + '</span>' + esc(s.title) + '</h2><p>' + esc(s.text) + '</p>' +
      '<ul class="kit-list">' + s.items.map(function (it) { return '<li><label><input type="checkbox" data-kit="' + it[0] + '"><span>' + esc(it[1]) + '</span></label></li>'; }).join('') + '</ul></section>';
  }).join('');

  function paint() {
    wrap.querySelectorAll('[data-kit]').forEach(function (b) { b.checked = checked.indexOf(b.getAttribute('data-kit')) > -1; });
    count.textContent = checked.length + ' of ' + ALL.length + ' done';
    bar.style.width = Math.round(100 * checked.length / ALL.length) + '%';
    var d = doneMap().guardrails;
    btn.disabled = !!d;
    btn.textContent = d ? 'Kit complete' : 'Mark the kit complete';
  }
  var saveT = null;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ checked: checked, updatedAt: new Date().toISOString() })); } catch (e) { /* storage off */ }
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      var acct = window.PAAccount;
      if (acct && acct.saveProgress) acct.saveProgress({ kits: { guardrails: { checked: checked, updatedAt: new Date().toISOString() } } });
    }, 600);
  }
  wrap.addEventListener('change', function (e) {
    var id = e.target.getAttribute && e.target.getAttribute('data-kit');
    if (!id) return;
    checked = e.target.checked ? clean(checked.concat([id])) : checked.filter(function (x) { return x !== id; });
    save(); paint();
    if (checked.length === ALL.length) status.textContent = 'Every check is done. Mark the kit complete to log it in your learning.';
  });
  btn.addEventListener('click', function () {
    if (!A) return;
    var next = A.markDone(doneMap(), 'guardrails', 'aiOrg');
    try { localStorage.setItem(A.DONE_KEY, JSON.stringify(next)); } catch (e) { /* storage off */ }
    track('artifact_done', { artifact: 'guardrails', where: 'kit', checked: checked.length });
    var acct = window.PAAccount, patch = A.progressPatch(next, 'guardrails');
    patch.kits = { guardrails: { checked: checked, updatedAt: new Date().toISOString() } };
    (acct && acct.saveProgress ? acct.saveProgress(patch) : Promise.resolve(null)).then(function (ok) {
      status.textContent = ok ? 'Logged in your learning progress.' : 'Saved on this device. Sign in to keep it with your learning.';
      paint();
    });
  });
  // signed in: the account's ticks and completion, merged with this device's
  window.addEventListener('pa-auth', function (e) {
    var acct = window.PAAccount;
    if (!e.detail || !acct || !acct.loadProgress) return;
    acct.loadProgress().then(function (pr) {
      if (!pr) return;
      var k = pr.kits && pr.kits.guardrails;
      if (k) { checked = clean(checked.concat(k.checked || [])); try { localStorage.setItem(KEY, JSON.stringify({ checked: checked })); } catch (er) { /* storage off */ } }
      if (A && pr.artifacts) try { localStorage.setItem(A.DONE_KEY, JSON.stringify(A.mergeDone(localStorage.getItem(A.DONE_KEY), pr.artifacts))); } catch (er) { /* storage off */ }
      paint();
    });
  });
  paint();
  track('kit_view', { kit: 'guardrails' });
})();
