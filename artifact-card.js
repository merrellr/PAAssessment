/* The Next best artifact card (ArtifactCore, artifact-core.js): drawn into every [data-next-artifact] on the page
   (the skill check results, the Guides page). It pairs the learner's lowest skill area with one artifact, links
   to it, and logs "Mark as done" into learning progress: on this device, and on the learner's own progress record
   when signed in (PAAccount.saveProgress, account-menu.js).

   Scores, freshest first: window.PAScores (set by the results page, which also sends "pa-scores"), the signed in
   learner's latest skill check (progress.assessmentResult.categoryPct), then the last scores on this device. */
(function () {
  'use strict';
  var A = window.ArtifactCore;
  if (!A) return;
  var boxes = function () { return Array.prototype.slice.call(document.querySelectorAll('[data-next-artifact]')); };
  var account = { pct: null, done: {} };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(name, extra) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, extra || {}); } catch (e) { /* no analytics */ } }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } return null; }

  function scores() {
    if (window.PAScores) { var s = A.packScores(window.PAScores); if (s) return s; }
    if (account.pct) return account.pct;
    return A.readScores(store(A.SCORES_KEY));
  }
  function done() { return A.mergeDone(store(A.DONE_KEY), account.done); }

  var OPEN = { Kit: 'Open the kit', Toolkit: 'Open the toolkit', Template: 'Open the template' };
  function paint() {
    var sc = scores(), d = done(), p = sc ? A.pick(sc.pct, d) : null;
    boxes().forEach(function (box) {
      box.classList.add('na-card');
      if (!p) {
        box.innerHTML = '<span class="na-eyebrow">Next best artifact</span><h2 class="na-title">Find the one thing to make next</h2>' +
          '<p class="na-why">Take the skill check (about 4 minutes) and this card pairs your biggest gap with one toolkit to use on your own work.</p>' +
          '<div class="na-acts"><a class="na-btn" href="/">Take the skill check</a></div>';
        return;
      }
      var a = p.artifact, at = d[p.id] && d[p.id].doneAt ? d[p.id].doneAt.slice(0, 10) : '';
      box.innerHTML = '<div class="na-top"><span class="na-eyebrow">Next best artifact</span><span class="na-kind">' + esc(a.kind) + '</span>' +
        (p.done ? '<span class="na-done">Done</span>' : '') + '</div>' +
        '<h2 class="na-title">' + esc(a.name) + '</h2>' +
        '<p class="na-gap"><span>Your gap</span> ' + esc(p.label) + ' <b>' + p.pct + '%</b></p>' +
        '<p class="na-why">' + esc(a.blurb) + '</p>' +
        '<div class="na-acts"><a class="na-btn" href="' + esc(a.url) + '" data-na-open>' + esc(OPEN[a.kind] || 'Open it') + '</a>' +
        (p.done ? '<span class="na-note">Marked done ' + esc(at) + '</span>' : '<button type="button" class="na-btn ghost" data-na-done>Mark as done</button>') + '</div>' +
        '<p class="na-status" role="status" aria-live="polite"></p>';
      box.setAttribute('data-artifact', p.id);
      box.setAttribute('data-area', p.area);
    });
  }

  function complete(box) {
    var id = box.getAttribute('data-artifact'), area = box.getAttribute('data-area');
    if (!A.ARTIFACTS[id]) return;
    var next = A.markDone(A.readDone(store(A.DONE_KEY)), id, area);
    store(A.DONE_KEY, next);
    var acct = window.PAAccount, patch = A.progressPatch(next, id);
    track('artifact_done', { artifact: id, area: area });
    var saved = acct && acct.saveProgress ? acct.saveProgress(patch) : Promise.resolve(null);
    saved.then(function (ok) {
      if (ok) account.done = A.mergeDone(account.done, patch.artifacts);
      paint();
      var st = document.querySelector('[data-next-artifact][data-artifact] .na-status');
      if (st) st.textContent = ok ? 'Saved to your learning progress.' : ok === false ? 'Saved on this device. We will add it to your account next time.' : 'Saved on this device. Sign in to keep it with your learning.';
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-next-artifact] [data-na-done], [data-next-artifact] [data-na-open]') : null;
    if (!t) return;
    var box = t.closest('[data-next-artifact]');
    if (t.hasAttribute('data-na-done')) complete(box);
    else track('artifact_open', { artifact: box.getAttribute('data-artifact'), where: box.getAttribute('data-where') || '' });
  });

  // Signed in: the latest skill check and what is already done, from the learner's own progress record.
  function fromAccount() {
    var acct = window.PAAccount;
    if (!acct || !acct.loadProgress) return;
    acct.loadProgress().then(function (pr) {
      if (!pr) return;
      var r = pr.assessmentResult;
      if (r && r.categoryPct) {
        account.pct = A.packScores(r.categoryPct, String(r.submittedAt || ''));
        if (account.pct) store(A.SCORES_KEY, account.pct);
      }
      account.done = A.readDone(pr.artifacts || {});
      // something finished on this device while signed out goes up to the account once
      var local = A.readDone(store(A.DONE_KEY)), up = { artifacts: {} }, any = false;
      Object.keys(local).forEach(function (id) { if (!account.done[id]) { up.artifacts[id] = local[id]; any = true; } });
      if (any) acct.saveProgress(up);
      paint();
    });
  }
  window.addEventListener('pa-scores', paint);
  window.addEventListener('pa-auth', function (e) { if (e.detail) fromAccount(); else { account = { pct: null, done: {} }; paint(); } });
  if (window.PAAccount && window.PAAccount.ready && window.PAAccount.user) fromAccount();
  window.PANextArtifact = { paint: paint };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
})();
