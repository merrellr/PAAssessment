/* snapshot-core.js: the Shareable Progress Card and the Board Summary (snapshot.html, snapshot-page.js). Pure, no DOM.

   - profile(catPct): the seven area profile, in the skill check's order.
   - benchmark(records): an anonymized team average for a company admin, from the members' shared records. Only the
     area scores are read; names, emails and answers never leave this function, and a team under MIN_TEAM people
     gets no benchmark, so no one person's scores can be worked out.
   - completed(done, tools): finished Playbook Templates and artifacts, and Organizational Impact Score summaries.
   - shareCode(snap) / readShare(code): the read only card as a link. The link holds the seven scores, the counts and
     a date, and nothing else: no name, no email, no answers, no titles a person typed.

   Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';

  var AREAS = {
    discovery: 'Customer and Market Discovery',
    strategy: 'Product Strategy and Roadmapping',
    prioritization: 'Prioritization and Trade offs',
    execution: 'Execution and Delivery',
    stakeholder: 'Stakeholder Communication and Influence',
    aiIndividual: 'AI Fluency, Individual',
    aiOrg: 'AI Fluency, Organizational'
  };
  var ORDER = Object.keys(AREAS);
  var MIN_TEAM = 3;
  var BOOK = 'https://www.productadvisory.co/book';

  function pctOf(v) { var n = Number(v); return v === null || v === '' || v === undefined || !isFinite(n) ? null : Math.max(0, Math.min(100, Math.round(n))); }
  function cleanPct(pct) {
    if (!pct || typeof pct !== 'object') return null;
    var out = {}, n = 0;
    ORDER.forEach(function (k) { var v = pctOf(pct[k]); if (v !== null) { out[k] = v; n++; } });
    return n === ORDER.length ? out : null;   // a profile needs all seven areas
  }
  function level(p) { return p >= 80 ? 'Advanced' : p >= 60 ? 'Lots of experience' : p >= 40 ? 'Moderate' : 'Limited'; }

  /** [{ area, label, pct, level }] or null. */
  function profile(catPct) {
    var pct = cleanPct(catPct);
    return pct ? ORDER.map(function (k) { return { area: k, label: AREAS[k], pct: pct[k], level: level(pct[k]) }; }) : null;
  }
  function overall(rows) { return rows && rows.length ? Math.round(rows.reduce(function (s, r) { return s + r.pct; }, 0) / rows.length) : null; }

  /** records: the members' shared records (orgs/{orgId}/members), each { assessment: { categoryPct } } or the
      categoryPct itself. Returns { n, rows, overall } or { n, rows: null, tooFew: true }. Identity is never read. */
  function benchmark(records) {
    var list = (Array.isArray(records) ? records : []).map(function (r) {
      var p = r && r.assessment && r.assessment.categoryPct ? r.assessment.categoryPct : r && r.categoryPct ? r.categoryPct : r;
      return cleanPct(p);
    }).filter(Boolean);
    if (list.length < MIN_TEAM) return { n: list.length, rows: null, tooFew: true };
    var avg = {};
    ORDER.forEach(function (k) { avg[k] = Math.round(list.reduce(function (s, p) { return s + p[k]; }, 0) / list.length); });
    var rows = profile(avg);
    return { n: list.length, rows: rows, overall: overall(rows) };
  }

  var ART = {
    guardrails: 'AI Evaluation and Guardrails Kit', 'problem-statement': 'Problem statement', bbp: 'Build, Buy, or Partner Decision Matrix',
    scorecard: 'Feature Prioritization Scorecard', 'launch-readiness-checklist': 'Launch readiness checklist', impact: 'Organizational Impact Score'
  };
  function shortText(s, max) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > max ? s.slice(0, max - 1) + '\u2026' : s; }

  /** done: progress.artifacts ({ id: { doneAt } }); tools: the learner's saved tools ([{ tool, title, summary, updatedAt }]).
      Returns { templates: [{ title, when }], impact: [{ title, summary, when }] }, newest first. */
  function completed(done, tools) {
    var templates = [], impact = [];
    Object.keys(done || {}).forEach(function (id) {
      var d = done[id];
      if (ART[id] && d && typeof d.doneAt === 'string') templates.push({ title: ART[id], when: d.doneAt.slice(0, 10) });
    });
    (Array.isArray(tools) ? tools : []).forEach(function (t) {
      if (!t || typeof t.title !== 'string') return;
      var when = t.updatedAt ? new Date(t.updatedAt).toISOString().slice(0, 10) : '';
      if (t.tool === 'templates') templates.push({ title: shortText(t.title, 100), when: when });
      else if (t.tool === 'impact') impact.push({ title: shortText(t.title, 100), summary: shortText(t.summary, 200), when: when });
    });
    var newest = function (a, b) { return a.when < b.when ? 1 : a.when > b.when ? -1 : 0; };
    return { templates: templates.sort(newest), impact: impact.sort(newest) };
  }

  /* ---------------------------------------------------------------- the read only share link */
  function b64(s) { return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
  }
  /** snap: { rows, templates, impact, date, team }. A short code with numbers only. */
  function shareCode(snap) {
    if (!snap || !snap.rows) return '';
    var nums = snap.rows.map(function (r) { return r.pct; });
    var parts = ['1', nums.join('.'), Math.max(0, Math.min(99, snap.templates | 0)), Math.max(0, Math.min(99, snap.impact | 0)),
      /^\d{4}-\d{2}-\d{2}$/.test(snap.date || '') ? snap.date.replace(/-/g, '') : '', snap.team ? Math.max(0, Math.min(9999, snap.team | 0)) : 0];
    return b64(parts.join('~'));
  }
  /** The card's data from a code, or null for anything that is not exactly what shareCode makes. */
  function readShare(code) {
    if (typeof code !== 'string' || code.length > 120 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
    var raw; try { raw = unb64(code); } catch (e) { return null; }
    var m = /^1~(\d{1,3}(?:\.\d{1,3}){6})~(\d{1,2})~(\d{1,2})~(\d{8}|)~(\d{1,4})$/.exec(raw);
    if (!m) return null;
    var nums = m[1].split('.').map(Number);
    if (nums.some(function (n) { return n > 100; })) return null;
    var pct = {}; ORDER.forEach(function (k, i) { pct[k] = nums[i]; });
    var rows = profile(pct);
    return { rows: rows, overall: overall(rows), templates: +m[2], impact: +m[3],
      date: m[4] ? m[4].slice(0, 4) + '-' + m[4].slice(4, 6) + '-' + m[4].slice(6) : '', team: +m[5] || 0 };
  }

  var TEXT = {
    title: 'Your progress snapshot',
    cardTitle: 'Progress card',
    teamTitle: 'Team benchmark',
    teamNote: 'An average of everyone on your team who has taken the skill check. No names or answers are shown.',
    tooFew: 'The team benchmark appears once at least ' + MIN_TEAM + ' people have taken the skill check.',
    templatesTitle: 'Completed Playbook Templates',
    impactTitle: 'Organizational Impact Score summaries',
    noneTemplates: 'None finished yet. Start one in My Toolkits.',
    noneImpact: 'No Impact Score saved yet.',
    print: 'Print the board summary',
    copy: 'Copy the share link',
    copied: 'Link copied. It opens a read only card with your scores and counts only.',
    sharedNote: 'A read only progress card. It shows skill scores and counts only.',
    cta: 'Want help closing these gaps? Product Advisory offers executive coaching and team workshops.',
    ctaLink: 'Book a free call',
    signIn: 'Sign in to see your snapshot',
    noScores: 'Take the skill check to see your profile here.'
  };

  var api = { AREAS: AREAS, ORDER: ORDER, MIN_TEAM: MIN_TEAM, BOOK: BOOK, TEXT: TEXT, profile: profile, overall: overall, level: level,
    benchmark: benchmark, completed: completed, shareCode: shareCode, readShare: readShare };
  root.SnapshotCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
