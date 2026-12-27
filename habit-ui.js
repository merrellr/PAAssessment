/* The Weekly Product Habit Loop card on Home (habit-core.js), in an element with id weeklyHabit.
   Every Monday a small challenge tied to a tool, a lesson or an AI Plugin Pack. "Mark it complete" saves the week on the
   learner's own progress record (progress/{uid}.habits) and, for a company member, one empty entry so an admin can see
   how many took part (PAAccount.habitMark). A company admin sees that count (PAAccount.habitTeam). Hidden when the
   company switched it off (orgFeatures.weeklyHabit === false). Nothing typed is stored or sent. */
(function () {
  'use strict';
  var H = window.HabitCore, box = document.getElementById('weeklyHabit');
  if (!H || !box) return;
  var T = H.TEXT;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(name, p) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, p || {}); } catch (e) { /* no analytics */ } }
  function on() { return !(window.PAFeatures && window.PAFeatures.weeklyHabit === false); }
  var st = { user: null, habits: {}, team: null, busy: false };

  function paint() {
    if (!on()) { box.hidden = true; box.innerHTML = ''; return; }
    var s = H.state(st.habits, new Date()), c = s.challenge;
    if (c.week < 0) { box.hidden = true; return; }
    box.hidden = false;
    var act = !st.user ? '<p class="hb-note">' + esc(T.signIn) + '</p>'
      : s.done ? '<p class="hb-done" role="status"><span aria-hidden="true">✓</span> ' + esc(T.completed) + '</p>'
      : '<button type="button" class="hb-btn" data-habit-done' + (st.busy ? ' disabled' : '') + '>' + esc(T.complete) + '</button>';
    box.innerHTML = '<section class="hb-card" aria-labelledby="hbH">' +
      '<div class="hb-top"><p class="hb-k">' + esc(T.eyebrow) + '</p><span class="hb-kind">' + esc(T.kind[c.kind] || '') + '</span></div>' +
      '<h2 id="hbH">' + esc(c.title) + '</h2><p class="hb-body">' + esc(c.body) + '</p>' +
      '<div class="hb-row"><a class="hb-go" href="' + esc(c.url) + '" data-habit-open>' + esc(c.label) + '</a>' + act + '</div>' +
      (st.user ? '<p class="hb-streak"><b>' + esc(H.streakLine(s.streak)) + '</b>' + (s.done ? ' · ' + esc(T.undoNote) : '') + '</p>' : '') +
      (st.team ? '<p class="hb-team">' + esc(H.teamLine(st.team.count, st.team.size)) + '</p>' : '') +
      '</section>';
  }

  box.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-habit-done], [data-habit-open]'); if (!t) return;
    var c = H.challengeFor(new Date());
    if (t.hasAttribute('data-habit-open')) { track('habit_open', { kind: c.kind, item: c.id }); return; }
    var acct = window.PAAccount, patch = H.complete(st.habits, new Date());
    if (!acct || !st.user || !patch || st.busy) return;
    st.busy = true; paint();
    acct.saveProgress(patch).then(function (ok) {
      st.busy = false;
      if (ok) {
        st.habits = Object.assign({}, st.habits, patch.habits);
        track('habit_complete', { kind: c.kind, item: c.id, streak: H.streak(st.habits, new Date()) });
        if (acct.habitMark) acct.habitMark(c.week).then(function () { return loadTeam(); });
      }
      paint();
    });
  });

  function loadTeam() {
    var acct = window.PAAccount;
    if (!acct || !acct.habitTeam || !st.user) return Promise.resolve();
    return acct.habitTeam(H.weekIndex(new Date())).then(function (t) { st.team = t; paint(); }, function () { /* not an admin */ });
  }
  function load() {
    var acct = window.PAAccount;
    st.user = acct && acct.user ? true : null; st.habits = {}; st.team = null;
    paint();
    if (!st.user) return;
    acct.loadProgress().then(function (p) { st.habits = H.clean(p && p.habits); paint(); });
    loadTeam();
  }
  window.addEventListener('pa-auth', load);
  window.addEventListener('pa-features', paint);
  if (window.PAAccount && window.PAAccount.ready) load(); else paint();
})();
