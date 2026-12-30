// downloads-ui.js: the AI Companion bar and the download buttons (window.PADownloads). Files are built in the browser
// from DownloadsCore payloads with a Blob; nothing is uploaded. A company can switch the downloads off
// (orgFeatures.aiDownloads): then the bar and the buttons stay hidden.
//   <div id="aiCompanion" data-ai-course="strategy-novice" hidden></div>   the bar for a course (lesson.html)
//   PADownloads.actionsHtml(payload, key)  buttons for one payload; PADownloads.wire(el) makes them work
(function () {
  var D = window.DownloadsCore;
  if (!D) return;
  var REG = {}, seq = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function on() { return !(window.PAFeatures && window.PAFeatures.aiDownloads === false); }
  function track(name, p) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, p); } catch (e) { /* analytics off */ } }

  function download(payload, id) {
    var blob = new Blob([payload.body], { type: D.mime(payload.fmt) });
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = D.fileName(payload.file || (id + (payload.kind === 'prompt' || payload.kind === 'pack' ? '_prompt' : '_template')), payload.fmt);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
    return Promise.resolve(fallback());
    function fallback() {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } t.remove(); return ok;
    }
  }
  // Compass opens with the prompt ready. The line goes by sessionStorage too, so a course prompt survives signing in.
  function tryInCompass(id, run) {
    try { sessionStorage.setItem('pa_compass_prompt', JSON.stringify({ id: id, run: run })); } catch (e) { /* storage off */ }
    track('ai_try_compass', { item: id });
    location.href = D.compassUrl(id);
  }

  function actionsHtml(payload, id, what) {
    if (!payload) return '';
    var key = 'k' + (++seq); REG[key] = { payload: payload, id: id };
    return D.actions(payload).map(function (a) {
      return '<button type="button" class="pa-dl' + (a.primary ? ' pa-dl-main' : '') + '" data-dl="' + key + '" data-dl-act="' + a.act + '"' +
        ' aria-label="' + esc(a.label + ', ' + what) + '">' + esc(a.label) + '</button>';
    }).join('');
  }
  function tryHtml(id, run, what) {
    var key = 'k' + (++seq); REG[key] = { id: id, run: run };
    return '<button type="button" class="pa-dl pa-dl-try" data-dl="' + key + '" data-dl-act="try" aria-label="' + esc('Try in Compass, ' + what) + '">Try in Compass</button>';
  }
  function wire(el) {
    if (!el || el.__dl) return; el.__dl = true;
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-dl]'); if (!b) return;
      var r = REG[b.getAttribute('data-dl')], act = b.getAttribute('data-dl-act'); if (!r) return;
      var live = el.querySelector('.pa-dl-status');
      var say = function (t) { if (live) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); } };
      var F = window.PAFunnel;
      if (act === 'download') { download(r.payload, r.id); track('ai_download', { item: r.id, fmt: r.payload.fmt }); if (F) F.assetDownload(r.id, r.payload.fmt); say('Downloaded ' + D.FILE_LABEL[r.payload.fmt] + ' file'); }
      else if (act === 'copy') { copy(D.copyText(r.payload)).then(function (ok) { say(ok ? 'Copied' : 'Copy did not work. Use Download instead.'); }); track('ai_copy', { item: r.id }); if (F) F.assetCopy(r.id, r.payload.fmt); }
      else if (act === 'try') tryInCompass(r.id, r.run);
    });
  }

  // the bar inside a course (the article view)
  function courseBar(el) {
    var cid = el.getAttribute('data-ai-course'), content = (window.CONTENT_OVERRIDES || {})[cid];
    var d = D.courseDownloads(cid, content);
    if (!d || !on()) { el.hidden = true; return; }
    var sd = D.saveData(d);
    el.className = 'pa-aibar';
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'AI Companion');
    el.innerHTML = '<span class="pa-aibar-h"><span class="pa-aibar-ico" aria-hidden="true">\u2726</span>AI Companion</span>' +
      '<span class="pa-aibar-g"><span class="pa-aibar-l">AI prompt <small>Markdown</small></span>' + actionsHtml(d.prompt, d.id, 'AI prompt') + '</span>' +
      '<span class="pa-aibar-g"><span class="pa-aibar-l">' + esc(d.tool.title) + ' <small>' + D.FILE_LABEL[d.tool.fmt] + '</small></span>' + actionsHtml(d.tool, d.id, d.tool.title) + '</span>' +
      '<span class="pa-aibar-g">' + tryHtml(d.id, d.prompt.run, 'AI prompt') +
      '<button type="button" class="pa-save" data-save-type="' + sd.type + '" data-save-ref="' + esc(sd.ref) + '" data-save-title="' + esc(sd.title) + '" data-save-url="' + esc(sd.url) + '" data-save-note="' + esc(sd.note) + '"></button></span>' +
      '<span class="pa-dl-status" role="status" aria-live="polite"></span>';
    el.hidden = false;
    wire(el);
    if (location.hash === '#aiCompanion' && !el.__seen) { el.__seen = true; el.scrollIntoView({ block: 'center' }); }
    if (window.PASaved) window.PASaved.refresh();
  }
  function paint() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ai-course]'), courseBar);
    Array.prototype.forEach.call(document.querySelectorAll('[data-ai-gated]'), function (x) { x.hidden = !on(); });
  }
  window.addEventListener('pa-features', paint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();

  window.PADownloads = { download: download, copy: copy, actionsHtml: actionsHtml, tryHtml: tryHtml, wire: wire, on: on, paint: paint, tryInCompass: tryInCompass };
})();
