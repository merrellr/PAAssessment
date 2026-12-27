/* Compass chat history: the pure part, shared by compass-ui.js (the side panel and the full page, compass.html) and
   tests/compass-history-core.test.mjs. Where it is stored is account-menu.js (PAAccount.compass): a signed-in learner's
   own users/{uid}/compassConversations/{id} with a messages/{m000} subcollection (firestore.rules, "Compass chats").
   Signed out, a chat lives only in this tab.

   Visible words here (EMPTY, SIGN_IN, when labels) use no hyphens or dashes. */
(function (root) {
  'use strict';
  var MAX_MSGS = 400;          // firestore.rules: messageCount <= 400, n < 400
  var LIST_MAX = 50;           // chats shown in Your chats
  var RECENT_MAX = 5;          // chats in the panel's Recent chats menu
  var TITLE_MAX = 80;          // firestore.rules: title.size() <= 80
  var AUTO_TITLE = 60;         // a title made from the first question
  var TEXT_MAX = 6000;
  var EMPTY = 'Your saved conversations will appear here.';
  var SIGN_IN = 'Sign in to save your chats and come back to them.';
  var UNTITLED = 'New chat';
  var ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  /** A title from the first question: one line, at most 60 characters, cut at a word. */
  function autoTitle(q) {
    var t = clean(q).replace(/^[\s"'“‘(]+/, '');
    if (!t) return UNTITLED;
    if (t.length <= AUTO_TITLE) return t.replace(/[\s.,;:!?]+$/, '') || UNTITLED;
    var cut = t.slice(0, AUTO_TITLE), sp = cut.lastIndexOf(' ');
    if (sp > 30) cut = cut.slice(0, sp);
    return cut.replace(/[\s.,;:!?]+$/, '') + '…';
  }
  /** A title the learner typed (rename): one line, 1 to 80 characters, or null when empty. */
  function cleanTitle(t) {
    t = clean(t).slice(0, TITLE_MAX).trim();
    return t || null;
  }

  function newId(rand) {
    rand = rand || Math.random;
    var s = '';
    for (var i = 0; i < 20; i++) s += ID_CHARS.charAt(Math.floor(rand() * ID_CHARS.length));
    return s;
  }
  function validId(id) { return typeof id === 'string' && /^[A-Za-z0-9]{8,32}$/.test(id); }
  /** Message document ids keep the order: m000, m001, … m399. */
  function msgId(n) { return 'm' + ('00' + n).slice(-3); }

  /** Optional context tags: the assessment area a Next best artifact answer was about, and the guide or lesson the
      chat started on. At most 4, each "kind:value" with a short slug value. */
  function tagsFor(ctx) {
    ctx = ctx || {};
    var out = [];
    var add = function (kind, v) {
      v = String(v || '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
      var t = kind + ':' + v;
      if (v && out.indexOf(t) < 0 && out.length < 4) out.push(t);
    };
    if (ctx.area) add('area', ctx.area);
    var path = String(ctx.path || ''), search = String(ctx.search || '');
    var g = /[?&]g=([^&#]+)/.exec(search);
    if (/^\/guides(\.html)?$/.test(path) && g) add('guide', decodeURIComponent(g[1]));
    var course = /[?&]course=([^&#]+)/.exec(search);
    if (/^\/lesson(\.html)?$/.test(path) && course) add('lesson', decodeURIComponent(course[1]));
    if (ctx.page) add('page', ctx.page);
    return out;
  }

  /** What is kept of one message: the words, the sources it cites and how it was made. Error replies are not kept. */
  function packMsg(m, n) {
    if (!m || (m.r !== 'u' && m.r !== 'a') || m.err) return null;
    var d = { r: m.r, t: String(m.t || '').slice(0, TEXT_MAX), n: n };
    if (m.r === 'a') {
      var src = Array.isArray(m.src) ? m.src.slice(0, 8).map(function (s) {
        var o = { t: String((s && s.t) || '').slice(0, 200), u: String((s && s.u) || '').slice(0, 300) };
        if (s && s.self) o.self = true;
        return o;
      }) : [];
      var cited = Array.isArray(m.cited) ? m.cited.filter(function (x) { return typeof x === 'number' && x >= 1 && x <= src.length && x % 1 === 0; }).slice(0, 8) : [];
      d.src = src; d.cited = cited;
      if (m.local) d.local = true;
      if (m.fallback) d.fallback = true;
    }
    return d;
  }
  /** A stored message back into the shape compass-ui.js draws. */
  function unpackMsg(d) {
    if (!d || (d.r !== 'u' && d.r !== 'a')) return null;
    var m = { r: d.r, t: String(d.t || '') };
    if (d.r === 'a') {
      m.src = Array.isArray(d.src) ? d.src.map(function (s) { var o = { t: String(s.t || ''), u: String(s.u || '') }; if (s.self) o.self = true; return o; }) : [];
      m.cited = Array.isArray(d.cited) ? d.cited.slice() : [];
      if (d.local) m.local = true;
      if (d.fallback) m.fallback = true;
    }
    return m;
  }

  function ms(v) {
    if (typeof v === 'number') return v;
    if (v && typeof v.toMillis === 'function') return v.toMillis();
    if (v && typeof v.seconds === 'number') return v.seconds * 1000;
    return 0;
  }
  /** Conversations for Your chats: valid ones only, newest update first, at most LIST_MAX. */
  function sortChats(list) {
    return (list || []).filter(function (c) { return c && validId(c.id); }).map(function (c) {
      return { id: c.id, title: cleanTitle(c.title) || UNTITLED, createdAt: ms(c.createdAt), updatedAt: ms(c.updatedAt) || ms(c.createdAt),
        messageCount: typeof c.messageCount === 'number' ? c.messageCount : 0, tags: Array.isArray(c.tags) ? c.tags.slice(0, 4) : [] };
    }).sort(function (a, b) { return b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1); }).slice(0, LIST_MAX);
  }
  /** Put a changed conversation first (or drop it, when removed), so the list updates without a reload. */
  function upsert(list, chat, removed) {
    var rest = (list || []).filter(function (c) { return c.id !== (chat && chat.id); });
    return removed || !chat ? rest : sortChats([chat].concat(rest));
  }

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /** When a chat was last updated, in a word: Today, Yesterday, a weekday this week, or a date. */
  function whenLabel(t, now) {
    if (!t) return '';
    now = now || Date.now();
    var d = new Date(t), n = new Date(now);
    var day = function (x) { return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5; };
    var diff = day(n) - day(d);
    if (diff <= 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7) return DAYS[d.getDay()];
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '');
  }

  root.CompassHistory = {
    MAX_MSGS: MAX_MSGS, LIST_MAX: LIST_MAX, RECENT_MAX: RECENT_MAX, TITLE_MAX: TITLE_MAX, EMPTY: EMPTY, SIGN_IN: SIGN_IN, UNTITLED: UNTITLED,
    autoTitle: autoTitle, cleanTitle: cleanTitle, newId: newId, validId: validId, msgId: msgId, tagsFor: tagsFor,
    packMsg: packMsg, unpackMsg: unpackMsg, sortChats: sortChats, upsert: upsert, whenLabel: whenLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);
