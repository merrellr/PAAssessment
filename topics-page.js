/* topics.html: the Topic and Role Matrix (topics-core.js). Four columns of topic lanes; the filter box and the
   area menu narrow them, and ?area=discovery or #lane jumps straight in. Courses open at the learner's own level
   when they are signed in and have taken the assessment. Each lane can be saved (Saved Library, type framework).
   Switched off for a company (orgFeatures.topicMatrix), the page says so. */
(function () {
  'use strict';
  var T = window.TopicsCore;
  var grid = document.getElementById('tpGrid'), q = document.getElementById('tpQ'), sel = document.getElementById('tpArea');
  if (!T || !grid) return;
  var level = 'novice';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function on() { return !(window.PAFeatures && window.PAFeatures.topicMatrix === false); }
  Object.keys(T.AREA).forEach(function (a) { var o = document.createElement('option'); o.value = a; o.textContent = T.AREA[a]; sel.appendChild(o); });
  var p = new URLSearchParams(location.search);
  if (T.AREA[p.get('area')]) sel.value = p.get('area');
  if (p.get('q')) q.value = p.get('q').slice(0, 60);

  // the column's templates, playbooks and AI Plugin Packs (downloads-core.js), unless the company switched downloads off
  function templates(col) {
    var DL = window.DownloadsCore;
    if (!DL || (window.PAFeatures && window.PAFeatures.aiDownloads === false)) return '';
    var xs = DL.filter(q.value, sel.value, col);
    if (!xs.length) return '';
    return '<article class="tp-lane tp-tpl"><h3>Templates and playbooks</h3><ul class="tp-links">' + xs.map(function (x) {
      return '<li><a class="tp-link" href="' + esc(DL.url(x)) + '"><small>' + esc(DL.KIND_LABEL[x.kind]) + (x.tool ? ' \u00b7 ' + DL.FILE_LABEL[x.tool.fmt] : '') + '</small>' + esc(x.t) + '</a></li>';
    }).join('') + '</ul></article>';
  }
  function paint() {
    if (!on()) {
      q.parentNode.hidden = true;
      grid.innerHTML = '<div class="lb-empty" style="grid-column:1/-1"><h2>Topics are switched off</h2><p>Your company has switched off the topic matrix. <a href="/my-learning">Go to My Learning</a></p></div>';
      return;
    }
    q.parentNode.hidden = false;
    var keep = {}; T.filter(q.value, sel.value).forEach(function (l) { keep[l.id] = 1; });
    grid.innerHTML = T.COLUMNS.map(function (c) {
      var ls = c.lanes.filter(function (l) { return keep[l.id]; });
      return '<section class="tp-col" aria-labelledby="tpc-' + c.id + '"><h2 id="tpc-' + c.id + '">' + esc(c.t) + '</h2>' +
        (ls.length ? ls.map(function (l) {
          return '<article class="tp-lane" id="' + l.id + '"><h3>' + esc(l.t) + '</h3><p>' + esc(l.s) + '</p><ul class="tp-links">' +
            T.laneLinks(l, level).map(function (k) { return '<li><a class="tp-link" href="' + esc(k.u) + '"><small>' + esc(k.kind) + '</small>' + esc(k.t) + '</a></li>'; }).join('') +
            '</ul></article>';
        }).join('') : '<p class="tp-none">No topics here match.</p>') + templates(c.id) + '</section>';
    }).join('');
    var kits = document.getElementById('tpKits');
    if (kits && !kits.firstChild) kits.innerHTML = '<h2>Toolkits</h2><ul class="tp-kits">' + T.TOOLKITS.map(function (k) {
      return '<li class="tp-kit"><a class="tp-link" href="' + esc(k.u) + '"><small>Toolkit</small>' + esc(k.t) + '</a><button type="button" class="pa-save" data-save-type="toolkit" data-save-ref="' + k.id +
        '" data-save-title="' + esc(k.t) + '" data-save-url="' + esc(k.u) + '" data-save-note="' + esc(k.s) + '"></button></li>';
    }).join('') + '</ul>';
    if (window.PASaved) window.PASaved.refresh();
  }
  var t = 0;
  q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(paint, 120); });
  sel.addEventListener('change', function () {
    var u = new URL(location.href);
    if (sel.value) u.searchParams.set('area', sel.value); else u.searchParams.delete('area');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    paint();
  });
  window.addEventListener('pa-features', paint);
  window.addEventListener('pa-auth', function (e) {
    if (!e.detail || !window.PAAccount.loadProgress) return;
    window.PAAccount.loadProgress().then(function (pr) {
      var lv = pr && pr.assessmentResult && pr.assessmentResult.tier ? T.levelOf(pr.assessmentResult.tier) : 'novice';
      if (lv !== level) { level = lv; paint(); }
    });
  });
  paint();
  if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
})();
