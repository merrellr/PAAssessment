/* next-moves-ui.js: the Recommended Next Moves section (NextMovesCore, next-moves-core.js), drawn into every
   [data-next-moves] on the page: the skill check results. For each of the two lowest areas: a live tool to run this
   week, an AI Plugin Pack (downloads-core.js) and a starter prompt that opens in Compass. Each has a Save button
   (saved-ui.js), so the moves stay in the Saved Library. Signed out, Compass opens as a preview and asks to sign in
   before it sends anything (compass-ui.js).

   Scores: window.PAScores, set by the results page, which also sends "pa-scores". Nothing typed is read or sent. */
(function () {
  'use strict';
  var N = window.NextMovesCore;
  if (!N) return;
  var T = N.TEXT;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(name, p) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, p || {}); } catch (e) { /* no analytics */ } }
  function downloadsOn() { return !(window.PAFeatures && window.PAFeatures.aiDownloads === false); }
  function signedIn() { var a = window.PAAccount; return !!(a && a.user); }
  function save(d) {
    if (!d) return '';
    return '<button type="button" class="pa-save" data-save-type="' + esc(d.type) + '" data-save-ref="' + esc(d.ref) + '" data-save-title="' + esc(d.title) +
      '" data-save-url="' + esc(d.url) + '" data-save-note="' + esc(d.note || '') + '"></button>';
  }
  function pack(id) { var D = window.DownloadsCore; return D && downloadsOn() ? D.find(id) : null; }

  function moveHtml(m, i) {
    var p = m.pack ? pack(m.pack) : null, D = window.DownloadsCore;
    return '<article class="nm-move" aria-labelledby="nm_h' + i + '"><header class="nm-head"><span class="nm-n" aria-hidden="true">' + (i + 1) + '</span>' +
      '<div><h3 id="nm_h' + i + '">' + esc(m.label) + '</h3><small>' + esc(m.pct) + '% on this skill check</small></div></header>' +
      '<div class="nm-row"><span class="nm-k">' + esc(T.tool) + '</span><div class="nm-v"><b>' + esc(m.tool.name) + '</b><p>' + esc(m.tool.blurb) + '</p>' +
        '<div class="nm-acts"><a class="nm-go" href="' + esc(m.tool.url) + '" data-nm="tool" data-nm-id="' + esc(m.tool.id) + '">' + esc(T.open) + '</a>' + save(N.saveTool(m)) + '</div></div></div>' +
      (p ? '<div class="nm-row"><span class="nm-k">' + esc(T.pack) + '</span><div class="nm-v"><b>' + esc(p.t) + '</b><p>' + esc(p.s) + '</p>' +
        '<div class="nm-acts"><a class="nm-go" href="' + esc(D.url(p)) + '" data-nm="pack" data-nm-id="' + esc(p.id) + '">' + esc(T.getPack) + '</a>' + save(D.saveData(p)) + '</div></div></div>' : '') +
      '<div class="nm-row"><span class="nm-k">' + esc(T.starter) + '</span><div class="nm-v"><p class="nm-prompt">' + esc(m.starter.run) + '</p>' +
        '<div class="nm-acts"><button type="button" class="nm-go" data-nm="starter" data-nm-id="' + esc(m.starter.id) + '">' + esc(T.tryCompass) + '</button>' + save(N.saveStarter(m)) + '</div>' +
        (signedIn() ? '' : '<p class="nm-note">' + esc(T.signedOutStarter) + '</p>') + '</div></div></article>';
  }

  var current = [];
  function paint() {
    var boxes = document.querySelectorAll('[data-next-moves]');
    if (!boxes.length) return;
    current = window.PAScores ? N.nextMoves(window.PAScores, function (id) { return !!pack(id); }) : [];
    Array.prototype.forEach.call(boxes, function (box) {
      if (current.length < 2) { box.innerHTML = ''; box.hidden = true; return; }
      box.hidden = false;
      box.className = 'nm-card';
      box.setAttribute('aria-labelledby', 'nm_title');
      box.innerHTML = '<h2 id="nm_title" class="nm-title">' + esc(T.title) + '</h2><p class="nm-intro">' + esc(T.intro) + '</p>' +
        '<div class="nm-grid">' + current.map(moveHtml).join('') + '</div>';
      wire(box);
    });
    if (window.PASaved) window.PASaved.refresh();
  }
  function wire(box) {
    if (box.__nm) return; box.__nm = true;
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-nm]'); if (!b) return;
      var kind = b.getAttribute('data-nm'), id = b.getAttribute('data-nm-id');
      track('next_move_click', { kind: kind, item: id });
      if (kind !== 'starter') return;
      var s = N.starter(id); if (!s) return;
      // Compass opens with the prompt ready; sessionStorage keeps it through signing in
      try { sessionStorage.setItem('pa_compass_prompt', JSON.stringify({ id: s.id, run: s.run })); } catch (err) { /* storage off */ }
      location.href = '/compass?prompt=' + encodeURIComponent(s.id);
    });
  }
  window.addEventListener('pa-scores', paint);
  window.addEventListener('pa-features', paint);
  window.addEventListener('pa-auth', paint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
  window.PANextMoves = { paint: paint, moves: function () { return current.slice(); } };
})();
