/* The Save buttons of the Saved Library (saved-core.js). Any element with data-save-type, data-save-ref,
   data-save-title and data-save-url (and optionally data-save-note) gets a Save / Saved toggle; pages that draw their
   own items call PASaved.button(item) and PASaved.refresh(). Signed out, the button asks to sign in. Saved items live
   in the learner's own account (PAAccount.saved); this tab keeps a copy (sessionStorage) so pages paint at once.
   Switched off for a company (orgFeatures.savedLibrary === false), the buttons hide.

   PASaved.list() → Promise<items>, .isSaved(id), .toggle(item), .button(item), .refresh(), .on() */
(function () {
  'use strict';
  if (window.PASaved) return;
  var S = window.SavedCore;
  if (!S) return;
  var KEY = 'pa_saved_v1';
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
  var items = load(), loaded = false, loading = null, busy = {};
  function load() { try { var a = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function keep() { try { sessionStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* storage off */ } }
  function acct() { return window.PAAccount || null; }
  function signedIn() { var a = acct(); return !!(a && a.user && a.saved); }
  function on() { return !(window.PAFeatures && window.PAFeatures.savedLibrary === false); }
  function track(name, extra) { try { if (window.PAAnalytics) window.PAAnalytics.event(name, extra || {}); } catch (e) { /* no analytics */ } }
  function emit() { try { window.dispatchEvent(new CustomEvent('pa-saved', { detail: items })); } catch (e) { /* old browser */ } }

  function list(force) {
    if (!signedIn()) { items = []; loaded = false; keep(); return Promise.resolve([]); }
    if (loaded && !force) return Promise.resolve(items);
    if (loading) return loading;
    loading = acct().saved.list().then(function (l) { items = S.sortItems(l); loaded = true; keep(); }, function () { /* keep the tab's copy */ })
      .then(function () { loading = null; paintAll(); emit(); return items; });
    return loading;
  }
  function isSaved(id) { return items.some(function (it) { return it.id === id; }); }
  function toggle(item) {
    var p = S.pack(item);
    if (!p || busy[p.id]) return Promise.resolve(null);
    if (!signedIn()) { location.href = '/lms-dashboard'; return Promise.resolve(null); }
    var was = isSaved(p.id), st = acct().saved;
    busy[p.id] = true;
    if (was) items = items.filter(function (it) { return it.id !== p.id; });
    else items = S.sortItems([Object.assign({ id: p.id, savedAt: Date.now() }, p.data)].concat(items));
    keep(); paintAll(); emit();
    track(was ? 'saved_remove' : 'saved_add', { type: p.data.type });
    if (!was && window.PAFunnel && window.PAFunnel.bookmark) window.PAFunnel.bookmark(p.data.type);
    return (was ? st.remove(p.id) : st.save(p.id, p.data)).then(function () { busy[p.id] = false; return !was; }, function () {
      busy[p.id] = false; list(true);   // put the account's real list back
      return was;
    });
  }

  function paint(b) {
    var item = { type: b.getAttribute('data-save-type'), ref: b.getAttribute('data-save-ref'), title: b.getAttribute('data-save-title'),
      url: b.getAttribute('data-save-url'), note: b.getAttribute('data-save-note') || '' };
    var p = S.pack(item);
    b.hidden = !on() || !p;
    if (!p) return;
    var saved = signedIn() && isSaved(p.id), name = S.label(item.title);
    b.setAttribute('aria-pressed', saved ? 'true' : 'false');
    b.setAttribute('aria-label', (saved ? 'Remove ' : 'Save ') + name + (saved ? ' from Saved' : ''));
    b.title = signedIn() ? (saved ? 'Saved. Select to remove it.' : 'Save to your library') : 'Sign in to save';
    b.innerHTML = ICON + '<span>' + (saved ? 'Saved' : 'Save') + '</span>';
    b.classList.toggle('on', saved);
  }
  /** A Save button for an item a page draws itself. */
  function button(item) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pa-save';
    ['type', 'ref', 'title', 'url', 'note'].forEach(function (k) { if (item[k]) b.setAttribute('data-save-' + k, item[k]); });
    wire(b); return b;
  }
  function wire(b) {
    if (b.__paSave) return;
    b.__paSave = true;
    if (b.tagName !== 'BUTTON') return;
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      toggle({ type: b.getAttribute('data-save-type'), ref: b.getAttribute('data-save-ref'), title: b.getAttribute('data-save-title'),
        url: b.getAttribute('data-save-url'), note: b.getAttribute('data-save-note') || '' }).then(function () { b.focus(); });
    });
    paint(b);
  }
  function paintAll() {
    document.querySelectorAll('button[data-save-type]').forEach(function (b) { if (!b.__paSave) wire(b); else paint(b); });
  }

  window.addEventListener('pa-auth', function (e) { if (e.detail) list(true); else { items = []; loaded = false; keep(); paintAll(); emit(); } });
  window.addEventListener('pa-features', paintAll);
  window.PASaved = { list: list, isSaved: isSaved, toggle: toggle, button: button, refresh: paintAll, on: on, items: function () { return items.slice(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintAll); else paintAll();
  if (signedIn()) list();
})();
