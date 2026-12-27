/* compass-limit-pop.js: "Need more questions?" beside Compass's "N questions left today" (compass-ui.js) for a free
   account. A small, non modal popover explains the daily limit and links to the Enterprise options (request-info.html).
   Escape, the Close button or a click outside closes it, and focus goes back to the link that opened it.

   html(id) draws the link and the popover (closed). control(root, doc) wires them once; the panel may redraw the footer
   at any time, so the controller finds its elements by class each time and sync() puts the open state back after a
   redraw. Tests: tests/compass-limit-pop.test.mjs (rendering and keyboard dismissal, with a small fake DOM) and the
   Compass scenario in tests/ui/shell-test.js. Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var TEXT = {
    trigger: 'Need more questions?',
    title: 'Daily question limit',
    body: 'Every free account includes 25 questions each day so Compass stays fast and reliable for everyone. For higher daily limits, team workspace context, and shared playbooks, explore Enterprise options.',
    cta: 'View Enterprise options',
    close: 'Close'
  };
  var URL = '/request-info?who=org&src=compass_limit';

  function html(id) {
    id = /^[A-Za-z][A-Za-z0-9_]{0,30}$/.test(id || '') ? id : 'cpLimitPop';
    return '<span class="cp-lp">' +
      '<button type="button" class="cp-lp-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="' + id + '">' + TEXT.trigger + '</button>' +
      '<span class="cp-lp-pop" id="' + id + '" role="dialog" aria-modal="false" aria-labelledby="' + id + 'H" hidden>' +
        '<span class="cp-lp-h" id="' + id + 'H">' + TEXT.title + '</span>' +
        '<span class="cp-lp-body">' + TEXT.body + '</span>' +
        '<a class="cp-lp-cta" href="' + URL + '">' + TEXT.cta + '</a>' +
        '<button type="button" class="cp-lp-x" aria-label="' + TEXT.close + '"><span aria-hidden="true">×</span></button>' +
      '</span></span>';
  }

  /** Wires the popover inside root. onOpen(), if given, runs each time it opens (for analytics). */
  function control(rootEl, doc, onOpen) {
    var open = false;
    var btn = function () { return rootEl.querySelector('.cp-lp-btn'); };
    var pop = function () { return rootEl.querySelector('.cp-lp-pop'); };
    function sync() {
      var b = btn(), p = pop();
      if (!b || !p) { open = false; return; }
      p.hidden = !open;
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    function show() {
      if (!btn() || !pop()) return;
      open = true; sync();
      var cta = pop().querySelector('.cp-lp-cta'); if (cta && cta.focus) cta.focus();
      if (onOpen) onOpen();
    }
    function hide(refocus) {
      if (!open) return;
      open = false; sync();
      var b = btn(); if (refocus && b && b.focus) b.focus();
    }
    function onClick(e) {
      var t = e.target;
      if (t && t.closest && t.closest('.cp-lp-btn')) { if (open) hide(true); else show(); return; }
      if (t && t.closest && t.closest('.cp-lp-x')) { hide(true); return; }
    }
    function onKey(e) {
      if (open && (e.key === 'Escape' || e.key === 'Esc')) { if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation(); hide(true); }
    }
    // a click or tap anywhere outside the link and the popover closes it, leaving focus where the person clicked
    function onDown(e) {
      if (!open) return;
      var t = e.target, wrap = t && t.closest ? t.closest('.cp-lp') : null;
      if (!wrap) hide(false);
    }
    rootEl.addEventListener('click', onClick);
    doc.addEventListener('keydown', onKey, true);
    doc.addEventListener('pointerdown', onDown, true);
    return { sync: sync, open: show, close: hide, isOpen: function () { return open; }, onKey: onKey, onDown: onDown, onClick: onClick };
  }

  var api = { TEXT: TEXT, URL: URL, html: html, control: control };
  root.CompassLimitPop = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
