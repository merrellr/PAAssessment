// cv-ui.js: "Add your CV or LinkedIn profile" on My shape (#cvPanel, under #shapePanel). A paid feature shown to
// everyone: people without it see what it does and how to get it (Pro, or their company switching it on).
// The file is read here, in the browser (PDF with pdf.js, Word with mammoth, both loaded only when needed), the
// contact details are taken out (CvCore.scrub) and only that text is sent to the Apps Script, which asks the AI.
// Nothing of the file is kept: only the levels, short quotes and a one-line summary (CvCore.clean).
//   CvUI.render({ record, member, keys, names, status(), analyze(text, source), save(rec), remove(), onChange(rec) })
//   status(): Promise<{ entitled, member, via: 'pro'|'company', left }>; analyze(): Promise<{ ok, result, left, error }>.
(function (root) {
  'use strict';
  var C = root.CvCore;
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  var MAMMOTH = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
  var LEVEL = ['', 'Limited', 'Moderate', 'Lots of', 'Advanced'];
  var MAX_FILE = 5 * 1024 * 1024;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var st = { o: null, rec: null, status: null, mode: 'view', busy: false, msg: '' };

  function load(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('load')); };
      document.head.appendChild(s);
    });
  }
  // The text of a PDF, Word or text file. Never sent anywhere as it is.
  function readFile(file) {
    var name = (file.name || '').toLowerCase();
    if (file.size > MAX_FILE) return Promise.reject(new Error('That file is over 5 MB. Try saving it again, or paste the text.'));
    if (/\.pdf$/.test(name) || file.type === 'application/pdf') {
      return (root.pdfjsLib ? Promise.resolve() : load(PDFJS + 'pdf.min.js')).then(function () {
        root.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
        return file.arrayBuffer();
      }).then(function (buf) { return root.pdfjsLib.getDocument({ data: buf }).promise; }).then(function (pdf) {
        var pages = [], n = Math.min(pdf.numPages, 12);
        for (var i = 1; i <= n; i++) pages.push(pdf.getPage(i).then(function (p) { return p.getTextContent(); }).then(function (tc) {
          var out = '', lastY = null;
          tc.items.forEach(function (it) { var y = it.transform ? it.transform[5] : null; if (lastY !== null && y !== lastY) out += '\n'; out += it.str; lastY = y; });
          return out;
        }));
        return Promise.all(pages).then(function (t) { return t.join('\n'); });
      });
    }
    if (/\.docx$/.test(name)) {
      return (root.mammoth ? Promise.resolve() : load(MAMMOTH)).then(function () { return file.arrayBuffer(); })
        .then(function (buf) { return root.mammoth.extractRawText({ arrayBuffer: buf }); }).then(function (r) { return r.value || ''; });
    }
    if (/\.(txt|md)$/.test(name) || /^text\//.test(file.type)) return file.text();
    return Promise.reject(new Error('Use a PDF, a Word file (.docx) or a text file, or paste the text.'));
  }

  // In a company (the status says so): sharing with its admins is offered, and on by default.
  function member() { return st.status ? !!st.status.member : !!(st.o && st.o.member); }

  function locked() {
    var ex = [['Roadmapping', 3, 'Led quarterly roadmap planning tied to company OKRs'], ['User research', 2, 'Ran 40 customer interviews a year and turned them into themes']];
    return '<section class="card cv-card cv-locked" aria-labelledby="cvT"><span class="eyebrow">My shape · Pro</span><h2 id="cvT">Add your CV or LinkedIn profile</h2>' +
      '<p class="cc-muted">The AI reads your experience and adds it to your shape as stated experience, with the line from your CV that shows it. Practice still counts for more.</p>' +
      '<div class="cv-example" aria-label="An example"><p class="cv-ex-h">Example</p><ul class="cv-list">' + ex.map(function (e) {
        return '<li><b>' + esc(e[0]) + '</b> <span class="cv-lv">' + LEVEL[e[1]] + '</span><q>' + esc(e[2]) + '</q></li>';
      }).join('') + '</ul></div>' +
      '<p class="cc-muted">Part of Compass Pro, or free when your company has it switched on.</p><a class="cc-btn sm" href="/request-info?topic=cv" id="cvGet">Ask about Pro</a></section>';
  }

  function form() {
    var o = st.o, s = st.status || {};
    return '<section class="card cv-card" aria-labelledby="cvT"><span class="eyebrow">My shape</span><h2 id="cvT">' + (st.rec ? 'Replace your CV' : 'Add your CV or LinkedIn profile') + '</h2>' +
      '<p class="cc-muted">The AI reads your experience and adds it to your shape as stated experience, with the line that shows it. ' + (typeof s.left === 'number' ? s.left + ' of ' + C.PER_MONTH + ' reads left this month.' : '') + '</p>' +
      '<fieldset class="cv-src"><legend>What is it?</legend><label><input type="radio" name="cvSrc" value="cv" checked> My CV</label> <label><input type="radio" name="cvSrc" value="linkedin"> My LinkedIn profile</label></fieldset>' +
      '<details class="cv-li"><summary>Getting your LinkedIn profile as a PDF</summary><ol><li>Open your profile on LinkedIn.</li><li>Choose <b>More</b>, then <b>Save to PDF</b>.</li><li>Choose that file below.</li></ol></details>' +
      '<div class="f"><label for="cvFile">File (PDF, Word or text)</label><input type="file" id="cvFile" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"></div>' +
      '<div class="f"><label for="cvText">Or paste the text</label><textarea id="cvText" rows="5" maxlength="40000"></textarea></div>' +
      '<label class="cv-tick"><input type="checkbox" id="cvConsent"> Send the text to the AI to read. Your email, phone, address and links are taken out first, here on your device. The file and the text are not kept: only the levels, short quotes and a one-line summary.</label>' +
      (member() ? '<label class="cv-tick"><input type="checkbox" id="cvShare" checked> Let my company’s admins see what it found (you can change this at any time)</label>' : '') +
      '<div class="cv-go"><button type="button" class="cc-btn" id="cvRead">Read it</button>' + (st.rec ? ' <button type="button" class="cc-btn ghost" id="cvCancel">Cancel</button>' : '') + '</div>' +
      '<p class="cv-msg" id="cvMsg" role="status" aria-live="polite">' + esc(st.msg) + '</p></section>';
  }

  function result() {
    var r = st.rec, o = st.o, names = o.names || {};
    var keys = Object.keys(r.levels).sort(function (a, b) { return r.levels[b] - r.levels[a]; });
    var when = r.at ? new Date(r.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    return '<section class="card cv-card" aria-labelledby="cvT"><span class="eyebrow">My shape</span><h2 id="cvT">From your ' + (r.source === 'linkedin' ? 'LinkedIn profile' : 'CV') + '</h2>' +
      (r.summary ? '<p>' + esc(r.summary) + '</p>' : '') +
      '<p class="cc-muted">' + keys.length + ' of 28 competencies' + (when ? ', read ' + esc(when) : '') + '. They count as stated experience: one piece of evidence each, below practice.</p>' +
      '<ul class="cv-list">' + keys.map(function (k) {
        return '<li><b>' + esc(names[k] || k) + '</b> <span class="cv-lv">' + LEVEL[r.levels[k]] + '</span>' + (r.quotes[k] ? '<q>' + esc(r.quotes[k]) + '</q>' : '') + '</li>';
      }).join('') + '</ul>' +
      (member() ? '<label class="cv-tick"><input type="checkbox" id="cvShare"' + (r.share ? ' checked' : '') + '> My company’s admins can see this</label>' : '') +
      '<div class="cv-go"><button type="button" class="cc-btn ghost sm" id="cvReplace">Replace</button> <button type="button" class="cc-btn ghost sm" id="cvDelete">Delete</button></div>' +
      '<p class="cv-msg" id="cvMsg" role="status" aria-live="polite">' + esc(st.msg) + '</p></section>';
  }

  function draw() {
    var p = $('cvPanel'); if (!p) return;
    var s = st.status;
    if (!st.rec && s && !s.entitled) { p.innerHTML = locked(); return; }
    if (!s && !st.rec) { p.innerHTML = ''; return; }
    p.innerHTML = st.rec && st.mode === 'view' ? result() : (s && s.entitled ? form() : locked());
    wire();
  }
  function say(m) { st.msg = m; var e = $('cvMsg'); if (e) e.textContent = m; }
  function busy(on) { st.busy = on; ['cvRead', 'cvReplace', 'cvDelete'].forEach(function (id) { var b = $(id); if (b) b.disabled = on; }); }

  function wire() {
    var o = st.o;
    var rd = $('cvRead');
    if (rd) rd.onclick = function () {
      if (st.busy) return;
      if (!$('cvConsent').checked) { say('Tick the box to send the text to the AI first.'); $('cvConsent').focus(); return; }
      var file = $('cvFile').files && $('cvFile').files[0], pasted = $('cvText').value;
      var srcEl = document.querySelector('input[name="cvSrc"]:checked'), source = srcEl ? srcEl.value : 'cv';
      var share = member() ? !!($('cvShare') && $('cvShare').checked) : false;
      busy(true); say(file ? 'Reading the file…' : 'Reading…');
      (file ? readFile(file) : Promise.resolve(pasted)).then(function (raw) {
        var text = C.scrub(raw);
        if (!C.enough(text)) throw new Error('There isn’t enough text to read. If your PDF is a scan, paste the text instead.');
        say('The AI is reading it. This takes about 20 seconds…');
        return o.analyze(text, source).then(function (res) {
          if (!res || !res.ok) throw new Error(res && res.error === 'quota' ? 'You’ve used this month’s ' + C.PER_MONTH + ' reads. Try again next month.'
            : res && res.error === 'not_entitled' ? 'Your account doesn’t include CV reading.' : 'The AI couldn’t read it just now. Try again in a minute.');
          if (st.status && typeof res.left === 'number') st.status.left = res.left;
          var rec = C.clean(res.result, o.keys, text, source);
          if (!rec) throw new Error('The AI didn’t find product management experience it could place. Check it’s the right file.');
          rec.share = share;
          return Promise.resolve(o.save(rec)).then(function () { return rec; });
        });
      }).then(function (rec) {
        st.rec = C.read(rec, o.keys); st.mode = 'view'; st.msg = 'Added to your shape.';
        if (root.PAAnalytics) root.PAAnalytics.event('cv_read', { source: rec.source, found: Object.keys(rec.levels).length });
        busy(false); draw(); if (o.onChange) o.onChange(st.rec); var h = $('cvT'); if (h) { h.tabIndex = -1; h.focus(); }
      }).catch(function (e) { busy(false); say(e && e.message && e.message !== 'load' ? e.message : 'That file couldn’t be opened. Paste the text instead.'); });
    };
    var cc = $('cvCancel'); if (cc) cc.onclick = function () { st.mode = 'view'; st.msg = ''; draw(); };
    var rp = $('cvReplace'); if (rp) rp.onclick = function () {
      if (st.status && !st.status.entitled) { say('Your account no longer includes CV reading. You can still delete it.'); return; }
      st.mode = 'form'; st.msg = ''; draw(); var f = $('cvFile'); if (f) f.focus();
    };
    var dl = $('cvDelete'); if (dl) dl.onclick = function () {
      if (!root.confirm('Delete what was read from your CV? Your shape goes back to your practice and skill check.')) return;
      busy(true);
      Promise.resolve(o.remove()).then(function () {
        st.rec = null; st.mode = 'form'; st.msg = 'Deleted.'; busy(false); draw(); if (o.onChange) o.onChange(null);
      }, function () { busy(false); say('Couldn’t delete it just now. Try again.'); });
    };
    var sh = $('cvShare');
    if (sh && st.rec && st.mode === 'view') sh.onchange = function () {
      var on = sh.checked, rec = Object.assign({}, st.rec, { share: on });
      Promise.resolve(o.save(rec)).then(function () {
        st.rec = rec; say(on ? 'Your company’s admins can see it.' : 'Only you can see it now.'); if (o.onChange) o.onChange(st.rec);
      }, function () { sh.checked = !on; say('Couldn’t change that just now. Try again.'); });
    };
  }

  function render(o) {
    if (!C) return;
    st.o = o; st.rec = C.read(o.record, o.keys); st.mode = st.rec ? 'view' : 'form'; st.msg = ''; st.status = null;
    draw();
    Promise.resolve(o.status && o.status()).then(function (s) { st.status = s || { entitled: false }; draw(); }, function () { st.status = { entitled: false }; draw(); });
  }
  root.CvUI = { render: render, readFile: readFile };
})(typeof window !== 'undefined' ? window : globalThis);
