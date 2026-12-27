/* funnel-telemetry.js: the funnel events in one typed place (window.PAFunnel). Every event goes through
   PAAnalytics.event, which sends nothing until the visitor has said yes to analytics (analytics.js). The events carry
   ids and fixed choices only: never text a person typed, never a name or an email.

     asset_download  { item, fmt }            a .md or .csv file downloaded (Templates, AI Companion, starter kits)
     asset_copy      { item, fmt }            the same, copied
     gate_view       { surface }              the sign in prompt shown (surface: compass or tool_requests)
     gate_signin     { surface }              a sign in completed after that prompt, within the hour
     saved_bookmark  { type }                 something saved to the Saved Library
     book_call_click { after_save, saves }    a Book a call link clicked; after_save is 1 when this visit saved first

   Loaded by pa-shell.js on every page. Also a CommonJS module for the tests (tests/funnel-telemetry.test.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) { root.PAFunnel = api.attach(root); }   // replaces pa-shell.js's stand in
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var ID = /^[a-z0-9_]{1,40}$/;
  var FMT = ['md', 'csv'];
  var SURFACE = ['compass', 'tool_requests'];
  var TYPE = ['guide', 'toolkit', 'framework', 'template', 'compass'];
  var GATE_KEY = 'pa_funnel_gate', SAVES_KEY = 'pa_funnel_saves', GATE_TTL = 60 * 60 * 1000;
  var BOOK = /^https:\/\/(www\.)?productadvisory\.co\/book(\/|\?|#|$)|^\/book(\/|\?|#|$)/;

  // Only known fields, each checked: anything else is dropped, so free text can never ride along.
  function clean(name, p) {
    p = p || {};
    switch (name) {
      case 'asset_download': case 'asset_copy':
        return ID.test(p.item) && FMT.indexOf(p.fmt) > -1 ? { item: p.item, fmt: p.fmt } : null;
      case 'gate_view': case 'gate_signin':
        return SURFACE.indexOf(p.surface) > -1 ? { surface: p.surface } : null;
      case 'saved_bookmark':
        return TYPE.indexOf(p.type) > -1 ? { type: p.type } : null;
      case 'book_call_click':
        var n = Math.max(0, Math.min(99, Math.floor(Number(p.saves) || 0)));
        return { after_save: n > 0 ? 1 : 0, saves: n };
    }
    return null;
  }

  // env: { analytics: PAAnalytics, store: sessionStorage, now: Date.now }
  function make(env) {
    var sent = [];
    function get(k) { try { return env.store ? env.store.getItem(k) : null; } catch (e) { return null; } }
    function set(k, v) { try { if (env.store) { if (v === null) env.store.removeItem(k); else env.store.setItem(k, v); } } catch (e) { /* storage off */ } }
    function now() { return env.now ? env.now() : Date.now(); }
    function fire(name, p) {
      var c = clean(name, p);
      if (!c) return false;
      sent.push({ name: name, params: c });
      try { var a = env.analytics && env.analytics(); if (a && a.event) a.event(name, c); } catch (e) { /* analytics off */ }
      return true;
    }
    function saves() { return Math.max(0, Number(get(SAVES_KEY)) || 0); }
    var api = {
      clean: clean, sent: sent,
      assetDownload: function (item, fmt) { return fire('asset_download', { item: item, fmt: fmt }); },
      assetCopy: function (item, fmt) { return fire('asset_copy', { item: item, fmt: fmt }); },
      // The sign in prompt was shown: remembered for the visit, so a sign in soon after counts as completed.
      gateView: function (surface) {
        if (!fire('gate_view', { surface: surface })) return false;
        set(GATE_KEY, JSON.stringify({ s: surface, t: now() }));
        return true;
      },
      // Called when the person is signed in (the pa-auth event): counts once, and only after a recent prompt.
      signedIn: function () {
        var raw = get(GATE_KEY); if (!raw) return false;
        set(GATE_KEY, null);
        var g; try { g = JSON.parse(raw); } catch (e) { return false; }
        if (!g || now() - Number(g.t) > GATE_TTL) return false;
        return fire('gate_signin', { surface: g.s });
      },
      bookmark: function (type) {
        if (!fire('saved_bookmark', { type: type })) return false;
        set(SAVES_KEY, String(saves() + 1));
        return true;
      },
      bookClick: function () { return fire('book_call_click', { saves: saves() }); },
      isBookLink: function (href) { return BOOK.test(String(href || '')); }
    };
    return api;
  }

  // In the browser: wired to PAAnalytics, sessionStorage, the sign in event and every Book a call link.
  function attach(w) {
    var api = make({ analytics: function () { return w.PAAnalytics; }, store: (function () { try { return w.sessionStorage; } catch (e) { return null; } })() });
    w.addEventListener('pa-auth', function (e) { if (e && e.detail) api.signedIn(); });
    w.document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (a && api.isBookLink(a.getAttribute('href'))) api.bookClick();
    }, true);
    // calls made before this file arrived (pa-shell.js's stand in keeps them) are sent now, in order
    var q = w.__paFunnelQ || []; w.__paFunnelQ = null;
    q.forEach(function (c) { if (typeof api[c[0]] === 'function') api[c[0]].apply(null, c[1]); });
    return api;
  }

  return { make: make, clean: clean, attach: attach };
});
