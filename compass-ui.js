/* Compass, the assistant in Learning's header (the Compass button pa-shell.js draws). A panel on the right that can
   go full screen; it answers about what's on the page (window.PACompassPage, see compass-core.js) and the lessons,
   with numbered sources. The conversation stays for this tab as you move between pages (sessionStorage), and the
   panel reopens where you left it. Nothing is sent until the learner asks. Server: apps-script/Code.gs, section 14b.

   Saved chats: signed in, each conversation is saved to the learner's own account (PAAccount.compass in
   account-menu.js, compass-history-core.js) and listed in Your chats: the rail of the full view, and the Recent chats
   menu in the panel's header. The panel and the full view are one component, so the open chat, its messages and the
   selected chat stay the same when you switch. compass.html is the same view as a page of its own
   (window.PACompassMode = 'page'). Signed out, Compass answers from the local guides and the chat stays in this tab.

   PACompass.open(), .close(), .toggle(), .ask(question), .newChat(), .openChat(id) */
(function () {
  'use strict';
  if (window.PACompass) return;
  var C = window.CompassCore;
  if (!C) return;
  var KEY = 'pa_compass_v1';
  var ICON = C.ICON;   // CompassIcon (compass-core.js)
  var EXPAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  var SHRINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var NEW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  var H = window.CompassHistory;   // compass-history-core.js (saved chats); without it Compass works as before
  var PAGE = window.PACompassMode === 'page';   // compass.html
  var wantPrompt = PAGE ? (new URLSearchParams(location.search).get('prompt') || '') : '';   // Try in Compass (downloads-ui.js)
  var HISTORY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>';
  var RAIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>';
  var PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  var BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

  var state = load();
  function load() {
    try { var s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.msgs)) return s; } catch (e) { /* storage off */ }
    return { msgs: [], open: false, full: false, left: null, local: false, turn: 0, cid: null, title: null, n: 0, tags: [] };
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ msgs: state.msgs.slice(-30), open: state.open, full: state.full, left: state.left, local: !!state.local, turn: state.turn || 0,
    cid: state.cid || null, title: state.title || null, n: state.n || 0, tags: state.tags || [] })); } catch (e) { /* storage off */ } }
  if (PAGE) state.full = true;

  /* ---------------------------------------------------------------- who is signed in */
  function acct() { return window.PAAccount || null; }
  function signedIn() { var a = acct(); return !!(a && a.user && a.compass && H); }
  // Known to be signed out (not just still loading): Compass then answers from the local guides only.
  function signedOut() { var a = acct(); return !(a && a.user) && (!a || a.ready !== false); }
  // The Assistant (assistant-core.js): starters and local only answers, unless the company switched it off (orgFeatures.assistant).
  var AS = window.AssistantCore;
  function assistantOn() { return !!AS && !(window.PAFeatures && window.PAFeatures.assistant === false); }
  function localOnly() { return assistantOn() && (!!state.local || signedOut()); }
  /* Tailoring (tailor-core.js): the learner's own scores, level and focus areas pick starter questions and the area
     the Next best artifact starter looks at. Off on this device with Turn off; a company can switch it off. */
  var TL = window.CompassTailor, tailor = null, tailorLoading = false;
  function tailorOn() {
    if (!TL || (window.PAFeatures && window.PAFeatures.compassTailoring === false)) return false;
    try { return !TL.isOff(localStorage.getItem(TL.KEY)); } catch (e) { return true; }
  }
  function loadTailor() {
    var a = acct();
    if (!tailorOn() || tailor || tailorLoading || !a || !a.user || !a.loadProgress) return;
    tailorLoading = true;
    a.loadProgress().then(function (p) { tailor = TL.fromProgress(p || {}); }, function () { /* no profile */ })
      .then(function () { tailorLoading = false; if ((state.open || PAGE) && !state.msgs.length) paintLog(); });
  }
  function track(name, extra) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, extra || {}); } catch (e) { /* no analytics */ } }  // GA and PostHog (analytics.js)

  function pageInfo() {
    try { var p = typeof window.PACompassPage === 'function' ? window.PACompassPage() : null; if (p && (p.x || p.pin)) return { k: C.SEES[p.k] ? p.k : 'page', t: String(p.t || ''), x: String(p.x || ''), pin: String(p.pin || '') }; } catch (e) { /* no page info */ }
    return null;
  }
  function kind() { var p = pageInfo(); return p ? p.k : 'page'; }

  /* ---------------------------------------------------------------- the panel */
  var panel = document.createElement(PAGE ? 'section' : 'aside');
  panel.className = 'cp' + (PAGE ? ' cp-page full' : '');
  panel.id = 'paCompass';
  if (!PAGE) panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Compass, your learning assistant');
  panel.hidden = !PAGE;
  panel.innerHTML =
    '<nav class="cp-rail" aria-label="Your chats">' +
    '<button type="button" class="cp-railnew">' + NEW + '<span>New chat</span></button>' +
    '<h2 class="cp-rail-h">Your chats</h2><p class="cp-rail-note"></p><ul class="cp-chats"></ul></nav>' +
    '<div class="cp-in">' +
    '<header class="cp-head"><button type="button" class="cp-btn cp-railbtn" aria-label="Your chats" title="Your chats" aria-expanded="false">' + RAIL + '</button>' +
    '<span class="cp-mark">' + ICON + '</span><div class="cp-id"><b>Compass</b><button type="button" class="cp-sees" aria-expanded="false" title="Show all of what Compass sees"></button></div>' +
    '<button type="button" class="cp-btn cp-new" title="New chat" aria-label="New chat">' + NEW + '</button>' +
    '<span class="cp-recentwrap"><button type="button" class="cp-btn cp-recent" title="Recent chats" aria-label="Recent chats" aria-haspopup="true" aria-expanded="false">' + HISTORY_ICON + '</button>' +
    '<div class="cp-menu" hidden></div></span>' +
    '<button type="button" class="cp-btn cp-full" aria-pressed="false"></button>' +
    '<button type="button" class="cp-btn cp-x" aria-label="Close Compass" title="Close">' + CLOSE + '</button></header>' +
    '<div class="cp-log" role="log" aria-live="polite" tabindex="-1"></div>' +
    '<div class="cp-gate" role="region" aria-label="Sign in to ask Compass" hidden></div>' +
    '<form class="cp-form"><label class="cp-sr" for="cpInput">Ask Compass</label>' +
    '<textarea id="cpInput" rows="1" maxlength="400" placeholder=""></textarea>' +
    '<button type="submit" class="cp-send" aria-label="Ask">' + SEND + '</button></form>' +
    '<div class="cp-mode"><label class="cp-local"><input type="checkbox" class="cp-local-in"> <span>Local sources only</span></label>' +
    '<button type="button" class="cp-reset">Reset conversation</button></div>' +
    '<p class="cp-foot"></p></div>';
  var mount = PAGE ? document.getElementById('compassMount') : null;
  (mount || document.body).appendChild(panel);
  var log = panel.querySelector('.cp-log'), input = panel.querySelector('textarea'), form = panel.querySelector('form');
  var fullBtn = panel.querySelector('.cp-full'), opener = null, busy = false, whyOpen = false;
  var LP = window.CompassLimitPop, limitPop = LP ? LP.control(panel.querySelector('.cp-foot'), document, function () { track('compass_limit_why', { team: 0, pop: 1 }); }) : null;
  // "Why a limit?" beside the questions left today: explains the daily limit and how a team gets more
  panel.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.cp-why-limit');
    if (!b) return;
    whyOpen = !whyOpen; paintChrome();
    var again = panel.querySelector('.cp-why-limit'); if (again) again.focus();
    if (whyOpen) track('compass_limit_why', { team: state.team ? 1 : 0 });
  });
  panel.querySelector('.cp-sees').addEventListener('click', function () {
    var b = this, on = !b.classList.contains('open');
    b.classList.toggle('open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false');
    b.title = on ? 'Show less' : 'Show all of what Compass sees';
  });
  var rail = panel.querySelector('.cp-rail'), railBtn = panel.querySelector('.cp-railbtn'), menu = panel.querySelector('.cp-menu'), recentBtn = panel.querySelector('.cp-recent');
  var chats = [], chatsLoaded = false, chatsLoading = null, synced = false, opening = false, note = '', railOpen = false, editing = null, confirming = null;

  function paintChrome() {
    var k = kind();
    var sees = panel.querySelector('.cp-sees');
    sees.textContent = 'Sees: ' + C.seesLine(k);
    // cut short in the narrow header: the line opens in full when clicked, and the button only shows when it is cut
    sees.classList.toggle('cp-cut', sees.classList.contains('open') || sees.scrollWidth > sees.clientWidth + 1);
    input.placeholder = C.PLACEHOLDER[k];
    panel.classList.toggle('full', !!state.full);
    panel.classList.toggle('rail-open', !!(state.full && railOpen));
    if (!PAGE) document.documentElement.classList.toggle('cp-full-open', !!(state.open && state.full));
    syncDock();
    fullBtn.hidden = PAGE; panel.querySelector('.cp-x').hidden = PAGE;
    fullBtn.setAttribute('aria-pressed', state.full ? 'true' : 'false');
    fullBtn.setAttribute('aria-label', state.full ? 'Back to the side panel' : 'Open full page');
    fullBtn.title = state.full ? 'Side panel' : 'Full page';
    fullBtn.innerHTML = state.full ? SHRINK : EXPAND;
    railBtn.hidden = !state.full || !H;
    railBtn.setAttribute('aria-expanded', railOpen ? 'true' : 'false');
    recentBtn.hidden = !!state.full || !signedIn();
    if (recentBtn.hidden) closeMenu();
    var on = assistantOn(), loc = localOnly(), out = signedOut();
    panel.querySelector('.cp-mode').hidden = !on && !state.msgs.length;
    panel.querySelector('.cp-local').hidden = !on;
    var box = panel.querySelector('.cp-local-in');
    box.checked = loc; box.disabled = out;
    box.parentNode.title = out ? 'Signed out, Compass answers from the local guides only' : '';
    panel.querySelector('.cp-reset').hidden = !state.msgs.length;
    if (loc) input.placeholder = 'Ask the local guides, toolkits and case studies…';
    // Signed out, Compass is a preview: the composer is read only, and trying to ask shows the sign in prompt.
    input.readOnly = out; form.classList.toggle('cp-locked', out);
    panel.querySelector('.cp-send').setAttribute('aria-label', out ? 'Sign in to ask' : 'Ask');
    if (out && H) input.placeholder = H.GATE.placeholder;
    if (out) panel.querySelector('.cp-mode').hidden = !state.msgs.length;
    panel.querySelector('.cp-local').hidden = !on || out;
    if (!out) hideGate();
    var links = H ? H.gateLinks(PAGE ? '/compass' : location.pathname, PAGE ? '' : location.search) : { signIn: '/lms-dashboard' };
    if (out) { panel.querySelector('.cp-foot').innerHTML = 'This is a preview. <a class="cp-signin" href="' + C.esc(links.signIn) + '">Sign in</a> to ask Compass and save your chats.'; return; }
    panel.querySelector('.cp-foot').innerHTML = (loc ? 'Local sources only: answers come from the guides, toolkits and case studies on this site, worked out on your device. Nothing is sent.' :
      'Answers come only from this page and the courses, with sources. Nothing is shared until you ask.') +
      (state.left !== null && state.left !== undefined ? ' <span class="cp-left">' + state.left + ' question' + (state.left === 1 ? '' : 's') + ' left today.</span>' +
        // a free account: "Need more questions?" opens the limit popover (compass-limit-pop.js); a company member keeps "Why a limit?"
        (!state.team && LP ? ' ' + LP.html('cpLimitPop') :
        H && H.LIMIT ? ' <button type="button" class="cp-why-limit" aria-expanded="' + (whyOpen ? 'true' : 'false') + '">' + H.LIMIT.why + '</button>' +
          (whyOpen ? '<span class="cp-limit-note">' + H.limitNote(!!state.team) + '</span>' : '') : '') : '');
    if (limitPop) limitPop.sync();
  }

  function welcome() {
    var k = kind(), box = document.createElement('div');
    box.className = 'cp-hello';
    box.innerHTML = '<p><b>Hi, I’m Compass.</b> Ask me anything about ' + C.esc(C.SEES[k].charAt(0).toLowerCase() + C.SEES[k].slice(1)) +
      ' or your courses. I answer from the course itself and show where each answer comes from.</p>' +
      (assistantOn() ? '<p class="cp-flow-h">Start with your learning flow</p><div class="cp-starters"></div>' : '') + '<div class="cp-chips"></div>';
    var chips = box.querySelector('.cp-chips'), starters = box.querySelector('.cp-starters');
    if (signedOut() && H) {
      var ex = document.createElement('div'); ex.className = 'cp-example';
      ex.innerHTML = '<p class="cp-flow-h">Example answer</p><div class="cp-msg cp-u">' + C.esc(H.EXAMPLE.q) + '</div><div class="cp-msg cp-a"><p>' + C.esc(H.EXAMPLE.a) + '</p>' +
        '<p class="cp-ex-src">From <a href="' + C.esc(H.EXAMPLE.src.u) + '">' + C.esc(H.EXAMPLE.src.t) + '</a></p></div>';
      box.appendChild(ex);
    }
    var mine = tailorOn() && tailor ? TL.prompts(tailor) : [];
    if (mine.length) {
      var tb = document.createElement('div'); tb.className = 'cp-tailor';
      tb.innerHTML = '<p class="cp-flow-h">For you</p><p class="cp-tailor-why">' + C.esc(TL.summary(tailor)) + ' <a href="' + TL.EDIT_URL + '">Edit profile</a> ' +
        '<button type="button" class="cp-tailor-off">Turn off</button></p><div class="cp-chips cp-mine"></div>';
      mine.forEach(function (q) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'cp-chip'; b.textContent = q;
        b.addEventListener('click', function () { track('compass_tailored_ask'); ask(q); });
        tb.querySelector('.cp-mine').appendChild(b);
      });
      tb.querySelector('.cp-tailor-off').addEventListener('click', function () {
        try { localStorage.setItem(TL.KEY, 'off'); } catch (e) { /* storage off */ }
        track('compass_tailor_off'); paintLog(); input.focus();
      });
      box.insertBefore(tb, box.children[1] || null);
    }
    if (starters) AS.STARTERS.forEach(function (st) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cp-starter'; b.setAttribute('data-starter', st.id);
      b.innerHTML = '<b>' + C.esc(st.label) + '</b><small>' + C.esc(STARTER_NOTE[st.id] || '') + '</small>';
      b.addEventListener('click', function () { runStarter(st.id); });
      starters.appendChild(b);
    });
    C.SUGGEST[k].forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cp-chip'; b.textContent = q;
      b.addEventListener('click', function () { ask(q); });
      chips.appendChild(b);
    });
    return box;
  }

  var STARTER_NOTE = { next: 'One toolkit for your biggest gap', bias: 'A short drill from a lesson', trade: 'A case study choice to weigh' };

  function msgNode(m) {
    var d = document.createElement('div');
    d.className = 'cp-msg cp-' + m.r + (m.err ? ' cp-err' : '') + (m.local ? ' cp-localmsg' : '') + (m.fallback ? ' cp-fallback' : '');
    if (m.r === 'a' && m.local && !m.err) { var tag = document.createElement('span'); tag.className = 'cp-tag'; tag.textContent = 'Local sources'; d.appendChild(tag); }
    if (m.r === 'u') { d.textContent = m.t; return d; }
    if (m.err === 'daily_limit' && H && H.LIMIT) { d.innerHTML = '<p>' + C.errorText(m.err) + ' ' + H.limitNote(!!state.team) + '</p>'; return d; }
    if (m.err) { d.innerHTML = '<p>' + C.errorText(m.err) + (m.why ? '<small class="cp-why">Details: ' + C.esc(m.why) + '</small>' : '') + '</p>'; return d; }
    var body = document.createElement('div'); body.className = 'cp-body'; body.innerHTML = C.render(m.t, m.src); d.appendChild(body);
    var cited = (m.cited || []).filter(function (n) { return m.src && m.src[n - 1]; });
    if (cited.length) {
      var ol = document.createElement('ol');
      ol.className = 'cp-src';
      cited.sort(function (a, b) { return a - b; }).forEach(function (n) {
        var s = m.src[n - 1], li = document.createElement('li');
        li.innerHTML = '<b>' + n + '</b> ' + (s.self || !s.u ? '<span>' + C.esc(s.t) + '</span>' : '<a href="' + C.esc(s.u) + '">' + C.esc(s.t) + '</a>');
        ol.appendChild(li);
      });
      d.appendChild(ol);
    }
    var acts = document.createElement('div');
    acts.className = 'cp-acts';
    var copy = document.createElement('button');
    copy.type = 'button'; copy.textContent = 'Copy';
    copy.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(m.t.replace(/\[\d\]/g, '')).then(function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1500); }, function () { /* not allowed */ });
    });
    acts.appendChild(copy);
    d.appendChild(acts);
    return d;
  }

  function paintLog() {
    log.textContent = '';
    if (note) { var nb = document.createElement('p'); nb.className = 'cp-note'; nb.setAttribute('role', 'status'); nb.textContent = note; log.appendChild(nb); }
    if (opening) { var ld = document.createElement('p'); ld.className = 'cp-note'; ld.textContent = 'Opening your chat…'; log.appendChild(ld); return; }
    if (!state.msgs.length) log.appendChild(welcome());
    state.msgs.forEach(function (m) { log.appendChild(msgNode(m)); });
    if (busy) {
      var w = document.createElement('div');
      w.className = 'cp-msg cp-a cp-wait';
      w.innerHTML = '<span class="cp-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="cp-sr">Compass is reading the page and the lessons</span>';
      log.appendChild(w);
    }
    log.scrollTop = log.scrollHeight;
  }

  /* ---------------------------------------------------------------- local answers (the Assistant) */
  var caseLoading = null;
  function loadCases() {
    if (window.PA_CASES) return Promise.resolve();
    if (caseLoading) return caseLoading;
    caseLoading = new Promise(function (resolve) {
      var s = document.createElement('script'); s.src = 'case-index.js?v=20261227'; s.onload = resolve; s.onerror = function () { caseLoading = null; resolve(); };
      document.head.appendChild(s);
    });
    return caseLoading;
  }
  function localData() {
    var A = window.ArtifactCore, scores = null, done = {};
    try { if (A) { scores = A.readScores(localStorage.getItem(A.SCORES_KEY)); done = A.readDone(localStorage.getItem(A.DONE_KEY)); } } catch (e) { /* storage off */ }
    if (A && window.PAScores) scores = A.readScores({ pct: window.PAScores, at: '' }) || scores;   // the page's own, freshest scores
    if (A && tailorOn() && tailor && tailor.pct) scores = A.readScores({ pct: TL.focusPct(tailor), at: '' }) || scores;   // their focus areas first
    return { ask: window.PA_ASK || [], cases: window.PA_CASES || [], scores: scores, done: done };
  }
  function askLocal(q, starterId, label) {
    if (signedOut()) return gate();
    if (busy) return;
    state.msgs.push({ r: 'u', t: label || q });
    busy = true; save(); paintLog();
    input.value = ''; fit();
    var shell = window.PAShell;
    track('assistant_ask', { starter: starterId || 'typed' });
    Promise.all([shell && shell.loadAsk ? shell.loadAsk().catch(function () {}) : Promise.resolve(), loadCases()]).then(function () {
      var data = localData(), m;
      try { m = starterId ? AS.starter(starterId, data, state.turn || 0) : AS.ask(q, data); } catch (e) { m = AS.fallback(q); }
      if (starterId) state.turn = (state.turn || 0) + 1;
      if (m.fallback) track('assistant_fallback', { starter: starterId || 'typed' });
      busy = false; state.msgs.push(m); save(); paintLog(); paintChrome(); input.focus();
      persist(2, starterId === 'next' ? lowestArea(data) : '');
    });
  }
  function runStarter(id) {
    var st = AS && AS.STARTERS.filter(function (x) { return x.id === id; })[0];
    if (st && assistantOn()) askLocal(st.label, id, st.label);
  }

  /* ---------------------------------------------------------------- the sign in prompt (signed out) */
  var gateEl = panel.querySelector('.cp-gate');
  function hideGate() { if (gateEl && !gateEl.hidden) { gateEl.hidden = true; gateEl.innerHTML = ''; } }
  function gate(focus) {
    if (!gateEl || !H) return;
    input.value = ''; fit();
    var l = H.gateLinks(PAGE ? '/compass' : location.pathname, PAGE ? (wantPrompt ? 'prompt=' + wantPrompt : '') : location.search);
    if (gateEl.hidden) {
      gateEl.innerHTML = '<p class="cp-gate-t" role="status">' + C.esc(H.GATE.title) + '</p><p class="cp-gate-b">' + C.esc(H.GATE.body) + '</p>' +
        '<div class="cp-gate-go"><a class="cp-gate-in" href="' + C.esc(l.signIn) + '">' + C.esc(H.GATE.signIn) + '</a><a class="cp-gate-new" href="' + C.esc(l.create) + '">' + C.esc(H.GATE.create) + '</a></div>';
      gateEl.hidden = false;
      track('compass_gate');
      if (window.PAFunnel && window.PAFunnel.gateView) window.PAFunnel.gateView('compass');
    }
    if (focus !== false) gateEl.querySelector('.cp-gate-in').focus();
  }
  input.addEventListener('click', function () { if (signedOut()) gate(false); });
  input.addEventListener('keydown', function (e) { if (signedOut() && !e.isComposing && (e.key === 'Enter' || e.key.length === 1)) { e.preventDefault(); gate(e.key === 'Enter'); } }, true);

  /* ---------------------------------------------------------------- asking */
  function ask(q) {
    if (signedOut()) return gate();
    q = String(q || '').replace(/\s+/g, ' ').trim();
    if (!q || busy) return;
    if (q.length > 400) q = q.slice(0, 400);
    if (localOnly()) return askLocal(q);
    var hist = C.history(state.msgs);
    state.msgs.push({ r: 'u', t: q });
    busy = true; save(); paintLog();
    input.value = ''; fit();
    var page = pageInfo(), pin = page && page.pin ? String(page.pin).slice(0, 1200) : '';
    // a page's pinned facts always go whole, first; the rest of the page is picked for the question
    var sent = page ? { k: page.k, t: page.t, x: (pin ? pin + '\n' : '') + C.pickPage(page.x, q, C.PAGE_CHARS - (pin ? pin.length + 1 : 0)) } : null;
    var passages = [], shell = window.PAShell, acct = window.PAAccount, t0 = Date.now();
    track('compass_ask', { page: sent ? sent.k : 'none' });
    var done = function (m) { busy = false; state.msgs.push(m); save(); paintLog(); paintChrome(); input.focus(); persist(2, ''); };
    if (!navigator.onLine) return done({ r: 'a', err: 'offline' });
    // A page can bring its own way to ask (www asks through notes-bridge.html): fn(q, hist, page) -> Promise<{ r, passages }>.
    var own = typeof window.PACompassTransport === 'function' ? window.PACompassTransport : null;
    (own ? own(q, hist, sent).then(function (x) { passages = (x && x.passages) || []; return x && x.r; }) :
    (shell && shell.loadAsk ? shell.loadAsk() : Promise.resolve()).then(function () {
      passages = shell && shell.retrieve ? shell.retrieve(q + (sent && sent.t ? ' ' + sent.t : ''), 4) : [];
      return acct ? acct.idToken() : null;
    }).then(function (tok) {
      if (!tok) throw { code: 'signin' };
      var fit = C.fitRequest({ action: 'compass', idToken: tok, q: q }, sent, passages, hist);
      passages = fit.passages;
      return acct.backend(fit.params, 45000);   // an answer can take a while
    })).then(function (r) {
      if (r && r.error === 'daily_limit') { state.left = 0; if (typeof r.team === 'boolean') state.team = r.team; }
      if (!r || !r.ok) throw { code: r && r.error || 'down', detail: r ? r.detail : (Date.now() - t0 < 40000 ? 'the server sent back an error page after ' + Math.round((Date.now() - t0) / 1000) + ' s' : 'no reply from the server within 45 s') };
      if (typeof r.left === 'number') state.left = r.left;
      if (typeof r.team === 'boolean') state.team = r.team;
      done({ r: 'a', t: r.text, cited: r.cited || [], src: C.sources(sent, passages, location.pathname + location.search) });
    }).catch(function (e) { done({ r: 'a', err: (e && e.code) || 'down', why: e && e.detail ? String(e.detail).slice(0, 200) : '' }); });
  }

  /* ---------------------------------------------------------------- saved chats */
  function store() { return signedIn() ? acct().compass : null; }
  function lowestArea(data) {
    try { var A = window.ArtifactCore, p = A && data.scores ? A.pick(data.scores.pct, data.done) : null; return p && p.area ? p.area : ''; } catch (e) { return ''; }
  }
  // Save the last `count` messages (a question and its answer) to the open chat, making the chat first when needed.
  var saving = Promise.resolve();
  function persist(count, area) {
    var st = store();
    if (!st || state.unsaved) return;
    var fresh = state.msgs.slice(-count), packed = [];
    fresh.forEach(function (m) { if ((state.n || 0) >= H.MAX_MSGS) return; var p = H.packMsg(m, state.n || 0); if (p) { packed.push(p); state.n = (state.n || 0) + 1; } });
    if (!packed.length) { if ((state.n || 0) >= H.MAX_MSGS) { note = 'This chat is full, so new messages are not saved. Start a new chat to keep saving.'; paintLog(); } return; }
    var isNew = !state.cid;
    if (isNew) {
      var first = state.msgs.filter(function (m) { return m.r === 'u'; })[0];
      state.cid = H.newId(); state.title = H.autoTitle(first ? first.t : '');
      state.tags = H.tagsFor({ area: area, path: location.pathname, search: location.search, page: pageInfo() ? kind() : '' });
    }
    var id = state.cid, meta = { isNew: isNew, title: state.title, tags: state.tags, messageCount: state.n, msgId: H.msgId };
    save();
    saving = saving.then(function () { return st.add(id, packed, meta); }).then(function (chat) {
      chats = H.upsert(chats, chat); paintRail();
      if (isNew) track('compass_chat_saved');
    }, function () {
      if (state.cid === id) { state.unsaved = true; note = 'This chat could not be saved, so it stays in this tab only.'; save(); paintLog(); }
    });
  }
  function loadChats(force) {
    var st = store();
    if (!st) { chats = []; chatsLoaded = false; paintRail(); return Promise.resolve(); }
    if (chatsLoading && !force) return chatsLoading;
    if (chatsLoaded && !force) return Promise.resolve();
    chatsLoading = st.list(H.LIST_MAX).then(function (list) { chats = H.sortChats(list); chatsLoaded = true; }, function () { chatsLoaded = false; })
      .then(function () { chatsLoading = null; paintRail(); paintMenu(); });
    return chatsLoading;
  }
  // The open chat's messages from the account (the tab keeps only the last 30), once per page.
  function syncOpenChat() {
    var st = store();
    if (!st || synced || !state.cid || busy) return;
    synced = true;
    var id = state.cid;
    st.messages(id).then(function (list) {
      if (state.cid !== id || busy) return;
      var max = -1;
      state.msgs = list.map(function (d) { if (typeof d.n === 'number' && d.n > max) max = d.n; return H.unpackMsg(d); }).filter(Boolean);
      state.n = max + 1; save(); paintLog(); paintChrome();
    }, function () { /* keep the tab's copy */ });
  }
  function openChat(id) {
    var st = store(), c = chats.filter(function (x) { return x.id === id; })[0];
    if (!st || busy || !c) return;
    closeMenu(); railOpen = false;
    state.cid = id; state.title = c.title; state.tags = c.tags || []; state.msgs = []; state.n = c.messageCount || 0; state.turn = 0; state.unsaved = false;
    note = ''; opening = true; synced = true; save(); paintRail(); paintLog(); paintChrome();
    track('compass_chat_open');
    st.messages(id).then(function (list) {
      if (state.cid !== id) return;
      var max = -1;
      state.msgs = list.map(function (d) { if (typeof d.n === 'number' && d.n > max) max = d.n; return H.unpackMsg(d); }).filter(Boolean);
      state.n = max + 1;
    }, function () { if (state.cid === id) note = 'That chat could not be opened just now. Please try again.'; })
      .then(function () { if (state.cid !== id) return; opening = false; save(); paintLog(); paintChrome(); input.focus(); });
  }
  function renameChat(id, title) {
    var st = store(), t = H.cleanTitle(title), c = chats.filter(function (x) { return x.id === id; })[0];
    editing = null;
    if (!st || !t || !c || t === c.title) { paintRail(); return; }
    c.title = t; c.updatedAt = Date.now(); if (state.cid === id) { state.title = t; save(); }
    chats = H.sortChats(chats); paintRail();
    track('compass_chat_rename');
    st.rename(id, t).catch(function () { note = 'That chat could not be renamed just now.'; paintLog(); loadChats(true); });
  }
  function deleteChat(id) {
    var st = store();
    confirming = null;
    if (!st) return;
    chats = H.upsert(chats, { id: id }, true); paintRail(); paintMenu();
    var sid = window.SavedCore && window.SavedCore.itemId('compass', id);
    if (sid && window.PASaved && window.PASaved.isSaved(sid)) window.PASaved.toggle({ type: 'compass', ref: id, title: 'Compass chat', url: '/compass?c=' + id });
    if (state.cid === id) newChat(true);
    track('compass_chat_delete');
    st.remove(id).catch(function () { note = 'That chat could not be deleted just now.'; paintLog(); loadChats(true); });
  }
  function chatButton(c, inMenu) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = inMenu ? 'cp-mitem' : 'cp-chat-open';
    if (state.cid === c.id) b.setAttribute('aria-current', 'true');
    b.innerHTML = '<span class="cp-chat-t">' + C.esc(c.title) + '</span><small>' + C.esc(H.whenLabel(c.updatedAt)) + '</small>';
    b.addEventListener('click', function () { openChat(c.id); });
    return b;
  }
  function paintRail() {
    if (!H) { rail.hidden = true; return; }
    var list = panel.querySelector('.cp-chats'), noteEl = panel.querySelector('.cp-rail-note');
    list.textContent = '';
    if (!signedIn()) {
      noteEl.innerHTML = signedOut() ? '<a href="/lms-dashboard">Sign in</a> to save your chats and come back to them.' : '';
      noteEl.hidden = !noteEl.innerHTML; return;
    }
    noteEl.textContent = chatsLoaded || chats.length ? H.EMPTY : 'Loading your chats…';
    noteEl.hidden = !!chats.length;
    chats.forEach(function (c) {
      var li = document.createElement('li');
      li.className = 'cp-chat' + (state.cid === c.id ? ' on' : '');
      if (editing === c.id) {
        var f = document.createElement('form'); f.className = 'cp-rename';
        f.innerHTML = '<label class="cp-sr" for="cpRename">Rename chat</label><input id="cpRename" maxlength="' + H.TITLE_MAX + '">' +
          '<button type="submit">Save</button><button type="button" class="cp-cancel">Cancel</button>';
        var inp = f.querySelector('input'); inp.value = c.title;
        f.addEventListener('submit', function (e) { e.preventDefault(); renameChat(c.id, inp.value); focusChat(c.id, 'open'); });
        f.querySelector('.cp-cancel').addEventListener('click', function () { editing = null; paintRail(); focusChat(c.id, 'open'); });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); editing = null; paintRail(); focusChat(c.id, 'open'); } });
        li.appendChild(f); list.appendChild(li);
        setTimeout(function () { inp.focus(); inp.select(); }, 0);
        return;
      }
      if (confirming === c.id) {
        var q = document.createElement('div'); q.className = 'cp-confirm'; q.setAttribute('role', 'group'); q.setAttribute('aria-label', 'Delete ' + c.title);
        q.innerHTML = '<span>Delete this chat?</span><button type="button" class="cp-yes">Delete</button><button type="button" class="cp-cancel">Keep</button>';
        q.querySelector('.cp-yes').addEventListener('click', function () { deleteChat(c.id); var nb = panel.querySelector('.cp-railnew'); if (nb) nb.focus(); });
        q.querySelector('.cp-cancel').addEventListener('click', function () { confirming = null; paintRail(); focusChat(c.id, 'del'); });
        li.appendChild(q); list.appendChild(li);
        setTimeout(function () { q.querySelector('.cp-cancel').focus(); }, 0);
        return;
      }
      li.appendChild(chatButton(c, false));
      var ren = document.createElement('button'); ren.type = 'button'; ren.className = 'cp-btn cp-chat-ren';
      ren.setAttribute('aria-label', 'Rename ' + c.title); ren.title = 'Rename'; ren.innerHTML = PEN;
      ren.addEventListener('click', function () { editing = c.id; confirming = null; paintRail(); });
      var del = document.createElement('button'); del.type = 'button'; del.className = 'cp-btn cp-chat-del';
      del.setAttribute('aria-label', 'Delete ' + c.title); del.title = 'Delete'; del.innerHTML = BIN;
      del.addEventListener('click', function () { confirming = c.id; editing = null; paintRail(); });
      li.appendChild(ren); li.appendChild(del);
      // Save to the Saved Library (saved-ui.js), where it loads.
      if (window.PASaved && window.PASaved.on()) { var sv = window.PASaved.button({ type: 'compass', ref: c.id, title: c.title, url: '/compass?c=' + c.id }); sv.classList.add('cp-chat-save'); li.insertBefore(sv, ren); }
      li.setAttribute('data-id', c.id);
      list.appendChild(li);
    });
  }
  function focusChat(id, which) {
    setTimeout(function () {
      var li = panel.querySelector('.cp-chat[data-id="' + id + '"]');
      var b = li && li.querySelector(which === 'del' ? '.cp-chat-del' : '.cp-chat-open');
      if (b) b.focus();
    }, 0);
  }
  /* The panel's Recent chats menu: the latest few, then All chats (the full view). */
  function paintMenu() {
    if (menu.hidden) return;
    menu.textContent = '';
    var h = document.createElement('p'); h.className = 'cp-menu-h'; h.textContent = 'Recent chats'; menu.appendChild(h);
    var recent = chats.slice(0, H.RECENT_MAX);
    if (!recent.length) { var e = document.createElement('p'); e.className = 'cp-menu-e'; e.textContent = chatsLoaded ? H.EMPTY : 'Loading your chats…'; menu.appendChild(e); }
    recent.forEach(function (c) { menu.appendChild(chatButton(c, true)); });
    var all = document.createElement('button'); all.type = 'button'; all.className = 'cp-mitem cp-mall'; all.textContent = 'All chats';
    all.addEventListener('click', function () { closeMenu(); setFull(true); railOpen = true; paintChrome(); var b = panel.querySelector('.cp-chat-open') || panel.querySelector('.cp-railnew'); if (b) b.focus(); });
    menu.appendChild(all);
  }
  function openMenu() { menu.hidden = false; recentBtn.setAttribute('aria-expanded', 'true'); paintMenu(); loadChats(); var f = menu.querySelector('button'); if (f) f.focus(); }
  function closeMenu() { if (menu.hidden) return; menu.hidden = true; recentBtn.setAttribute('aria-expanded', 'false'); }
  recentBtn.addEventListener('click', function () { if (menu.hidden) openMenu(); else closeMenu(); });
  document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('.cp-recentwrap')) closeMenu(); });
  menu.addEventListener('keydown', function (e) {
    var items = [].slice.call(menu.querySelectorAll('button')), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]; if (n) n.focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); recentBtn.focus(); }
  });
  railBtn.addEventListener('click', function () { railOpen = !railOpen; paintChrome(); if (railOpen) { loadChats(); var b = panel.querySelector('.cp-railnew'); if (b) b.focus(); } });
  panel.querySelector('.cp-railnew').addEventListener('click', function () { railOpen = false; newChat(); });
  window.addEventListener('pa-auth', function (e) {
    if (!e.detail) {   // signed out: the saved chat goes from this tab too
      tailor = null;
      chats = []; chatsLoaded = false; synced = false;
      if (state.cid) { state.msgs = []; state.cid = null; state.title = null; state.n = 0; state.tags = []; state.turn = 0; }
      state.unsaved = false; save(); paintRail(); paintChrome(); if (state.open || PAGE) paintLog();
      return;
    }
    if (state.open || PAGE) { loadChats(true); syncOpenChat(); loadTailor(); }
    // tried Compass signed out, then signed in: keep that chat
    if (!state.cid && state.msgs.some(function (m) { return m.r === 'u'; })) persist(state.msgs.length, '');
    paintChrome(); paintRail();
  });

  function fit() { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; }
  input.addEventListener('input', fit);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });

  /* ---------------------------------------------------------------- the page beside the docked panel */
  /* Docked on a wide screen (compass.css), the body scrolls instead of the window, so the page's scroll bar is at
     the page's edge. Scroll positions carry over both ways, and window.scrollY, pageYOffset, scrollTo, scrollBy and
     the window's scroll event keep meaning the page, so reading bars, tooltips and tours still work. */
  var bodyScrolls = function () { return !PAGE && !!document.body && getComputedStyle(document.body).overflowY === 'auto' && document.documentElement.classList.contains('cp-open'); };
  var docked = false;
  function shim() {
    if (window.__paScrollShim) return;
    window.__paScrollShim = true;
    var W = window, B = function () { return document.body; };
    var desc = function (name) { var d; for (var o = W; o && !d; o = Object.getPrototypeOf(o)) d = Object.getOwnPropertyDescriptor(o, name); return d; };
    ['scrollY', 'pageYOffset'].forEach(function (name) {
      var d = desc(name), get = d && d.get ? d.get.bind(W) : function () { return 0; };
      try { Object.defineProperty(W, name, { configurable: true, get: function () { return docked ? B().scrollTop : get(); } }); } catch (e) { /* the browser said no */ }
    });
    ['scrollTo', 'scroll', 'scrollBy'].forEach(function (name) {
      var orig = W[name].bind(W);
      W[name] = function (a, b) {
        if (!docked) return orig.apply(null, arguments);
        var o = a && typeof a === 'object' ? a : { left: a, top: b };
        if (name === 'scrollBy') B().scrollBy(o); else B().scrollTo(o);
      };
    });
    document.body.addEventListener('scroll', function () { if (docked) W.dispatchEvent(new Event('scroll')); }, { passive: true });
  }
  function syncDock() {
    if (!bodyScrolls) return;   // still starting up
    var now = bodyScrolls();
    if (now === docked) return;
    if (now) { shim(); var y = window.pageYOffset; docked = true; document.body.scrollTop = y; }   // pageYOffset still read the window
    else { var t = document.body.scrollTop; docked = false; document.body.scrollTop = 0; window.scrollTo(0, t); }
  }
  if (!PAGE && window.matchMedia) { var mq = window.matchMedia('(min-width: 1100px)'); (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(syncDock); }

  /* ---------------------------------------------------------------- open, close, full screen */
  function setButtons() {
    document.querySelectorAll('[data-pa="compass"]').forEach(function (b) { b.setAttribute('aria-expanded', state.open ? 'true' : 'false'); });
  }
  function open(focus) {
    if (PAGE) { if (focus !== false) input.focus(); return; }
    if (!state.open) opener = document.activeElement;
    state.open = true; save();
    panel.hidden = false;
    var y0 = window.pageYOffset;
    document.documentElement.classList.add('cp-open');
    if (bodyScrolls() && !docked) { shim(); docked = true; document.body.scrollTop = y0; }
    paintChrome(); paintLog(); setButtons(); paintRail();
    if (signedIn()) { loadChats(); syncOpenChat(); }
    loadTailor();
    if (focus !== false) setTimeout(function () { input.focus(); }, 30);
    track('compass_open');
  }
  function close() {
    if (PAGE) return;
    closeMenu();
    state.open = false; save();
    panel.hidden = true;
    var t = docked ? document.body.scrollTop : null;
    document.documentElement.classList.remove('cp-open', 'cp-full-open');
    if (t !== null) { docked = false; document.body.scrollTop = 0; window.scrollTo(0, t); }
    setButtons();
    var b = opener && opener.focus && document.contains(opener) && opener !== document.body ? opener : document.getElementById('paCompassFab');
    if (b) b.focus();
  }
  panel.querySelector('.cp-x').addEventListener('click', close);
  function setFull(on) {
    if (PAGE) return;
    state.full = !!on; railOpen = false; closeMenu(); save(); paintChrome();
    if (state.full) loadChats();
    track('compass_full', { on: state.full ? 1 : 0 });
  }
  fullBtn.addEventListener('click', function () { setFull(!state.full); input.focus(); });
  // A new chat: the saved one stays in Your chats; signed out, the conversation is cleared.
  function newChat(quiet) {
    if (busy) return;
    state.msgs = []; state.turn = 0; state.cid = null; state.title = null; state.n = 0; state.tags = []; state.unsaved = false;
    note = ''; opening = false; editing = null; confirming = null; closeMenu();
    save(); paintLog(); paintChrome(); paintRail();
    if (quiet !== true) { input.focus(); track('compass_reset'); }
  }
  panel.querySelector('.cp-new').addEventListener('click', function () { newChat(); });
  panel.querySelector('.cp-reset').addEventListener('click', function () { newChat(); });
  panel.querySelector('.cp-local-in').addEventListener('change', function (e) { state.local = !!e.target.checked; save(); paintChrome(); track('assistant_local', { on: state.local ? 1 : 0 }); input.focus(); });
  window.addEventListener('pa-features', function () { if (!assistantOn()) state.local = false; paintChrome(); if (!state.msgs.length) paintLog(); });
  panel.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    if (editing || confirming) { editing = null; confirming = null; paintRail(); return; }
    if (railOpen) { railOpen = false; paintChrome(); railBtn.focus(); return; }
    if (PAGE) return;
    if (state.full) setFull(false); else close();
  });

  window.PACompass = { open: open, close: close, toggle: function () { if (state.open) close(); else open(); }, ask: function (q) { open(); ask(q); },
    starter: function (id) { open(); runStarter(id); }, newChat: function () { open(); newChat(); }, openChat: function (id) { open(); loadChats().then(function () { openChat(id); }); } };
  // /compass?prompt=<id> (Try in Compass on a template, pack or course): signed in, the prompt waits in the box to be
  // sent or changed; signed out, the sign in prompt shows and brings the person back here.
  function promptRun(id) {
    var D = window.DownloadsCore, it = D && D.find(id), run = it ? it.prompt.run : '';
    var N = window.NextMovesCore, nm = !run && N ? N.starter(id) : null;   // a Recommended Next Moves starter (nm_<area>)
    if (nm) run = nm.run;
    if (!run) { try { var st = JSON.parse(sessionStorage.getItem('pa_compass_prompt') || 'null'); if (st && st.id === id) run = String(st.run || ''); } catch (e) { run = ''; } }
    return run.slice(0, 400);
  }
  function applyPrompt() {
    if (!wantPrompt || !/^[a-z0-9_]{1,64}$/.test(wantPrompt) || (window.PAFeatures && window.PAFeatures.aiDownloads === false && !/^nm_/.test(wantPrompt))) return;
    if (signedIn()) {
      var run = promptRun(wantPrompt); wantPrompt = '';
      try { sessionStorage.removeItem('pa_compass_prompt'); } catch (e) { /* storage off */ }
      history.replaceState(null, '', location.pathname);
      if (!run) return;
      hideGate(); input.value = run; fit(); input.focus();
      track('compass_prompt_loaded');
    } else if (signedOut()) gate(false);
  }
  // /compass?c=<id> (a saved chat from the Saved Library or the search palette) opens that chat once signed in.
  var wantChat = PAGE && H ? (new URLSearchParams(location.search).get('c') || '') : '';
  function openWanted() {
    if (!wantChat || !signedIn() || !H.validId(wantChat)) return;
    var id = wantChat; wantChat = '';
    history.replaceState(null, '', location.pathname);
    loadChats(true).then(function () { if (chats.some(function (c) { return c.id === id; })) openChat(id); });
  }
  window.addEventListener('pa-auth', function (e) { if (e.detail) openWanted(); applyPrompt(); });
  if (PAGE) { paintChrome(); paintLog(); paintRail(); if (signedIn()) { loadChats(); syncOpenChat(); openWanted(); } applyPrompt(); }
  else if (state.open) open(false);   // it was open on the last page
  // the page says what Compass can see once its own script has run: label and suggestions follow
  var repaint = function () { if (state.open || PAGE) { paintChrome(); if (!state.msgs.length) paintLog(); } };
  if (document.readyState !== 'complete') addEventListener('load', function () { repaint(); setTimeout(repaint, 1500); });
  else setTimeout(repaint, 0);
})();
