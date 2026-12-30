/* What's new page (whats-new.html): filter pills with counts, then the updates as a timeline, one card per day.
   Entries this device hadn't seen are marked Unread on this visit, then remembered as seen (WhatsNewCore, on
   this device only). A company that switched What's new off (orgFeatures.whatsNew === false) sees a short note. */
(function () {
  'use strict';
  var W = window.WhatsNewCore, pills = document.getElementById('wnPills'), body = document.getElementById('wnBody');
  if (!W || !pills || !body) return;
  var items = W.list(window.PA_WHATS_NEW || []), cat = '', state = { seen: [] };
  try { state = W.readState(localStorage.getItem(W.KEY)); } catch (e) { /* storage off: everything is new */ }
  var fresh = {};
  W.unseen(items, state).forEach(function (it) { fresh[it.id] = true; });
  try { localStorage.setItem(W.KEY, JSON.stringify(W.markSeen(state, items))); } catch (e) { /* storage off */ }
  try { window.dispatchEvent(new Event('pa-news-seen')); } catch (e) { /* old browser */ }
  try { var q = new URLSearchParams(location.search).get('area'); if (W.CATS.indexOf(q) > -1) cat = q; } catch (e) { /* no filter */ }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ext(u) { return /^https:\/\//.test(u); }
  function track(name, extra) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, extra || {}); } catch (e) { /* no analytics */ } }

  function paintPills() {
    var c = W.counts(items);
    pills.innerHTML = ['All'].concat(W.CATS).map(function (k) {
      var on = (k === 'All' && !cat) || k === cat;
      return '<button type="button" class="wn-pill" data-cat="' + (k === 'All' ? '' : k) + '" aria-pressed="' + on + '">' + esc(k) + ' <b>' + c[k] + '</b></button>';
    }).join('');
  }
  function paint() {
    if (window.PAFeatures && window.PAFeatures.whatsNew === false) {
      pills.hidden = true;
      body.innerHTML = '<div class="wn-off"><h2>What’s new is turned off</h2><p>Your company has switched off release notes in Learning. Your courses and toolkits work as before.</p></div>';
      return;
    }
    pills.hidden = false;
    paintPills();
    var shown = W.byCat(items, cat);
    if (!shown.length) {
      body.innerHTML = '<div class="wn-empty"><h2>Nothing here yet</h2><p>' + (cat ? 'No ' + esc(cat.toLowerCase()) + ' updates so far. Try All to see everything.' : 'Updates will appear here as Learning grows.') + '</p></div>';
      return;
    }
    body.innerHTML = '<ol class="wn-list">' + W.groups(shown).map(function (g) {
      return '<li class="wn-day"><section class="wn-card" aria-label="' + esc(W.longDate(g.date)) + '"><div class="wn-head"><h2><time datetime="' + g.date + '">' + esc(W.longDate(g.date)) + '</time></h2><span>' + W.updatesLabel(g.items.length) + '</span></div>' +
        g.items.map(function (it) {
          var x = ext(it.url);
          return '<article class="wn-item"><div class="wn-top">' + (it.kind ? '<span class="wn-kind k-' + esc(it.kind) + '">' + esc(it.kind) + '</span>' : '') +
            '<h3><a href="' + esc(it.url) + '"' + (x ? ' target="_blank" rel="noopener"' : '') + ' data-id="' + esc(it.id) + '">' + esc(it.title) + (x ? '<span aria-hidden="true"> ↗</span><span class="cp-sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"> (opens in a new tab)</span>' : '') + '</a></h3>' +
            (fresh[it.id] ? '<span class="wn-unread">Unread</span>' : '') + '<span class="wn-cat">' + esc(it.cat) + '</span></div><p>' + esc(it.summary) + '</p></article>';
        }).join('') + '</section></li>';
    }).join('') + '</ol>';
  }
  pills.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]');
    if (!b) return;
    cat = b.getAttribute('data-cat');
    paint();
    var again = pills.querySelector('[data-cat="' + cat + '"]');
    if (again) again.focus();
    track('whats_new_filter', { area: cat || 'All' });
  });
  body.addEventListener('click', function (e) { var a = e.target.closest('a[data-id]'); if (a) track('whats_new_open', { id: a.getAttribute('data-id') }); });
  window.addEventListener('pa-features', paint);
  paint();
  track('whats_new_view', { unread: Object.keys(fresh).length });
})();
