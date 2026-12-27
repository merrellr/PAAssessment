/* saved-core.js, the Saved Library: the pure part, shared by saved-ui.js (the Save buttons), saved.html (the Saved page), the
   search palette (pa-shell.js) and tests/saved-core.test.mjs. Where it is stored is account-menu.js
   (PAAccount.saved): a signed-in learner's own users/{uid}/savedItems/{itemId} (firestore.rules, "Saved Library").

   An item is { type, ref, title, url, note?, savedAt }. The id comes from the type and ref, so saving twice keeps one
   copy and unsaving needs no lookup. Visible words here use no hyphens or dashes. */
(function (root) {
  'use strict';
  var TYPES = ['guide', 'toolkit', 'framework', 'template', 'compass'];
  var LABEL = { guide: 'Guides', toolkit: 'Toolkits', framework: 'Frameworks', template: 'Templates and AI', compass: 'Compass chats' };
  var ONE = { guide: 'Guide', toolkit: 'Toolkit', framework: 'Framework', template: 'Template', compass: 'Compass chat' };
  var MAX = 200;
  var TITLE_MAX = 120;
  var EMPTY_OUT = 'Sign in to save guides, toolkits, frameworks and Compass chats, and find them here on any device.';
  var EMPTY = 'Nothing saved yet. Use Save on a guide, toolkit, framework or Compass chat to keep it here.';
  var EMPTY_TYPE = { guide: 'No saved guides yet.', toolkit: 'No saved toolkits yet.', framework: 'No saved frameworks yet.', template: 'No saved templates or AI prompts yet.', compass: 'No saved Compass chats yet.' };

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  /** The same words people see everywhere else in Learning: no hyphens or dashes (Trade-offs is Trade offs). */
  function label(s) {
    return clean(s).replace(/\s*[\u2013\u2014]\s*/g, ', ').replace(/(\w)-(\w)/g, '$1 $2');
  }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60); }
  /** The document id: the type and a slug of the ref, e.g. guide_discovery_novice. */
  function itemId(type, ref) {
    var s = slug(ref);
    return TYPES.indexOf(type) > -1 && s ? type + '_' + s : null;
  }
  function validId(id) { return typeof id === 'string' && /^[a-z]+_[a-z0-9_]{1,60}$/.test(id) && TYPES.indexOf(id.split('_')[0]) > -1; }
  /** Only links inside Learning: a path, optionally with a query and a hash. */
  function localUrl(u) {
    u = String(u || '').trim();
    if (!/^\/([A-Za-z0-9_.-][A-Za-z0-9/_.-]*)?(\?[A-Za-z0-9=&_%.-]*)?(#[A-Za-z0-9_-]*)?$/.test(u) || u.length > 300 || /\.\./.test(u)) return null;
    return u.replace(/\.html(?=$|[?#])/, '');
  }
  /** What is kept of an item, or null when it is not one Learning can save. */
  function pack(it) {
    if (!it) return null;
    var id = itemId(it.type, it.ref), url = localUrl(it.url), title = label(it.title).slice(0, TITLE_MAX);
    if (!id || !url || !title) return null;
    var d = { type: it.type, ref: String(it.ref).slice(0, 80), title: title, url: url };
    var note = label(it.note || '').slice(0, 160);
    if (note) d.note = note;
    return { id: id, data: d };
  }
  function ms(v) {
    if (typeof v === 'number') return v;
    if (v && typeof v.toMillis === 'function') return v.toMillis();
    if (v && typeof v.seconds === 'number') return v.seconds * 1000;
    return 0;
  }
  /** Saved items for the page and the palette: valid ones only, newest first. */
  function sortItems(list) {
    var seen = {};
    return (list || []).filter(function (it) {
      if (!it || !validId(it.id) || seen[it.id] || TYPES.indexOf(it.type) < 0 || !localUrl(it.url)) return false;
      seen[it.id] = 1; return true;
    }).map(function (it) {
      return { id: it.id, type: it.type, ref: String(it.ref || ''), title: label(it.title) || ONE[it.type], url: localUrl(it.url), note: label(it.note || ''), savedAt: ms(it.savedAt) };
    }).sort(function (a, b) { return b.savedAt - a.savedAt || (a.id < b.id ? -1 : 1); }).slice(0, MAX);
  }
  function counts(list) {
    var c = { all: list.length };
    TYPES.forEach(function (t) { c[t] = 0; });
    list.forEach(function (it) { c[it.type]++; });
    return c;
  }
  function byType(list, type) { return !type || type === 'all' ? list.slice() : list.filter(function (it) { return it.type === type; }); }
  /** Words that match a saved item, for the search palette. */
  function search(list, q) {
    var ws = clean(q).toLowerCase().split(' ').filter(function (w) { return w.length > 1; });
    if (!ws.length) return [];
    return list.filter(function (it) { var t = (it.title + ' ' + it.note + ' ' + ONE[it.type]).toLowerCase(); return ws.every(function (w) { return t.indexOf(w) > -1; }); });
  }
  function emptyText(signedIn, type) { return !signedIn ? EMPTY_OUT : (type && type !== 'all' ? EMPTY_TYPE[type] : EMPTY); }

  root.SavedCore = {
    TYPES: TYPES, LABEL: LABEL, ONE: ONE, MAX: MAX, TITLE_MAX: TITLE_MAX, EMPTY: EMPTY, EMPTY_OUT: EMPTY_OUT, EMPTY_TYPE: EMPTY_TYPE,
    label: label, itemId: itemId, validId: validId, localUrl: localUrl, pack: pack, sortItems: sortItems, counts: counts, byType: byType,
    search: search, emptyText: emptyText
  };
})(typeof window !== 'undefined' ? window : globalThis);
