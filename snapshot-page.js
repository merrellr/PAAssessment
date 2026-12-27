/* snapshot.html: the Shareable Progress Card and the Board Summary (SnapshotCore, snapshot-core.js).

   - Signed in: the learner's seven area profile (progress.assessmentResult), completed Playbook Templates and
     artifacts (progress.artifacts and saved toolkit work) and Organizational Impact Score summaries. A company admin
     can switch to the anonymized team benchmark (PAAccount.teamScores: scores only, at least three people).
   - Print the board summary: the browser's print, with the page's print stylesheet (one clean page).
   - Copy the share link: /snapshot#c=<code>. The code holds the seven scores, two counts and a date, nothing else,
     and opens a read only card without signing in. No names, emails, answers or typed titles are ever in it. */
(function () {
  'use strict';
  var S = window.SnapshotCore, body = document.getElementById('snBody');
  if (!S || !body) return;
  var T = S.TEXT;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(name, p) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, p || {}); } catch (e) { /* no analytics */ } }
  function today() { return new Date().toISOString().slice(0, 10); }

  function bars(rows) {
    return '<ul class="sn-bars">' + rows.map(function (r) {
      return '<li class="sn-bar"><span>' + esc(r.label) + '</span><b>' + r.pct + '%</b><span class="sn-track" aria-hidden="true"><i style="width:' + r.pct + '%"></i></span></li>';
    }).join('') + '</ul>';
  }
  function profileCard(title, sub, rows) {
    return '<section class="sn-card" aria-labelledby="snProf"><h2 id="snProf">' + esc(title) + '</h2><p class="sn-sub">' + esc(sub) + '</p>' +
      '<p class="sn-overall"><b>' + S.overall(rows) + '%</b><span>average across the seven areas</span></p>' + bars(rows) + '</section>';
  }
  function foot() {
    return '<p class="sn-foot">' + esc(T.cta) + ' <a href="' + esc(S.BOOK) + '" rel="noopener">' + esc(T.ctaLink) + '</a></p>';
  }
  function listCard(id, title, items, empty, draw) {
    return '<section class="sn-card" aria-labelledby="' + id + '"><h2 id="' + id + '">' + esc(title) + '</h2>' +
      (items.length ? '<ul class="sn-list">' + items.map(draw).join('') + '</ul>' : '<p class="sn-empty">' + esc(empty) + '</p>') + '</section>';
  }

  /* ---------------------------------------------------------------- the shared, read only card */
  var code = /^#c=([A-Za-z0-9_-]{1,120})$/.exec(location.hash || '');
  if (code) {
    var sh = S.readShare(code[1]);
    document.getElementById('snTitle').textContent = T.cardTitle;
    document.getElementById('snLede').textContent = T.sharedNote;
    if (!sh) { body.innerHTML = '<div class="sn-card"><p class="sn-empty">This link is not a progress card.</p></div>'; return; }
    body.innerHTML = '<div class="sn-grid' + (sh.team ? ' sn-one' : '') + '">' + profileCard(sh.team ? T.teamTitle : T.cardTitle, (sh.team ? 'Team of ' + sh.team + ', ' : '') + (sh.date ? 'as of ' + sh.date : ''), sh.rows) +
      (sh.team ? '' : '<div class="sn-side"><section class="sn-card"><h2>Work finished</h2><ul class="sn-list"><li><b>' + sh.templates + '</b> Playbook Templates completed</li>' +
      '<li><b>' + sh.impact + '</b> Organizational Impact Scores saved</li></ul></section></div>') + '</div>' + foot();
    track('snapshot_view', { mode: 'shared' });
    return;
  }

  /* ---------------------------------------------------------------- signed in */
  var state = { mine: null, team: null, done: { templates: [], impact: [] }, view: 'mine', loaded: false };
  function paint() {
    var acct = window.PAAccount;
    if (!acct || !acct.ready) { body.innerHTML = '<p class="sn-empty">Loading…</p>'; return; }
    if (!acct.user) { body.innerHTML = '<div class="sn-card"><h2>' + esc(T.signIn) + '</h2><p class="sn-sub">Your snapshot is built from your own account. <a href="/lms-dashboard">Sign in</a></p></div>' + foot(); return; }
    if (!state.loaded) { body.innerHTML = '<p class="sn-empty">Loading…</p>'; return; }
    var teamOk = state.team && state.team.rows, isAdmin = !!state.team;
    var view = state.view === 'team' && isAdmin ? 'team' : 'mine';
    var main = view === 'team'
      ? (teamOk ? profileCard(T.teamTitle, T.teamNote + ' Based on ' + state.team.n + ' people.', state.team.rows) : '<section class="sn-card"><h2>' + esc(T.teamTitle) + '</h2><p class="sn-empty">' + esc(T.tooFew) + '</p></section>')
      : (state.mine ? profileCard('Your skill profile', 'From your latest skill check.', state.mine) : '<section class="sn-card"><h2>Your skill profile</h2><p class="sn-empty">' + esc(T.noScores) + ' <a href="/">Take the skill check</a></p></section>');
    var canShare = view === 'team' ? teamOk : !!state.mine;
    body.innerHTML =
      (isAdmin ? '<div class="sn-tabs" role="group" aria-label="Whose profile"><button type="button" class="sn-tab" data-view="mine" aria-pressed="' + (view === 'mine') + '">My profile</button>' +
        '<button type="button" class="sn-tab" data-view="team" aria-pressed="' + (view === 'team') + '">Team benchmark</button></div>' : '') +
      '<div class="sn-acts"><button type="button" class="sn-btn" data-act="print">' + esc(T.print) + '</button>' +
        (canShare ? '<button type="button" class="sn-btn ghost" data-act="share">' + esc(T.copy) + '</button>' : '') + '</div>' +
      '<p class="sn-status" role="status"></p>' +
      // the team view is about the team: the admin's own templates and scores stay on My profile
      (view === 'team' ? '<div class="sn-grid sn-one">' + main + '</div>' :
      '<div class="sn-grid">' + main + '<div class="sn-side">' +
        listCard('snTpl', T.templatesTitle, state.done.templates, T.noneTemplates, function (x) { return '<li>' + esc(x.title) + (x.when ? '<small>Finished ' + esc(x.when) + '</small>' : '') + '</li>'; }) +
        listCard('snImp', T.impactTitle, state.done.impact, T.noneImpact, function (x) { return '<li><b>' + esc(x.title) + '</b>' + (x.summary ? '<small>' + esc(x.summary) + '</small>' : '') + '</li>'; }) +
      '</div></div>') + foot();
  }
  function shareUrl() {
    var team = state.view === 'team' && state.team && state.team.rows;
    var c = S.shareCode({ rows: team ? state.team.rows : state.mine, templates: team ? 0 : state.done.templates.length, impact: team ? 0 : state.done.impact.length, date: today(), team: team ? state.team.n : 0 });
    return c ? location.origin + '/snapshot#c=' + c : '';
  }
  body.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-act], [data-view]'); if (!b) return;
    if (b.hasAttribute('data-view')) { state.view = b.getAttribute('data-view'); paint(); track('snapshot_view', { mode: state.view }); return; }
    var act = b.getAttribute('data-act'), st = body.querySelector('.sn-status');
    if (act === 'print') { track('snapshot_print', { mode: state.view }); window.print(); }
    if (act === 'share') {
      var u = shareUrl(); if (!u) return;
      var done = function (ok) { if (st) st.textContent = ok ? T.copied : u; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { done(true); }, function () { done(false); }); else done(false);
      track('snapshot_share', { mode: state.view });
    }
  });

  function load() {
    var acct = window.PAAccount;
    if (!acct || !acct.user) { state.loaded = false; paint(); return; }
    Promise.all([acct.loadProgress(), acct.myTools ? acct.myTools() : [], acct.teamScores ? acct.teamScores() : null]).then(function (r) {
      var pr = r[0] || {};
      state.mine = S.profile(pr.assessmentResult && pr.assessmentResult.categoryPct);
      state.done = S.completed(pr.artifacts, r[1]);
      state.team = r[2] ? S.benchmark(r[2].scores) : null;
      state.loaded = true;
      paint();
      track('snapshot_view', { mode: 'mine' });
    }, function () { state.loaded = true; paint(); });
  }
  window.addEventListener('pa-auth', load);
  if (window.PAAccount && window.PAAccount.ready) load(); else paint();
})();
