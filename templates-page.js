/* templates.html: AI Plugin Packs first, then the curated templates and playbooks in the four Topic Matrix columns
   (downloads-core.js). Every card has its AI prompt and tool template to download or copy, Try in Compass and Save.
   The filter box narrows the cards; #id jumps to one. Switched off for a company (orgFeatures.aiDownloads), the
   page says so. */
(function () {
  'use strict';
  var D = window.DownloadsCore, U = window.PADownloads, T = window.TopicsCore;
  var body = document.getElementById('tlBody'), q = document.getElementById('tlQ'), jump = document.getElementById('tlJump'), count = document.getElementById('tlCount');
  if (!D || !U || !body) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var COLS = (T ? T.COLUMNS : []).map(function (c) { return { id: c.id, t: c.t }; });
  var p = new URLSearchParams(location.search);
  if (p.get('q')) q.value = p.get('q').slice(0, 60);

  function save(x) {
    var s = D.saveData(x);
    return '<button type="button" class="pa-save" data-save-type="' + s.type + '" data-save-ref="' + esc(s.ref) + '" data-save-title="' + esc(s.title) +
      '" data-save-url="' + esc(s.url) + '" data-save-note="' + esc(s.note) + '"></button>';
  }
  function teams() { return '<span class="tl-badge tl-teams">Teams and Organizations</span>'; }
  function packCard(x) {
    return '<article class="tl-card tl-pack" id="' + x.id + '" aria-labelledby="h_' + x.id + '"><div class="tl-top"><span class="tl-badge">\u2726 AI Plugin Pack</span>' + save(x) + '</div>' +
      '<h3 id="h_' + x.id + '">' + esc(x.t) + '</h3><p>' + esc(x.s) + '</p>' +
      '<ul class="tl-cmds" aria-label="Commands">' + x.commands.map(function (c) { return '<li><code>' + esc(c[0]) + '</code> ' + esc(c[1]) + '</li>'; }).join('') + '</ul>' +
      '<p class="tl-note">' + esc(x.note) + '</p>' +
      '<div class="tl-row"><span class="tl-row-l">Command pack <small>Markdown</small></span>' + U.actionsHtml(x.prompt, x.id, x.t) + U.tryHtml(x.id, x.prompt.run, x.t) + '</div>' +
      '<p class="tl-note">' + teams() + ' Organization accounts can run these commands on shared company material through the Product Advisory MCP server, once their company admin turns it on.</p></article>';
  }
  // A starter kit: several files, each with its own download and copy, plus the masking note.
  function kitCard(x) {
    return '<article class="tl-card tl-pack tl-kit" id="' + x.id + '" aria-labelledby="h_' + x.id + '"><div class="tl-top"><span class="tl-badge">\u2726 ' + esc(D.KIND_LABEL.kit) + '</span>' + save(x) + '</div>' +
      '<h3 id="h_' + x.id + '">' + esc(x.t) + '</h3><p>' + esc(x.s) + '</p>' +
      x.files.map(function (f) {
        return '<div class="tl-row"><span class="tl-row-l">' + esc(f.title) + ' <small>' + D.FILE_LABEL[f.fmt] + '</small></span>' + U.actionsHtml(f, x.id, f.title) + '</div>' +
          (f.note ? '<p class="tl-note tl-file-note">' + esc(f.note) + '</p>' : '');
      }).join('') +
      '<div class="tl-row"><span class="tl-row-l">Work through it with Compass</span>' + U.tryHtml(x.id, x.prompt.run, x.t) + '</div>' +
      '<p class="tl-note tl-mask"><b>Masking:</b> ' + esc(x.note) + '</p></article>';
  }
  function card(x) {
    return '<article class="tl-card" id="' + x.id + '" aria-labelledby="h_' + x.id + '"><div class="tl-top"><span class="tl-badge">' + esc(D.KIND_LABEL[x.kind]) + '</span>' + save(x) + '</div>' +
      '<h3 id="h_' + x.id + '">' + esc(x.t) + '</h3><p>' + esc(x.s) + '</p>' +
      '<div class="tl-row"><span class="tl-row-l">AI prompt <small>Markdown</small></span>' + U.actionsHtml(x.prompt, x.id, 'AI prompt for ' + x.t) + U.tryHtml(x.id, x.prompt.run, x.t) + '</div>' +
      '<div class="tl-row"><span class="tl-row-l">' + esc(x.tool.title) + ' <small>' + D.FILE_LABEL[x.tool.fmt] + '</small></span>' + U.actionsHtml(x.tool, x.id, x.tool.title) + '</div></article>';
  }
  function paint() {
    if (!U.on()) {
      jump.parentNode.hidden = true;
      body.innerHTML = '<div class="tl-empty"><h2>AI downloads are switched off</h2><p>Your company has switched off AI prompts, templates and AI Plugin Packs. <a href="/my-learning">Go to My Learning</a></p></div>';
      return;
    }
    jump.parentNode.hidden = false;
    var all = D.filter(q.value, '', ''), packs = all.filter(function (x) { return x.kind === 'pack' || x.kind === 'kit'; });
    var secs = [{ id: 'packs', t: 'AI Plugin Packs', s: 'Command packs you set up once in an AI chat, then run week after week, and starter kits of ready files.', xs: packs, draw: function (x) { return x.kind === 'kit' ? kitCard(x) : packCard(x); } }].concat(COLS.map(function (c) {
      return { id: 'col_' + c.id, t: c.t, s: 'Templates and playbooks for ' + c.t.toLowerCase().replace(/\bai\b/g, 'AI') + '.', xs: all.filter(function (x) { return x.col === c.id && x.kind !== 'pack' && x.kind !== 'kit'; }), draw: card };
    }));
    jump.innerHTML = secs.map(function (s) { return '<a href="#' + s.id + '">' + esc(s.t) + '</a>'; }).join('');
    var shown = secs.filter(function (s) { return s.xs.length; });
    body.innerHTML = shown.length ? shown.map(function (s) {
      return '<section class="tl-sec" id="' + s.id + '" aria-labelledby="hs_' + s.id + '"><h2 id="hs_' + s.id + '">' + esc(s.t) + '</h2><p>' + esc(s.s) + '</p>' +
        '<div class="tl-grid">' + s.xs.map(s.draw).join('') + '</div></section>';
    }).join('') : '<div class="tl-empty"><h2>Nothing matches</h2><p>Try fewer words, or <a href="/templates">see everything</a>.</p></div>';
    body.insertAdjacentHTML('beforeend', '<span class="pa-dl-status sr-only" role="status" aria-live="polite"></span>');
    count.textContent = all.length + (all.length === 1 ? ' item' : ' items');
    U.wire(body);
    if (window.PASaved) window.PASaved.refresh();
  }
  var t = 0;
  q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(paint, 120); });
  window.addEventListener('pa-features', paint);
  paint();
  if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
})();
