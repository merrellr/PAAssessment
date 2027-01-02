/* ================================================================
   Product Advisory Learning: the site header, light/dark toggle,
   "Make it yours" panel and the search menu (⌘K / Ctrl+K or /),
   matching www.productadvisory.co. No dependencies.

   Add to a page with one line straight after <body>:
     <script src="pa-shell.js"></script>
   (pa-prefs.js and pa-theme.css go in the <head>.) The header is drawn
   on the spot, so it never jumps in after the page. account-menu.js
   puts the Profile button in the header's #paNavAccount slot.
   ================================================================ */
(function () {
  "use strict";
  var WWW = "https://www.productadvisory.co/";
  var BOOK_CALL = "https://www.productadvisory.co/book";
  var NEW_TAB = '<span class="sr-only"> (opens in a new tab)</span>';

  // The assessment is reached from the dashboard (first launch, or Retake) and the Toolkits Roadmap
  // from www.productadvisory.co or the Profile menu, so the header stays this short.
  var LINKS = [
    ["/lms-dashboard", "Home"],
    ["/my-learning", "My Learning"],
    ["/my-tools", "My Toolkits"],
    ["/topics", "Topics"]
  ];

  // This page's clean address (/lms-dashboard, / for the assessment), whether it was opened as /lms-dashboard or /lms-dashboard.html.
  function page() { var p = location.pathname.split("/").pop().replace(/\.html$/, ""); return !p || p === "index" ? "/" : "/" + p; }
  // The search and Ask indexes name pages by file ("lesson.html?course=..."); links use the clean address.
  function clean(u) { return String(u).replace(/^index\.html/, "/").replace(/^([a-z-]+)\.html/, "/$1"); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tiny(path) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + "</svg>"; }
  var ICON = {
    search: tiny('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    sliders: tiny('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
    moon: tiny('<path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z"/>'),
    menu: tiny('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    close: tiny('<path d="M6 6l12 12M18 6 6 18"/>'),
    news: tiny('<path d="M12 3.5 13.6 8.4 18.5 10 13.6 11.6 12 16.5 10.4 11.6 5.5 10 10.4 8.4Z"/><path d="M18.5 15.5v4M16.5 17.5h4M5.5 3.5v3M4 5h3"/>'),
    help: tiny('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><path d="M12 17h.01"/>'),
    compass: '<svg class="pa-cicon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3.7 13.2 10.8 20.3 12 13.2 13.2 12 20.3 10.8 13.2 3.7 12 10.8 10.8Z" fill="currentColor" stroke="none"/><path d="M18.15 5.85 12 12 13.94 13.94Z" fill="#2563EB" stroke="none"/><path d="M18.15 5.85 12 12 10.06 10.06Z" fill="#5B9BFF" stroke="none"/><path d="M5.85 18.15 12 12 13.94 13.94Z" fill="#64748B" stroke="none"/><path d="M5.85 18.15 12 12 10.06 10.06Z" fill="#94A3B8" stroke="none"/><circle cx="12" cy="12" r="1.05" fill="#0F172A" stroke="none"/></svg>',   // CompassIcon: the same as CompassCore.ICON (compass-core.js)
    guide: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.5 3.75 6.75v13L9 17.5l6 2.25 5.25-2.25v-13L15 6.75Z" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4.5v13M15 6.75v13" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  var WORDMARK = '<span class="pa-wm" aria-hidden="true"><span class="pa-wm-box">Product</span><span>&Lambda;dvisory</span></span>';

  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);   // Command K or Ctrl K in the hints
  /* ---------------------------------------------------------------- header */
  function header() {
    var here = page();
    var links = LINKS.map(function (l) {
      var ext = /^https?:/.test(l[0]);
      return '<a href="' + l[0] + '" data-signed-in' + (ext ? ' target="_blank" rel="noopener"' : "") + (l[0] === here ? ' aria-current="page"' : "") + ">" +
        esc(l[1]) + (ext ? '<span aria-hidden="true"> ↗</span>' + NEW_TAB : "") + "</a>";
    }).join("");
    return '<header class="pa-nav" id="paNav"><div class="pa-nav-in">' +
      '<a class="pa-brand" href="/lms-dashboard"><span class="sr-only">Product Advisory Learning, my dashboard</span><span class="pa-brand-art" aria-hidden="true">' + WORDMARK + '<span class="pa-app">Learning</span></span></a>' +
      '<nav class="pa-links" aria-label="Main">' + links + '<button type="button" class="pa-m-only pa-help-m" data-pa="help" data-help-label="Help">Help<span class="pa-news-count" data-pa-newscount hidden></span></button><button type="button" class="pa-m-only" data-pa="prefs">Make it yours</button></nav>' +
      '<div class="pa-tools">' +
      // Help holds What's new (its count shows as a small dot here) and Search (Ctrl K or Command K works anywhere)
      '<button type="button" class="pa-icon pa-help-btn" data-pa="help" data-help-anchor data-help-label="Help: what’s new, search, answers and feedback" aria-label="Help: what’s new, search, answers and feedback" title="Help">' + ICON.help + '<span class="pa-help-lbl">Help</span><span class="pa-help-dot" data-pa-newsdot hidden></span></button>' +
      '<button type="button" class="pa-icon pa-prefs-btn" data-pa="prefs" aria-label="Make it yours: change how this site looks" title="Make it yours">' + ICON.sliders + "</button>" +
      '<button type="button" class="pa-icon" data-pa="theme" aria-label="Toggle light or dark" title="Light / dark">' + ICON.moon + "</button>" +
      '<span id="paNavAccount"></span>' +
      '<button type="button" class="pa-icon pa-menu-btn" data-pa="menu" data-help-anchor aria-label="Menu" aria-expanded="false">' + ICON.menu + '<span class="pa-help-dot" data-pa-newsdot hidden></span></button>' +
      "</div></div></header>";
  }

  /* Home, My Learning and My Toolkits are for signed in learners: hidden from visitors who aren't (the sign in page,
     the public assessment). Known at once from the device's last sign in (pa_signed_in, account-menu.js), then kept
     in step with the real sign in when it's restored. */
  function signedIn(on) { document.documentElement.classList.toggle("pa-signed-out", !on); }
  try { signedIn(localStorage.getItem("pa_signed_in") === "1"); } catch (e) { signedIn(false); }
  window.addEventListener("pa-auth", function (e) { signedIn(!!e.detail); });

  /* Funnel events (funnel-telemetry.js, window.PAFunnel): a stand in keeps calls made before the file arrives, then
     the real module sends them. Nothing is sent without analytics consent (analytics.js). */
  if (!window.PAFunnel) {
    window.__paFunnelQ = [];
    window.PAFunnel = {};
    ["assetDownload", "assetCopy", "gateView", "signedIn", "bookmark", "bookClick"].forEach(function (m) {
      window.PAFunnel[m] = function () { if (window.__paFunnelQ) window.__paFunnelQ.push([m, [].slice.call(arguments)]); };
    });
    var ft = document.createElement("script"); ft.src = "funnel-telemetry.js?v=20261230"; ft.async = true; document.head.appendChild(ft);
  }

  // Drawn where this script sits (straight after <body>), before the rest of the page.
  var me = document.currentScript;
  if (me && document.body && !document.getElementById("paNav")) {
    document.documentElement.classList.add("pa-shell");
    me.insertAdjacentHTML("afterend", header());
  }

  /* The pages pad <body>; pull the header out to the edges and the top. */
  function fitHeader() {
    var nav = document.getElementById("paNav");
    if (!nav || nav.parentNode !== document.body) return;
    var cs = getComputedStyle(document.body);
    nav.style.marginLeft = "-" + cs.paddingLeft;
    nav.style.marginRight = "-" + cs.paddingRight;
    nav.style.marginTop = "-" + cs.paddingTop;
    nav.style.marginBottom = cs.paddingTop;
    nav.style.width = "calc(100% + " + cs.paddingLeft + " + " + cs.paddingRight + ")";
    nav.style.alignSelf = "stretch";
  }

  /* ---------------------------------------------------------------- toast */
  var toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 1800);
  }

  function toggleTheme() {
    var L = window.PALook;
    if (!L) return;
    var next = L.isDark() ? "light" : "dark";
    L.set("mode", next);
    syncPanel();
  }

  /* ---------------------------------------------------------------- Make it yours */
  var STYLES = [
    ["classic", "Classic", "Market <em>Driven</em>", "Product Advisory navy and cyan."],
    ["editorial", "Editorial", "Market <em>Driven</em>", "Warm paper, serif headlines."],
    ["boardroom", "Boardroom", "Market <em>Driven</em>", "Navy and gold, squared off."],
    ["lab", "Lab", "market_<em>driven</em>", "Monospace on a grid."]
  ];
  var ACCENTS = [["cyan", "#35c2e8"], ["green", "#0b7a64"], ["blue", "#2457d6"], ["plum", "#8a3ab9"], ["coral", "#e0612b"], ["gold", "#c9971c"]];
  var panel;
  function seg(key, label, opts) {
    return '<div class="pa-pref"><h3 id="pa-' + key + '-l">' + label + '</h3><div class="pa-seg" role="radiogroup" aria-labelledby="pa-' + key + '-l" data-key="' + key + '">' +
      opts.map(function (o) { return '<button type="button" role="radio" data-v="' + o[0] + '">' + o[1] + "</button>"; }).join("") + "</div></div>";
  }
  function buildPanel() {
    panel = document.createElement("div");
    panel.className = "pa-panel-back";
    panel.innerHTML = '<div class="pa-panel" role="dialog" aria-modal="true" aria-labelledby="paPanelTitle">' +
      '<div class="pa-panel-head"><div><h2 id="paPanelTitle">Make it yours</h2></div><button type="button" class="pa-icon" data-pa="close" aria-label="Close">' + ICON.close + "</button></div>" +
      "<p>Changes apply as you click. They follow you to www.productadvisory.co too, on this browser.</p>" +
      '<div class="pa-pref"><h3 id="pa-style-l">Style</h3><div class="style-picks" role="radiogroup" aria-labelledby="pa-style-l" data-key="style">' +
      STYLES.map(function (s) { return '<button type="button" role="radio" data-v="' + s[0] + '" class="style-card"><span class="mini mini-' + s[0] + '" aria-hidden="true"><i class="mh">' + s[2] + '</i><i class="ml"></i><i class="ml s"></i><i class="mb"></i></span><b>' + s[1] + "</b><span>" + s[3] + "</span></button>"; }).join("") +
      "</div></div>" +
      '<div class="pa-pref"><h3 id="pa-accent-l">Accent</h3><div class="swatches" role="radiogroup" aria-labelledby="pa-accent-l" data-key="accent"><button type="button" role="radio" data-v="" class="sw sw-default" title="Style default">Auto</button>' +
      ACCENTS.map(function (a) { return '<button type="button" role="radio" data-v="' + a[0] + '" class="sw" style="--c:' + a[1] + '" title="' + a[0] + '" aria-label="' + a[0] + '"></button>'; }).join("") + "</div></div>" +
      seg("mode", "Colour mode", [["", "System"], ["light", "Light"], ["dark", "Dark"]]) +
      seg("text", "Text size", [["s", "Small"], ["m", "Default"], ["l", "Large"], ["xl", "Larger"]]) +
      seg("density", "Density", [["comfortable", "Comfortable"], ["compact", "Compact"]]) +
      seg("motion", "Motion", [["full", "On"], ["reduced", "Off"]]) +
      '<div class="pa-panel-foot"><button type="button" class="pa-btn ghost" data-pa="reset">Reset everything</button><a class="pa-btn ghost" href="' + WWW + 'preferences" target="_blank" rel="noopener">More on productadvisory.co<span aria-hidden="true"> ↗</span>' + NEW_TAB + "</a></div>" +
      "</div>";
    document.body.appendChild(panel);
    panel.addEventListener("click", function (e) {
      if (e.target === panel) return closePanel();
      var b = e.target.closest ? e.target.closest("button") : null;
      if (!b) return;
      var act = b.getAttribute("data-pa");
      if (act === "close") return closePanel();
      if (act === "reset") { window.PALook.reset(); syncPanel(); toast("Back to the defaults"); return; }
      var grp = b.closest("[data-key]");
      if (grp && b.hasAttribute("data-v")) { window.PALook.set(grp.getAttribute("data-key"), b.getAttribute("data-v")); syncPanel(); }
    });
    panel.addEventListener("keydown", function (e) {
      if (e.key === "Escape") return closePanel();
      if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].indexOf(e.key) < 0) return;
      var grp = e.target.closest && e.target.closest("[role=radiogroup]");
      if (!grp) return;
      var radios = Array.prototype.slice.call(grp.querySelectorAll("[role=radio]"));
      var i = radios.indexOf(e.target);
      if (i < 0) return;
      e.preventDefault();
      var next = radios[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : radios.length - 1)) % radios.length];
      next.focus(); next.click();
    });
  }
  function syncPanel() {
    if (!panel || !window.PALook) return;
    var p = window.PALook.read();
    Array.prototype.forEach.call(panel.querySelectorAll("[data-key]"), function (grp) {
      var cur = p[grp.getAttribute("data-key")] || "";
      Array.prototype.forEach.call(grp.querySelectorAll("[role=radio]"), function (b) {
        var on = b.getAttribute("data-v") === cur;
        b.setAttribute("aria-checked", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
      });
    });
  }
  var lastFocus;
  function openPanel() {
    if (!panel) buildPanel();
    syncPanel();
    lastFocus = document.activeElement;
    panel.classList.add("open");
    lockScroll();   // as Help does: only the drawer's scroll bar shows
    var first = panel.querySelector("[aria-checked=true]") || panel.querySelector("button");
    if (first) first.focus();
  }
  function closePanel() {
    if (!panel) return;
    panel.classList.remove("open");
    unlockScroll();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------------------------------------------------------------- Help (every page) */
  // Short answers about using the site, searchable as you type: [group, question, answer (HTML), extra search words]. A question they don't cover can go to the lessons
  // (Ask AI), to the feedback form, or to a person.
  var HELP = [
    ["Getting started", "What is Product Advisory Learning?", "A skill check and a set of short courses for product management and working with AI. The assessment shows where you are in seven skill areas, and your dashboard turns that into a course plan matched to your level.", "about what platform"],
    ["Getting started", "Where do I start?", "Take the assessment first (it opens from your dashboard), then follow <b>Recommended for you</b> on your dashboard. Your progress saves as you go, so you can stop and come back any time.", "begin first step new"],
    ["The assessment", "How does the assessment work?", "Fourteen quick questions about how you work today. When you finish you see your level in each of the seven skill areas, from Limited to Advanced Experience, and your dashboard builds a course plan from it.", "skill check test quiz questions results level"],
    ["The assessment", "Can I take it again?", "Yes. Use <b>Retake</b> on your dashboard, next to your results. Your new results replace the old ones, and your course plan updates to match.", "retake redo again repeat assessment results"],
    ["Compass", "What makes this different from other training?", 'It starts with a skill check, then Compass suggests one next step at a time and shows why, notices which kind of question you miss, adapts practice as you go and can build a study plan around your goals. <a href="/why">How Compass works</a> explains it.', "different why compass coach how it works training lms adaptive"],
    ["Compass", "What is the competency check?", 'Ten minutes, one short situation for each of the 28 competencies (and a few more where there is least to go on). Your answers feed My shape, so it rests on more than the skill check. You can stop and pick up later. <a href="/check">Take the competency check</a>.', "competency check shape 28 competencies ten minutes evidence"],
    ["Toolkits", "What is DISC Work Styles?", 'A short check (about 8 minutes) of how you like to work, based on Marston’s DISC model: Dominance, Influence, Steadiness and Conscientiousness, placed on two lines, pace and focus. You get your style and a report on working at your best and with others. It describes preferences, not ability, and your result is private to you. <a href="/work-styles">Find your work style</a>.', "disc work styles personality dominance influence steadiness conscientiousness pace focus team style"],
    ["Toolkits", "What is the Team Knowledge Workspace?", 'A toolkit your whole company shares: goals, releases, features, ideas and customer accounts, linked to each other. Anyone in the company can add and edit; whoever added an item, or an admin, can delete it. Import from a CSV (Jira, Productboard, a spreadsheet). Four views: the Value view (ideas ranked by the accounts asking for them, beside their votes), the Release map, the Goal timeline, and the Product map, where picking any item lights up everything it connects to. Updates & notes keeps the team’s updates and notes (with where they came from) next to the items they’re about, and Ask, a paid add on, answers questions from the workspace with its sources. Without a company account you see a fictional sample. <a href="/workspace">Open the workspace</a>.', "team knowledge workspace goals releases features ideas accounts roadmap import csv jira productboard shared company value view release map goal timeline revenue votes product map graph trace notes updates feed ask sources paid"],
    ["The assessment", "What do the four levels mean?", 'Limited, Moderate, Lots of and Advanced Experience describe how you work in each area today, not how long you have done the job. The <a href="/framework">training framework</a> describes each level in every area.', "level tier limited moderate advanced experience framework"],
    ["Courses and progress", "Does my progress save?", "Yes, automatically, whenever you are signed in. Open a course from your dashboard and you pick up where you left off.", "progress save resume continue course lesson lost"],
    ["Courses and progress", "Can I set a weekly goal?", 'Yes. On <a href="/profile#goals">My Profile</a>, choose how many lessons a week and up to three focus areas. Your dashboard shows how this week is going, and your check in email reports on it.', "goal target weekly focus areas plan habit"],
    ["Courses and progress", "Where are my notes?", 'Highlights, notes and tags you make in lessons, on your toolkit work and in Product+ articles are on <a href="/my-notes">My notes</a> (also in the Profile menu, and on your Home page). The answers you write in lessons are under <b>Your notes</b> on your dashboard. All of them are private to you, and are never shared with a company.', "notes reflections answers private"],
    ["Courses and progress", "Can I ask a question about a lesson?", "Yes. Type your question in the box above and choose <b>Ask Compass</b>, or press Ctrl K (⌘K on a Mac) on any page. The answer comes only from the course lessons, with links to them.", "ask ai question lesson course help"],
    ["Courses and progress", "What is Compass?", 'Compass is the assistant in the header. Open it on any page and ask about what you’re looking at: the lesson, your progress, the toolkit work you have open, or your notes. It answers only from that page and the course, shows its sources, and sees nothing until you ask. Expand it to full screen with the arrows button. Each person can ask 25 questions a day.', "compass assistant ai ask question chat help explain quiz"],
    ["Your account", "How do I change my password or email?", 'Change your password from the <b>Profile</b> menu on your dashboard. Change your email on <a href="/profile">My Profile</a>; we send a link to the new address to confirm it.', "password email change account login"],
    ["Your account", "Can I sign in with my personal email too?", 'Yes. On <a href="/profile#signin">My Profile</a>, under <b>Ways to sign in</b>, add your personal Google account (or, if you sign in with Google, another email). Every way opens the same account, so your learning stays with you if you change jobs.', "personal email gmail second email link account sign in google change job keep progress"],
    ["Your account", "How do I add a profile photo?", 'On <a href="/profile">My Profile</a>, choose <b>Upload photo</b>, then drag and zoom it to fit the circle. It shows on your Profile button, and only you see it.', "photo picture image avatar upload profile"],
    ["Your account", "How do I change or stop the emails?", 'On <a href="/profile#goals">My Profile</a>, under <b>Goals and check in emails</b>, choose Daily, Weekly, Monthly or Off. Every email also has <b>Change how often</b> and <b>Unsubscribe</b> links at the bottom.', "email emails unsubscribe stop notifications check in reminders frequency report weekly"],
    ["Your account", "I forgot my password", 'On the <a href="/lms-dashboard">dashboard</a> sign in, choose <b>Forgot password?</b> and we email you a link to set a new one. If you signed up with Google, use <b>Continue with Google</b> instead.', "password reset forgot login sign in"],
    ["Your account", "How do I delete my account?", 'On <a href="/profile">My Profile</a>, at the bottom. It removes your sign in, your progress and your assessment results.', "delete remove account data privacy"],
    ["Teams and companies", "What does my company see?", "If you joined through a company invitation, your assessment results, answers and course progress are shared with that company's admins while you are a member. Your notes and phone number are never shared, and the account stays yours if you leave.", "company employer admin share privacy see data team"],
    ["Teams and companies", "My invitation link doesn't work", "Check that you copied the whole link from the email. If it still doesn't work, ask the person who invited you to send it again; links can expire or be replaced.", "invite invitation link join expired company"],
    ["Teams and companies", "Can my whole team take the assessment?", 'Yes. <a href="/request-info?who=org">Tell us about your team</a> and we will set up a company account with its own dashboard.', "team company organization pricing group"],
    ["Toolkits", "How do I request or vote for a toolkit?", 'On the <a href="/tool-requests">Toolkits Roadmap</a>: vote for up to three tools, or use <b>Request a tool</b> to suggest your own. Voting and requests need a free account with a verified email.', "tool toolkit request vote roadmap suggest"],
    ["Toolkits", "Where are the free toolkits?", 'In <a href="/my-tools">My Toolkits</a>: the Feature Prioritization Scorecard, AI Use Case Prioritization, Build, Buy, or Partner and the Organizational Impact Score, saved to your account as you work. Fillable PDFs and Google Sheets are on <a href="https://www.productadvisory.co/toolkits" target="_blank" rel="noopener">productadvisory.co/toolkits<span aria-hidden="true"> ↗</span>' + NEW_TAB + "</a>.", "toolkit tools download template pdf sheet free saved my toolkit scorecard"],
    ["This site", "Can I change how the site looks?", "Yes. <b>Make it yours</b> (the sliders button at the top) sets light or dark, text size, style and accent colour. Your choice follows you to www.productadvisory.co on this browser.", "dark mode light theme text size font accent"]
  ];
  var help, helpQ, helpFocus;
  function buildHelp() {
    help = document.createElement("div");
    help.className = "pa-panel-back pa-help-back";
    var grp = "", list = "";
    HELP.forEach(function (h, i) {
      if (h[0] !== grp) { grp = h[0]; list += '<h3 class="pa-help-grp">' + esc(grp) + "</h3>"; }
      list += '<details class="pa-help-item" data-i="' + i + '"><summary>' + esc(h[1]) + "</summary><p>" + h[2] + "</p></details>";
    });
    help.innerHTML = '<div class="pa-panel pa-help" role="dialog" aria-modal="true" aria-labelledby="paHelpTitle">' +
      '<div class="pa-panel-head"><div><h2 id="paHelpTitle">Help</h2></div><button type="button" class="pa-icon" data-pa="close" aria-label="Close">' + ICON.close + "</button></div>" +
      "<p>See what\u2019s new, search everything, ask Compass, find answers below, or tell us what\u2019s missing.</p>" +
      '<div class="pa-help-rows">' +
      '<a class="pa-help-row" href="/whats-new" data-pa-news><span class="pa-help-row-ico" aria-hidden="true">' + ICON.news + '</span><span class="pa-help-row-t"><b>What\u2019s new</b>' +
      '<small>New and improved across Learning</small></span><span class="pa-news-count" data-pa-newscount hidden></span></a>' +
      '<button type="button" class="pa-help-row" data-pa="search" aria-keyshortcuts="' + (MAC ? "Meta+K" : "Control+K") + '"><span class="pa-help-row-ico" aria-hidden="true">' + ICON.search + '</span><span class="pa-help-row-t"><b>Search</b>' +
      '<small>Lessons, toolkits, topics and your saved items</small></span><span class="pa-help-keys" aria-hidden="true"><kbd>' + (MAC ? "⌘" : "Ctrl") + "</kbd><kbd>K</kbd></span>" +
      '<span class="sr-only">, shortcut ' + (MAC ? "Command K" : "Control K") + "</span></button>" +
      '<button type="button" class="pa-help-row" data-pa="compass"><span class="pa-help-row-ico" aria-hidden="true">' + ICON.compass + '</span><span class="pa-help-row-t"><b>Ask Compass</b>' +
      '<small>Your AI coach, with answers from the lessons</small></span></button></div>' +
      // this page's quick tour (tour.js): once taken, its button leaves the page and lives here
      '<button type="button" class="pa-help-tour" data-pa="tour" hidden><span class="pa-help-tour-ico" aria-hidden="true">' + ICON.guide + '</span>' +
      '<span><b><em class="pa-help-new" hidden>New</em>Take the tour of this page</b><small>A guided walk through, about a minute</small></span></button>' +
      '<input type="search" class="pa-help-q" placeholder="What do you need help with?" aria-label="Search help" autocomplete="off">' +
      '<div class="pa-help-ask" hidden></div>' +
      '<div class="pa-help-list">' + list + '</div><p class="pa-help-none" hidden>No answer here yet. Ask Compass, or send us a note below.</p>' +
      '<div class="pa-panel-foot pa-help-foot"><a class="pa-btn" href="/feedback">Send feedback</a>' +
      '<button type="button" class="pa-btn ghost" data-pa="tour" data-tour-fallback>Replay the home tour</button>' +
      '<a class="pa-btn ghost" href="mailto:info@productadvisory.co?subject=' + encodeURIComponent("Help with Product Advisory Learning") + '">Email us</a>' +
      '<a class="pa-btn ghost" href="' + BOOK_CALL + '" target="_blank" rel="noopener">Book a call<span aria-hidden="true"> ↗</span>' + NEW_TAB + "</a></div></div>";
    document.body.appendChild(help);
    helpQ = help.querySelector(".pa-help-q");
    help.addEventListener("click", function (e) {
      if (e.target === help) return closeHelp();
      var b = e.target.closest ? e.target.closest("[data-pa]") : null;
      if (b && b.getAttribute("data-pa") === "close") return closeHelp();
      // the dashboard's guided tour: here if this is the dashboard, else it opens there and starts
      if (b && b.getAttribute("data-pa") === "tour") {
        closeHelp();
        if (window.PATour && window.PATour.start()) return;   // this page's tour
        if (window.replayDashboardTour) window.replayDashboardTour(); else location.href = "/lms-dashboard?tour=1";
        return;
      }
      if (b && b.getAttribute("data-pa") === "ask") { var q = helpQ.value.trim(); closeHelp(); askOrAnswer(q); }
      if (b && b.getAttribute("data-pa") === "search") { closeHelp(); openPalette(); }
      if (b && b.getAttribute("data-pa") === "compass") {
        closeHelp();
        loadCompass().then(function () { if (window.PACompass) window.PACompass.open(); }).catch(function () { openPalette(); });
      }
    });
    help.addEventListener("keydown", function (e) { if (e.key === "Escape") closeHelp(); });
    helpQ.addEventListener("input", filterHelp);
  }
  function filterHelp() {
    var q = helpQ.value.trim(), qs = terms(q), shown = 0;
    // Answers that match every word you typed; if none do, those that match any of them.
    var score = HELP.map(function (h) { var hay = terms(h[1] + " " + h[2].replace(/<[^>]+>/g, " ") + " " + (h[3] || "")).join(" ");
      return qs.filter(function (w) { return hay.indexOf(w) > -1; }).length; });
    var strict = qs.length > 0 && score.some(function (n) { return n === qs.length; });
    var hits = score.map(function (n) { return strict ? n === qs.length : n > 0; });
    Array.prototype.forEach.call(help.querySelectorAll(".pa-help-item"), function (d) {
      d.hidden = !!qs.length && !hits[d.getAttribute("data-i")];
      d.open = !!qs.length && !d.hidden && strict;
      if (!d.hidden) shown++;
    });
    Array.prototype.forEach.call(help.querySelectorAll(".pa-help-grp"), function (g) {
      var n = g.nextElementSibling, any = false;
      while (n && n.classList.contains("pa-help-item")) { if (!n.hidden) any = true; n = n.nextElementSibling; }
      g.hidden = !any;
    });
    help.querySelector(".pa-help-none").hidden = !qs.length || shown > 0;
    var ask = help.querySelector(".pa-help-ask");
    ask.hidden = !isQuestion(q);
    ask.innerHTML = ask.hidden ? "" : '<button type="button" class="pa-help-askbtn" data-pa="ask"><span class="pa-cmark" aria-hidden="true">' + ICON.compass + '</span> Ask Compass: “' + esc(q) + "”</button>";
  }
  /* While Help is open the page behind it stops scrolling, so only the drawer's scroll bar shows. The page keeps its
     place and gets it back on close. With Compass docked (compass-ui.js) the body is what scrolls, so that is what
     is held still; otherwise the body is pinned at the current offset. The scroll bar's width is kept as padding so
     nothing jumps sideways. */
  var scrollLock = null;
  function lockScroll() {
    if (scrollLock) return;
    var html = document.documentElement, body = document.body, cs = getComputedStyle(body);
    var docked = html.classList.contains("cp-open") && /auto|scroll/.test(cs.overflowY);
    var bar = docked ? body.offsetWidth - body.clientWidth : window.innerWidth - html.clientWidth;
    scrollLock = { docked: docked, y: docked ? body.scrollTop : (window.scrollY || window.pageYOffset || 0),
      style: body.getAttribute("style"), pad: parseFloat(cs.paddingRight) || 0 };
    if (docked) body.style.overflowY = "hidden";
    else { body.style.position = "fixed"; body.style.top = -scrollLock.y + "px"; body.style.left = "0"; body.style.right = "0"; body.style.width = "100%"; }
    if (bar > 0) body.style.paddingRight = (scrollLock.pad + bar) + "px";
    html.classList.add("pa-scroll-locked");
  }
  function unlockScroll() {
    if (!scrollLock) return;
    var l = scrollLock, html = document.documentElement, body = document.body;
    scrollLock = null;
    if (l.style === null) body.removeAttribute("style"); else body.setAttribute("style", l.style);
    html.classList.remove("pa-scroll-locked");
    if (l.docked) body.scrollTop = l.y;
    else { var sb = html.style.scrollBehavior; html.style.scrollBehavior = "auto"; window.scrollTo(0, l.y); html.style.scrollBehavior = sb; }
  }
  function openHelp() {
    if (!help) buildHelp();
    if (pal && pal.classList.contains("open")) closePalette();
    helpFocus = document.activeElement;
    help.classList.add("open");
    lockScroll();
    var own = !!(window.PATour && window.PATour.available());   // a page with its own tour shows it first; others offer the home tour
    help.querySelector(".pa-help-tour").hidden = !own;
    // the page's tour has changed since they took it: say so
    var fresh = own && window.PATour.status && window.PATour.status() === "new";
    help.querySelector(".pa-help-new").hidden = !fresh;
    help.querySelector(".pa-help-tour small").textContent = fresh ? "Updated with what\u2019s new on this page" : "A guided walk through, about a minute";
    help.querySelector("[data-tour-fallback]").hidden = own;
    helpQ.value = ""; filterHelp(); paintNews();
    var first = help.querySelector(".pa-help-row:not([hidden])");
    (first || helpQ).focus();
  }
  function closeHelp() {
    if (!help) return;
    help.classList.remove("open");
    unlockScroll();
    if (helpFocus && helpFocus.focus) helpFocus.focus();
  }

  /* ---------------------------------------------------------------- search (⌘K) */
  var ACTIONS = [
    { g: "Go to", t: "Home", i: "⌂", u: "/lms-dashboard" },
    { g: "Go to", t: "My Learning", i: "▤", u: "/my-learning" },
    { g: "Go to", t: "Progress snapshot and board summary", i: "▦", u: "/snapshot" },
    { g: "Go to", t: "My Toolkits", i: "◇", u: "/my-tools" },
    { g: "Go to", t: "Team Knowledge Workspace", i: "◇", u: "/workspace" },
    { g: "Go to", t: "DISC Work Styles", i: "◇", u: "/work-styles" },
    { g: "Go to", t: "Practice with Compass", i: "◎", u: "/practice" },
    { g: "Go to", t: "Competency check (10 min)", i: "◇", u: "/check" },
    { g: "Go to", t: "Talk to Compass Coach", i: "✦", u: "/coach" },
    { g: "Go to", t: "Your Compass chats", i: "✦", u: "/compass" },
    { g: "Go to", t: "Saved", i: "★", u: "/saved" },
    { g: "Go to", t: "Topics: browse by area and role", i: "▦", u: "/topics" },
    { g: "Go to", t: "Builder Path: product, design and engineering with AI", i: "◆", u: "/builder" },
    { g: "Go to", t: "Complete Course to Product Management: PM 110 to PM 440", i: "◆", u: "/course" },
    { g: "Go to", t: "Templates and AI Plugin Packs", i: "✦", u: "/templates" },
    { g: "Go to", t: "The training framework", i: "◆", u: "/framework" },
    { g: "Go to", t: "How Compass works: why this is different", i: "✦", u: "/why" },
    { g: "Go to", t: "My Profile", i: "☺", u: "/profile" },
    { g: "Go to", t: "My Badges", i: "★", u: "/profile#badges" },
    { g: "Go to", t: "Team assessments for your company", i: "✉", u: "/request-info?who=org" },
    { g: "Product Advisory", t: "Services", i: "↗", u: WWW + "services", ext: true },
    { g: "Product Advisory", t: "Free toolkits", i: "↗", u: WWW + "toolkits", ext: true },
    { g: "Product Advisory", t: "About", i: "↗", u: WWW + "about", ext: true },
    { g: "Product Advisory", t: "Contact", i: "↗", u: WWW + "contact", ext: true },
    { g: "Product Advisory", t: "Book a free 30 minute call", i: "☎", u: BOOK_CALL, ext: true },
    { g: "Make it yours", t: "Toggle light / dark", i: "◐", run: toggleTheme },
    { g: "Make it yours", t: "Open Make it yours", i: "⚙", run: openPanel },
    { g: "Help", t: "Help: answers, guidance and feedback", i: "?", run: function () { openHelp(); } }
  ];
  var KIND = { course: "Courses", lesson: "Lessons", framework: "Skill areas" };
  var pal, palInput, palList, palItems = [], palSel = 0, palFocus, indexLoading = false;
  /* The palette also finds toolkits and topics (topics-core.js) and, signed in, the learner's own Saved items
     (saved-core.js, PAAccount.saved) and Compass chats (PAAccount.compass), loaded once when it first opens. */
  var mine = { saved: [], chats: [], uid: null, busy: false };
  function addScript(src, global) {
    return new Promise(function (resolve) {
      if (window[global]) return resolve();
      var s = document.createElement("script"); s.src = src + "?v=20261230"; s.onload = resolve; s.onerror = resolve; document.head.appendChild(s);
    });
  }
  function loadMine() {
    var acct = window.PAAccount, uid = acct && acct.user ? acct.user.uid : null;
    Promise.all([addScript("topics-core.js", "TopicsCore"), addScript("saved-core.js", "SavedCore"), addScript("downloads-core.js", "DownloadsCore"), addScript("tool-core.js", "ToolCore")]).then(function () {
      if (pal && pal.classList.contains("open")) renderPalette();
      if (!uid) { mine = { saved: [], chats: [], uid: null, busy: false }; return; }
      if (mine.uid === uid || mine.busy) return;
      mine.busy = true;
      var f = features();
      Promise.all([
        f.savedLibrary !== false && acct.saved && window.SavedCore ? acct.saved.list().then(window.SavedCore.sortItems, function () { return []; }) : [],
        acct.compass ? acct.compass.list(20).catch(function () { return []; }) : []
      ]).then(function (r) {
        mine = { saved: r[0] || [], chats: r[1] || [], uid: uid, busy: false };
        if (pal && pal.classList.contains("open")) renderPalette();
      });
    });
  }
  window.addEventListener("pa-saved", function (e) { if (mine.uid && window.SavedCore) mine.saved = window.SavedCore.sortItems(e.detail || []); });
  window.addEventListener("pa-auth", function () { mine = { saved: [], chats: [], uid: null, busy: false }; });
  function mineRows(q) {
    var S = window.SavedCore, T = window.TopicsCore, ws = words(q).filter(function (w) { return w.length > 1; }), rows = [];
    var match = function (t) { t = String(t || "").toLowerCase(); return ws.every(function (w) { return t.indexOf(w) > -1; }); };
    if (S && mine.saved.length) {
      (ws.length ? S.search(mine.saved, q) : mine.saved.slice(0, 3)).slice(0, 6).forEach(function (it) { rows.push({ g: "Your saved items", t: it.title, sub: S.ONE[it.type], i: "★", u: it.url }); });
    }
    (ws.length ? mine.chats.filter(function (c) { return match(c.title); }) : mine.chats.slice(0, 3)).slice(0, 5).forEach(function (c) {
      rows.push({ g: "Your Compass chats", t: c.title, i: "✦", u: "/compass?c=" + encodeURIComponent(c.id) });
    });
    if (T && ws.length) T.paletteRows().filter(function (r) { return match(r.t + " " + r.sub); }).slice(0, 8).forEach(function (r) {
      rows.push({ g: r.g, t: r.t, sub: r.sub, i: r.g === "Toolkits" ? "◇" : "▦", u: r.u });
    });
    // templates, playbooks, AI Plugin Packs and every course's AI prompt (downloads-core.js), unless the company switched them off
    var DL = window.DownloadsCore;
    if (DL && ws.length && features().aiDownloads !== false) DL.paletteRows().concat(DL.courseRows()).filter(function (r) { return match(r.t + " " + r.sub); }).slice(0, 8).forEach(function (r) {
      rows.push({ g: r.g, t: r.t, sub: r.sub, i: "✦", u: r.u });
    });
    // tools on the Tool Roadmap that people can vote for (tool-core.js); those with a Learning template are covered above
    var TR = window.ToolCore;
    if (TR && TR.paletteRows && ws.length) TR.paletteRows().filter(function (r) { return match(r.t + " " + r.sub); }).slice(0, 5).forEach(function (r) {
      rows.push({ g: r.g, t: r.t, sub: r.sub, i: "▲", u: r.u });
    });
    return rows;
  }

  function loadIndex(then) {
    if (window.PA_SEARCH) return then && then();
    if (indexLoading) return;
    indexLoading = true;
    var s = document.createElement("script");
    s.src = "search-index.js";
    s.onload = function () { indexLoading = false; if (then) then(); };
    s.onerror = function () { indexLoading = false; };
    document.head.appendChild(s);
  }
  function words(s) { return String(s || "").toLowerCase().replace(/[’']/g, "").match(/[a-z0-9+]+/g) || []; }
  function searchIndex(q) {
    var data = window.PA_SEARCH || [];
    var qs = words(q).filter(function (w) { return w.length > 1 || /\d/.test(w); });
    if (!qs.length) return [];
    var out = [];
    data.forEach(function (it) {
      var t = it.t.toLowerCase(), s = (it.s || "").toLowerCase(), x = (it.x || "").toLowerCase(), score = 0, all = true;
      qs.forEach(function (w) {
        var hit = 0;
        if (t.indexOf(w) > -1) hit += 6;
        if (s.indexOf(w) > -1) hit += 3;
        if (x.indexOf(w) > -1) hit += 1;
        if (!hit) all = false;
        score += hit;
      });
      if (score && all) out.push({ it: it, score: score + (it.k === "course" ? 1 : 0) });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, 24).map(function (r) { return r.it; });
  }
  /* ---------------------------------------------------------------- Ask AI (answers from the lessons) */
  // ask-index.js holds every lesson's text in short passages; it is loaded only when someone asks.
  var askLoading = null, askStats = null;
  var STOP = ("a an and are as at be but by can do does for from get how i if in into is it its me my of on or our should so " +
    "that the their them then there these they this to us was we what when where which who why will with you your about").split(" ");
  function loadAsk() {
    if (window.PA_ASK) return Promise.resolve();
    if (askLoading) return askLoading;
    askLoading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "ask-index.js";
      s.onload = function () { resolve(); };
      s.onerror = function () { askLoading = null; reject(new Error("index")); };
      document.head.appendChild(s);
    });
    return askLoading;
  }
  // Rough word roots, so "feature", "features" and "prioritizing", "prioritize" match each other.
  function stem(w) { for (var k = 0; k < 2 && w.length > 4; k++) w = w.replace(/(ings?|ed|es|e|s)$/, ""); return w; }
  function terms(s) { return words(s).filter(function (w) { return STOP.indexOf(w) < 0 && (w.length > 2 || /\d/.test(w)); }).map(stem); }
  // Best passages for a question: words weighted by how rare they are, a bonus for the lesson title, at most two per lesson.
  function retrieve(q, max) {
    var data = window.PA_ASK || [];
    if (!askStats) {
      var df = {};
      askStats = { df: df, docs: data.map(function (p) {
        var tf = {}, tt = {};
        terms(p.x).forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
        terms(p.t).forEach(function (w) { tt[w] = 1; });
        Object.keys(tf).forEach(function (w) { df[w] = (df[w] || 0) + 1; });
        return { tf: tf, tt: tt };
      }) };
    }
    var qs = terms(q).filter(function (w, i, a) { return a.indexOf(w) === i; });
    var n = data.length || 1, scored = [];
    data.forEach(function (p, i) {
      var d = askStats.docs[i], score = 0;
      qs.forEach(function (w) {
        var idf = Math.log(1 + n / (1 + (askStats.df[w] || 0)));
        if (d.tf[w]) score += idf * (1 + Math.log(d.tf[w]));
        if (d.tt[w]) score += idf * 1.5;
      });
      if (score > 0) scored.push({ p: p, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    var out = [], per = {};
    for (var k = 0; k < scored.length && out.length < max; k++) {
      var u = scored[k].p.u;
      if ((per[u] || 0) >= 2) continue;
      per[u] = (per[u] || 0) + 1;
      out.push(scored[k].p);
    }
    return out;
  }
  function isQuestion(q) { return /\?\s*$/.test(q) || words(q).length >= 3; }
  function answerHtml(text, used) {
    var lines = esc(text).split(/\n+/), html = "", list = false;
    lines.forEach(function (ln) {
      ln = ln.trim();
      if (!ln) return;
      ln = ln.replace(/\[(\d)\]/g, function (m, d) {
        var p = used[+d - 1];
        return p ? '<a class="pa-cite" href="' + esc(clean(p.u)) + '" title="' + esc(p.t) + '">' + d + "</a>" : "";
      });
      if (/^[-•]\s+/.test(ln)) { if (!list) { html += "<ul>"; list = true; } html += "<li>" + ln.replace(/^[-•]\s+/, "") + "</li>"; }
      else { if (list) { html += "</ul>"; list = false; } html += "<p>" + ln + "</p>"; }
    });
    return html + (list ? "</ul>" : "");
  }
  // One row per lesson, with every passage number that came from it; lessons the answer did not cite are dimmed.
  function sourcesHtml(used, cited) {
    var order = [], nums = {}, rows = "";
    used.forEach(function (p, i) { if (!nums[p.u]) { nums[p.u] = []; order.push(p); } nums[p.u].push(i + 1); });
    order.forEach(function (p) {
      var on = !cited || nums[p.u].some(function (n) { return cited.indexOf(n) > -1; });
      rows += '<li' + (on ? "" : ' class="pa-dim"') + '><a href="' + esc(clean(p.u)) + '"><b>' + nums[p.u].join(" ") + "</b> " + esc(p.t) + "</a></li>";
    });
    return '<div class="pa-src"><h4>From the lessons</h4><ol>' + rows + "</ol></div>";
  }
  // A question no lesson matched goes on the "Unanswered questions" tab (signed in learners only), so the
  // missing lessons show up. Fire and forget: the visitor sees nothing different.
  function reportMiss(q) {
    var acct = window.PAAccount;
    if (!acct) return;
    acct.idToken().then(function (tok) { if (tok) acct.backend({ action: "askMiss", idToken: tok, q: q }); }).catch(function () {});
  }
  var askSeq = 0;
  function askOrAnswer(q) {
    askCompass(q).catch(function () { openPalette(); palInput.value = q; showAnswer(q); });
  }
  function showAnswer(q) {
    var seq = ++askSeq;
    palItems = [];
    var box = function (html) { if (seq === askSeq) palList.innerHTML = '<li class="pa-answer" role="presentation"><div aria-live="polite">' + html + "</div></li>"; };
    var head = '<p class="pa-q">' + esc(q) + "</p>";
    box(head + '<p class="pa-wait">Reading the lessons…</p>');
    var used = [];
    loadAsk().then(function () {
      used = retrieve(q, 4);
      if (!used.length) throw { code: "nothing" };
      var acct = window.PAAccount;
      return acct ? acct.idToken() : null;
    }).then(function (tok) {
      if (!tok) throw { code: "signin" };
      var ctx = used.map(function (p) { return { u: p.u, t: p.t, x: p.x.slice(0, 700) }; });
      return window.PAAccount.backend({ action: "askLessons", idToken: tok, q: q, ctx: JSON.stringify(ctx) });
    }).then(function (r) {
      if (!r || !r.ok) throw { code: r && r.error || "down" };
      box(head + '<div class="pa-ans">' + answerHtml(r.text, used) + "</div>" + sourcesHtml(used, r.cited && r.cited.length ? r.cited : null) +
        '<p class="pa-note">Compass wrote this only from your course lessons. Open a lesson for the full picture.</p>');
    }).catch(function (e) {
      var code = e && e.code, msg;
      if (code === "nothing") reportMiss(q);
      if (code === "nothing") msg = "The lessons don't cover that yet. Try other words, or <a href=\"" + WWW + "?ask=" + encodeURIComponent(q) + "\" target=\"_blank\" rel=\"noopener\">ask on productadvisory.co<span aria-hidden=\"true\"> ↗</span>" + NEW_TAB + "</a>.";
      else if (code === "signin" || code === "not_verified") msg = 'Answers from the lessons are for signed in learners. <a href="/lms-dashboard">Sign in on your dashboard</a>, then ask again.';
      else if (code === "daily_limit") msg = "You've asked a lot today. Ask again tomorrow; the lessons below are the closest matches.";
      else msg = "Couldn't get an answer just now. The lessons below are the closest matches.";
      box(head + '<p class="pa-wait">' + msg + "</p>" + (used.length && code !== "nothing" ? sourcesHtml(used, null) : ""));
    });
  }

  function buildPalette() {
    pal = document.createElement("div");
    pal.className = "palette-backdrop";
    pal.innerHTML = '<div class="palette" role="dialog" aria-modal="true" aria-label="Search">' +
      '<input type="text" placeholder="Search lessons, toolkits, topics and your saved items, or ask Compass…" aria-label="Search or ask Compass" autocomplete="off">' +
      '<ul role="listbox"></ul>' +
      '<div class="foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div></div>';
    document.body.appendChild(pal);
    palInput = pal.querySelector("input"); palList = pal.querySelector("ul");
    pal.addEventListener("click", function (e) { if (e.target === pal) closePalette(); });
    palInput.addEventListener("input", renderPalette);
    palInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); markSel(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); palSel = Math.max(0, palSel - 1); markSel(); }
      else if (e.key === "Enter") { e.preventDefault(); if (palItems[palSel]) go(palItems[palSel]); }
      else if (e.key === "Escape") { closePalette(); }
      else if (e.key === "Tab") { e.preventDefault(); }
    });
  }
  function go(it) {
    if (it.ask) { closePalette(); return askOrAnswer(it.ask); }
    closePalette();
    if (it.run) return it.run();
    if (it.ext) window.open(it.u, "_blank", "noopener");
    else location.href = it.u;
  }
  function renderPalette() {
    var q = palInput.value.trim();
    var ql = q.toLowerCase();
    var acts = ACTIONS.filter(function (a) { return !ql || (a.t + " " + a.g).toLowerCase().indexOf(ql) > -1; });
    var hits = q ? searchIndex(q).map(function (it) { return { g: KIND[it.k], t: it.t, sub: it.s, i: it.k === "lesson" ? "›" : it.k === "course" ? "▤" : "◆", u: clean(it.u) }; }) : [];
    var own = mineRows(q);
    palItems = (q && isQuestion(q) ? [{ g: "Ask Compass", t: "Ask Compass: “" + q + "”", i: "✦", ico: ICON.compass, ask: q }] : []).concat(q ? hits.concat(own) : own, acts);
    // keep each group together (the list draws a heading where the group changes)
    var order = [];
    palItems.forEach(function (a) { if (order.indexOf(a.g) < 0) order.push(a.g); });
    palItems = order.reduce(function (out, g) { return out.concat(palItems.filter(function (a) { return a.g === g; })); }, []);
    if (q && !hits.length && !own.length && window.PA_SEARCH && !isQuestion(q)) {
      palItems.push({ g: "Ask Product Advisory", t: "Ask on productadvisory.co: “" + q + "”", i: "?", u: WWW + "?ask=" + encodeURIComponent(q), ext: true });
    }
    palSel = 0;
    var html = "", grp = "";
    palItems.forEach(function (a, n) {
      if (a.g !== grp) { grp = a.g; html += '<li class="grp" role="presentation">' + esc(grp) + "</li>"; }
      html += '<li><button type="button" role="option" data-n="' + n + '"><span class="pi' + (a.ico ? ' pi-compass' : '') + '">' + (a.ico || esc(a.i)) + '</span><span class="pa-txt">' + esc(a.t) +
        (a.sub ? '<span class="pa-sub">' + esc(a.sub) + "</span>" : "") + "</span>" + (a.ext ? "<small>opens in a new tab</small>" : "") + "</button></li>";
    });
    if (!palItems.length) html = '<li class="pa-empty">' + (window.PA_SEARCH ? "No matches." : "Loading courses…") + "</li>";
    palList.innerHTML = html;
    Array.prototype.forEach.call(palList.querySelectorAll("button"), function (b) {
      b.addEventListener("click", function () { go(palItems[+b.getAttribute("data-n")]); });
      b.addEventListener("mousemove", function () { palSel = +b.getAttribute("data-n"); markSel(); });
    });
    markSel();
  }
  function markSel() {
    Array.prototype.forEach.call(palList.querySelectorAll("button"), function (b) {
      var on = +b.getAttribute("data-n") === palSel;
      b.setAttribute("aria-selected", on ? "true" : "false");
      if (on) b.scrollIntoView({ block: "nearest" });
    });
  }
  function openPalette() {
    if (!pal) buildPalette();
    palFocus = document.activeElement;
    pal.classList.add("open");
    palInput.value = "";
    renderPalette();
    palInput.focus();
    loadIndex(function () { if (pal.classList.contains("open")) renderPalette(); });
    loadMine();
  }
  function closePalette() {
    if (!pal) return;
    pal.classList.remove("open");
    if (palFocus && palFocus.focus) palFocus.focus();
  }

  /* ---------------------------------------------------------------- wiring */
  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); if (pal && pal.classList.contains("open")) closePalette(); else openPalette(); }
    else if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "") && !(document.activeElement && document.activeElement.isContentEditable) && !(pal && pal.classList.contains("open"))) { e.preventDefault(); openPalette(); }
  });
  /* Every page links to the Privacy Policy and Terms of Use. Pages with their own footer keep it; the rest get this one. */
  function legalFooter() {
    if (document.querySelector("[data-pa-legal], #footerYear, footer a[href*='privacy-policy']")) return;
    var f = document.createElement("footer");
    f.setAttribute("data-pa-legal", "");
    f.style.cssText = "max-width:1040px;width:100%;margin:28px auto 0;padding:18px 16px 24px;border-top:1px solid var(--line,#E3E9F0);text-align:center;font-size:0.75rem;color:var(--ink-soft,#4B5768);";
    var link = "color:inherit;text-decoration:underline;";
    f.innerHTML = "\u00a9 " + new Date().getFullYear() + " Product Advisory, LLC. &nbsp;\u00b7&nbsp; " +
      '<a href="https://www.productadvisory.co/agreement" target="_blank" rel="noopener" style="' + link + '">Terms of Use</a> &nbsp;\u00b7&nbsp; ' +
      '<a href="#" data-cookie-settings style="' + link + '">Cookie settings</a>';
    document.body.appendChild(f);
  }
  function init() {
    legalFooter();
    fitHeader();
    window.addEventListener("resize", fitHeader);
    var nav = document.getElementById("paNav");
    if (!nav) return;
    nav.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-pa]") : null;
      if (!b) return;
      var a = b.getAttribute("data-pa");
      if (a === "search") openPalette();
      else if (a === "prefs") openPanel();
      else if (a === "theme") toggleTheme();
      else if (a === "help") openHelp();
      else if (a === "compass") openCompass();
      else if (a === "menu") { var open = nav.classList.toggle("open"); b.setAttribute("aria-expanded", open ? "true" : "false"); var first = open && Array.prototype.find.call(nav.querySelectorAll(".pa-links a, .pa-links button"), function (x) { return x.offsetParent !== null; }); if (first) first.focus(); }   // the links come before the button: start at the first one shown
    });
    // keyboard: Escape closes the open menu and returns to the Menu button; tabbing out of it closes it too
    var menuBtn = nav.querySelector('[data-pa="menu"]');
    var closeMenu = function (back) { if (!nav.classList.contains("open")) return; nav.classList.remove("open"); if (menuBtn) { menuBtn.setAttribute("aria-expanded", "false"); if (back) menuBtn.focus(); } };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) closeMenu(true); });
    nav.addEventListener("focusout", function (e) { if (e.relatedTarget && !nav.contains(e.relatedTarget)) closeMenu(false); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  /* ---------------------------------------------------------------- talking to the Apps Script
     Every page asks the Apps Script (script.google.com) with a <script> tag and a callback ("JSONP"). A browser signed
     in to several Google accounts sends their cookies with that request, and Google can answer with an error page
     instead of running the script. So the request is first made with fetch and no cookies at all (the script's
     answers allow it); only if that fails does the page fall back to the <script> tag as before.
     PAJsonp(script): script is the prepared <script> element (src with ?callback=name, and window[name] set). */
  window.PAJsonp = function (script) {
    var src = script.src || "", m = /[?&]callback=([A-Za-z_$][\w$]*)/.exec(src);
    var fallback = function () { if (!script.parentNode) document.body.appendChild(script); };
    if (!m || !/^https:\/\/script\.google\.com\//.test(src) || !window.fetch) return fallback();
    fetch(src, { credentials: "omit", redirect: "follow", cache: "no-store" }).then(function (r) { return r.text(); }).then(function (t) {
      var x = /^\s*([A-Za-z_$][\w$]*)\(([\s\S]*)\);?\s*$/.exec(t);
      if (!x || x[1] !== m[1]) return fallback();
      var data; try { data = JSON.parse(x[2]); } catch (e) { return fallback(); }
      if (typeof window[m[1]] === "function") window[m[1]](data);
    }).catch(fallback);
  };

  /* ---------------------------------------------------------------- What's new (whats-new.html)
     The header's What's new link shows a small count only when there are updates this device hasn't seen
     (WhatsNewCore, whats-new-data.js; both loaded after the page). A company can switch What's new off
     (orgFeatures.whatsNew === false, read by account-menu.js, which sends "pa-features"). */
  var NEWS_V = "?v=20261227";
  function features() { return window.PAFeatures || {}; }
  function newsOn() { return features().whatsNew !== false; }
  function paintNews() {
    var on = newsOn(), n = 0, W = window.WhatsNewCore;
    if (on && W && window.PA_WHATS_NEW) {
      var st; try { st = W.readState(localStorage.getItem(W.KEY)); } catch (e) { st = { seen: [] }; }
      n = location.pathname.replace(/\.html$/, "") === "/whats-new" ? 0 : W.unseen(W.list(window.PA_WHATS_NEW), st).length;
    }
    document.querySelectorAll("[data-pa-news]").forEach(function (a) {
      a.hidden = !on;
      // named by its own text; the count (shown as a badge, hidden from screen readers) is said here
      var sr = a.querySelector(".pa-news-sr");
      if (!sr) { sr = document.createElement("span"); sr.className = "sr-only pa-news-sr"; a.appendChild(sr); }
      sr.textContent = n ? ", " + W.badgeLabel(n) : "";
    });
    document.querySelectorAll("[data-pa-newscount]").forEach(function (c) { c.textContent = W && n ? W.badge(n) : ""; c.hidden = !n; c.setAttribute("aria-hidden", "true"); });
    document.querySelectorAll("[data-pa-newsdot]").forEach(function (c) { c.hidden = !n; });
    // the Help buttons say how many updates are new
    document.querySelectorAll("[data-help-label]").forEach(function (b) { b.setAttribute("aria-label", b.getAttribute("data-help-label") + (n ? ", " + W.badgeLabel(n) : "")); });
  }
  function loadNews() {
    if (window.WhatsNewCore && window.PA_WHATS_NEW) return paintNews();
    var left = 2, done = function () { if (--left === 0) paintNews(); };
    ["whats-new-core.js", "whats-new-data.js"].forEach(function (src) {
      if (src === "whats-new-core.js" && window.WhatsNewCore) return done();
      if (src === "whats-new-data.js" && window.PA_WHATS_NEW) return done();
      var s = document.createElement("script"); s.src = src + NEWS_V; s.async = true; s.onload = done; s.onerror = function () { /* offline: no count */ };
      document.head.appendChild(s);
    });
  }
  window.addEventListener("pa-features", paintNews);
  window.addEventListener("pa-news-seen", paintNews);
  window.addEventListener("storage", function (e) { if (e.key === "pa_whats_new_v1") paintNews(); });
  if (document.readyState === "complete") setTimeout(loadNews, 0); else window.addEventListener("load", function () { setTimeout(loadNews, 0); });

  /* ---------------------------------------------------------------- Compass, the assistant (compass-ui.js)
     Loaded the first time it's opened, and again on the next page if it was left open there. */
  var compassLoading = null, COMPASS_V = "?v=20261230b";   // change this when compass-*.js change, so browsers fetch the new copy at once
  function loadCompass() {
    if (window.PACompass) return Promise.resolve();
    if (compassLoading) return compassLoading;
    compassLoading = new Promise(function (resolve, reject) {
      if (!document.querySelector('link[href^="compass.css"]')) {
        var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "compass.css" + COMPASS_V; document.head.appendChild(css);
      }
      var add = function (src, next) { var s = document.createElement("script"); s.src = src + COMPASS_V; s.onload = next; s.onerror = function () { compassLoading = null; reject(new Error(src)); }; document.head.appendChild(s); };
      // in order; a file the page already loaded (same global) is skipped
      var chain = [["compass-core.js", "CompassCore"], ["artifact-core.js", "ArtifactCore"], ["assistant-core.js", "AssistantCore"], ["compass-history-core.js", "CompassHistory"], ["compass-limit-pop.js", "CompassLimitPop"],
        ["tailor-core.js", "CompassTailor"], ["saved-core.js", "SavedCore"], ["saved-ui.js", "PASaved"], ["compass-ui.js", "PACompass"]];
      var step = function (i) { if (i >= chain.length) return resolve(); if (window[chain[i][1]]) return step(i + 1); add(chain[i][0], function () { step(i + 1); }); };
      step(0);
    });
    return compassLoading;
  }
  // The Compass button: bottom right, on every page with this header (Notes, where a page has it, sits above it).
  function compassButton() {
    if (document.getElementById("paCompassFab") || !document.getElementById("paNav")) return;
    if (/\/(coach|compass)(\.html)?$/.test(location.pathname)) return;   // the Coach page and Compass's own page are Compass already, and the button would sit on the send button
    var b = document.createElement("button");
    b.type = "button"; b.id = "paCompassFab"; b.className = "pa-compass-fab"; b.setAttribute("data-pa", "compass");
    b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "paCompass");
    // icon only, with "Ask Compass" as its name and tooltip
    b.setAttribute("aria-label", "Ask Compass"); b.setAttribute("data-tip", "Ask Compass");
    b.innerHTML = ICON.compass;
    b.addEventListener("click", openCompass);
    document.body.appendChild(b);
    // for everyone: signed out, Compass answers from the local guides and keeps the chat in this tab (compass-ui.js)
    b.hidden = false; document.documentElement.classList.add("has-compass");
    window.addEventListener("pa-auth", function (e) { if (!e.detail && window.PACompass && document.documentElement.classList.contains("cp-open")) window.PACompass.close(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", compassButton); else compassButton();

  /* ---------------------------------------------------------------- bottom bar (phones) */
  // The six places learners go most, as a bar along the bottom of the screen. Phones only (pa-theme.css hides it from
  // 768px up, so tablet and desktop are unchanged) and only for signed in learners, like the header's own links.
  // Same look as the bar on www.productadvisory.co (its src/parts.py bottom_nav and pa-bottom-nav.css).
  var BNAV = [
    ["/lms-dashboard", "Home", '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>'],
    ["/my-learning", "Learning", '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z"/><path d="M12 6.5v13"/>'],
    ["/my-tools", "Toolkits", '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],
    ["/coach", "Compass", '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>'],
    ["/my-notes", "Notes", '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>'],
    ["/profile", "Profile", '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4.1-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/>']
  ];
  // Pages that belong to one of the six, so it stays lit there.
  var BNAV_OF = { "/lesson": "/my-learning", "/practice": "/coach", "/check": "/coach", "/compass": "/coach", "/tool-requests": "/my-tools",
    "/work-styles": "/my-tools", "/workspace": "/my-tools", "/email-settings": "/profile" };
  function bnavHere() { var p = page(); if (p === "/lms-dashboard" && /(^|[?&])view=learning/.test(location.search)) return "/my-learning"; return BNAV_OF[p] || p; }
  function bottomNav() {
    if (document.getElementById("paBnav") || !document.getElementById("paNav")) return;
    var here = bnavHere(), nav = document.createElement("nav");
    nav.id = "paBnav"; nav.className = "pa-bnav"; nav.setAttribute("aria-label", "Main pages");
    nav.innerHTML = BNAV.map(function (b) {
      return '<a class="pa-bnav-item" href="' + b[0] + '"' + (b[0] === here ? ' aria-current="page"' : "") + ">" +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + b[2] + "</svg>" +
        '<span class="pa-bnav-lbl">' + esc(b[1]) + "</span></a>";
    }).join("");
    document.body.appendChild(nav);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bottomNav); else bottomNav();
  function openCompass() { loadCompass().then(function () { if (window.PACompass) window.PACompass.toggle(); }).catch(function () { /* offline: the button does nothing */ }); }
  // Ask Compass a question from elsewhere on the page (the "Ask Compass…" box on Home)
  function askCompass(q) { return loadCompass().then(function () { if (window.PACompass) window.PACompass.ask(q); }); }
  try { var cs = JSON.parse(sessionStorage.getItem("pa_compass_v1") || "null"); if (cs && cs.open && !/\/compass(\.html)?$/.test(location.pathname)) loadCompass().catch(function () {}); } catch (e) { /* storage off */ }

  window.PAShell = { paintNews: paintNews, openHelp: openHelp, openSearch: openPalette, openPrefs: openPanel, toggleTheme: toggleTheme, search: searchIndex, loadIndex: loadIndex, retrieve: retrieve, loadAsk: loadAsk, ask: showAnswer, openCompass: openCompass, askCompass: askCompass };
  window.PAIcons = { compass: ICON.compass, guide: ICON.guide };
})();
