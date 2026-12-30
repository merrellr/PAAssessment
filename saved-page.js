/* saved.html: the Saved Library page. Filters by type, removes an item, and shows an empty state when signed out,
   when nothing is saved, or when the company switched the Saved Library off (orgFeatures.savedLibrary). */
(function () {
  'use strict';
  var S = window.SavedCore, P = window.PASaved;
  var pills = document.getElementById('lbPills'), body = document.getElementById('lbBody');
  if (!S || !P || !pills || !body) return;
  var type = (location.hash.match(/^#(guide|toolkit|framework|compass)$/) || [])[1] || 'all', authKnown = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function signedIn() { return !!(window.PAAccount && window.PAAccount.user); }
  function when(ms) {
    if (!ms) return '';
    var d = new Date(ms), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return 'Saved ' + d.getDate() + ' ' + M[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function empty(h, p) { body.innerHTML = '<div class="lb-empty"><h2>' + esc(h) + '</h2><p>' + p + '</p></div>'; }
  function paint() {
    if (!P.on()) { pills.hidden = true; return empty('Saved is switched off', 'Your company has switched off the Saved Library.'); }
    if (!authKnown && !signedIn()) { pills.hidden = true; body.innerHTML = '<p class="lb-empty">Loading your saved items…</p>'; return; }
    var list = signedIn() ? P.items() : [], c = S.counts(list);
    pills.hidden = false;
    pills.innerHTML = ['all'].concat(S.TYPES).map(function (t) {
      return '<button type="button" class="lb-pill" data-type="' + t + '" aria-pressed="' + (t === type) + '">' + esc(t === 'all' ? 'All' : S.LABEL[t]) + ' <b>' + c[t] + '</b></button>';
    }).join('');
    if (!signedIn()) { pills.hidden = true; return empty('Your saved items', esc(S.EMPTY_OUT) + ' <a href="/lms-dashboard">Sign in</a>'); }
    var shown = S.byType(list, type);
    if (!shown.length) return empty(type === 'all' ? 'Nothing saved yet' : 'Nothing here yet', esc(S.emptyText(true, type)) + (type === 'all' ? ' <a href="/topics">Browse topics</a>' : ''));
    body.innerHTML = '<ul class="lb-list">' + shown.map(function (it) {
      return '<li class="lb-item"><span class="lb-kind">' + esc(S.ONE[it.type]) + '</span><div class="lb-main"><a class="lb-open" href="' + esc(it.url) + '">' + esc(it.title) + '</a>' +
        (it.note ? '<span class="lb-note">' + esc(it.note) + '</span>' : '') + '<span class="lb-when">' + esc(when(it.savedAt)) + '</span></div>' +
        '<button type="button" class="lb-x" data-id="' + esc(it.id) + '" aria-label="Remove ' + esc(it.title) + ' from Saved">Remove</button></li>';
    }).join('') + '</ul>';
  }
  pills.addEventListener('click', function (e) {
    var b = e.target.closest('.lb-pill'); if (!b) return;
    type = b.getAttribute('data-type');
    history.replaceState(null, '', type === 'all' ? location.pathname : '#' + type);
    paint();
    var again = pills.querySelector('[data-type="' + type + '"]'); if (again) again.focus();
  });
  body.addEventListener('click', function (e) {
    var b = e.target.closest('.lb-x'); if (!b) return;
    var id = b.getAttribute('data-id'), it = P.items().filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var li = b.closest('.lb-item'), next = li && (li.nextElementSibling || li.previousElementSibling);
    var nextId = next ? next.querySelector('.lb-x').getAttribute('data-id') : '';
    P.toggle(it).then(function () {
      var f = nextId && body.querySelector('.lb-x[data-id="' + nextId + '"]');
      (f || pills.querySelector('[aria-pressed="true"]') || body).focus();
    });
  });
  window.addEventListener('pa-saved', paint);
  window.addEventListener('pa-features', paint);
  window.addEventListener('pa-auth', function (e) { authKnown = true; if (!e.detail) paint(); });
  paint();
})();
