/* What's new: the parts with no page in them, tested in tests/whats-new-core.test.mjs. whats-new-ui.js draws the
   drawer and the header badge; the entries are in whats-new-data.js (window.PA_WHATS_NEW).

   Unread state lives on this device only (localStorage pa_whats_new_v1: { seen: [ids], at }), so nothing about
   reading release notes is sent anywhere. The first visit marks nothing as seen: everything shows as new once.

   slackPayload(items, opts) builds a Slack message (blocks) for a learning notification digest. It is a pure
   builder: nothing calls Slack from here. apps-script/notify.gs does not include it yet (tools/build-notify-gs.mjs
   only bundles slack-core.js and its helpers), so wiring it into the hourly Slack run is a separate, reviewed step. */
(function (root) {
  'use strict';

  var CATS = ['Toolkit', 'Guide', 'Assessment', 'Cohort'];
  var KINDS = ['New', 'Improved', 'Fixed'];
  var KEY = 'pa_whats_new_v1';
  var SITE = 'https://assessment.productadvisory.co';
  var MAX_SEEN = 200;

  function valid(it) {
    return !!it && typeof it.id === 'string' && it.id && /^\d{4}-\d{2}-\d{2}$/.test(it.date || '') &&
      CATS.indexOf(it.cat) > -1 && (it.kind == null || KINDS.indexOf(it.kind) > -1) && typeof it.title === 'string' && it.title && typeof it.summary === 'string' &&
      typeof it.url === 'string' && /^(\/|https:\/\/)/.test(it.url);
  }

  // The entries to show: valid, not dated in the future, newest first (ties keep their order), one per id.
  function list(items, nowMs) {
    var today = new Date(nowMs == null ? Date.now() : nowMs).toISOString().slice(0, 10), ids = {};
    return (items || []).filter(function (it) {
      if (!valid(it) || it.date > today || ids[it.id]) return false;
      ids[it.id] = 1; return true;
    }).map(function (it, i) { return { it: it, i: i }; })
      .sort(function (a, b) { return a.it.date < b.it.date ? 1 : a.it.date > b.it.date ? -1 : a.i - b.i; })
      .map(function (x) { return x.it; });
  }

  // Entries grouped by day for the timeline: [{ date, items }], in list order.
  function groups(items) {
    var out = [];
    items.forEach(function (it) { var g = out[out.length - 1]; if (g && g.date === it.date) g.items.push(it); else out.push({ date: it.date, items: [it] }); });
    return out;
  }
  // How many entries each filter pill holds: { All, Toolkit, Guide, Assessment, Cohort }.
  function counts(items) { var c = { All: items.length }; CATS.forEach(function (k) { c[k] = items.filter(function (it) { return it.cat === k; }).length; }); return c; }
  function updatesLabel(n) { return n + ' update' + (n === 1 ? '' : 's'); }
  function longDate(d) {
    var p = String(d).split('-'), dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    if (isNaN(dt)) return String(d);
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return days[dt.getUTCDay()] + ' ' + dt.getUTCDate() + ' ' + months[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear();
  }

  function byCat(items, cat) { return cat && CATS.indexOf(cat) > -1 ? items.filter(function (it) { return it.cat === cat; }) : items.slice(); }

  // The saved state, cleaned: { seen: [ids] }.
  function readState(raw) {
    var s = null;
    try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { s = null; }
    var seen = s && Array.isArray(s.seen) ? s.seen.filter(function (x) { return typeof x === 'string' && x.length <= 120; }) : [];
    return { seen: seen.slice(-MAX_SEEN) };
  }
  function isUnseen(state, it) { return (state.seen || []).indexOf(it.id) < 0; }
  function unseen(items, state) { return items.filter(function (it) { return isUnseen(state, it); }); }
  // What the badge says: nothing at all when everything has been seen.
  function badge(n) { return n > 0 ? (n > 9 ? '9+' : String(n)) : ''; }
  function badgeLabel(n) { return n > 0 ? n + ' new update' + (n === 1 ? '' : 's') : ''; }
  // Everything in `items` marked seen, keeping the ids already seen.
  function markSeen(state, items) {
    var seen = (state.seen || []).slice();
    items.forEach(function (it) { if (seen.indexOf(it.id) < 0) seen.push(it.id); });
    return { seen: seen.slice(-MAX_SEEN), at: new Date().toISOString() };
  }

  function href(url, site) { return /^https:\/\//.test(url) ? url : (site || SITE) + url; }
  function prettyDate(d) {
    var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var p = String(d).split('-');
    return p.length === 3 ? m[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0] : String(d);
  }

  /* A Slack learning notification for these entries (newest first, at most opts.max, default 5).
     opts: { site, since: 'YYYY-MM-DD' (only entries after it), heading }. Returns null when nothing is new, so a
     caller never posts an empty message. Text only from the entries: no names, no progress, no personal data. */
  function slackEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function slackPayload(items, opts) {
    opts = opts || {};
    var pick = (items || []).filter(function (it) { return valid(it) && (!opts.since || it.date > opts.since); }).slice(0, opts.max || 5);
    if (!pick.length) return null;
    var heading = opts.heading || 'What\u2019s new in Product Advisory Learning';
    var blocks = [{ type: 'header', text: { type: 'plain_text', text: heading } }];
    pick.forEach(function (it) {
      blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '*<' + href(it.url, opts.site) + '|' + slackEsc(it.title).replace(/\|/g, ' ') + '>*  _' + it.cat + '_\n' + slackEsc(it.summary) } });
    });
    blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: '<' + (opts.site || SITE) + '/lms-dashboard|Open Learning> · Product Advisory Learning' }] });
    return { text: heading + ': ' + pick.map(function (it) { return it.title; }).join(', '), blocks: blocks };
  }

  root.WhatsNewCore = { CATS: CATS, KINDS: KINDS, groups: groups, counts: counts, updatesLabel: updatesLabel, longDate: longDate, KEY: KEY, valid: valid, list: list, byCat: byCat, readState: readState, isUnseen: isUnseen, unseen: unseen,
    badge: badge, badgeLabel: badgeLabel, markSeen: markSeen, href: href, prettyDate: prettyDate, slackPayload: slackPayload };
})(typeof window !== 'undefined' ? window : globalThis);
