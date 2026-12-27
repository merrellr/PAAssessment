/* tailor-core.js: Compass tailored to the learner (compass-ui.js). From their own saved self assessment scores,
   their level and the focus areas they chose on My Profile, it picks starter questions and which area the Next
   best artifact starter looks at first. Worked out on the device; nothing extra is sent. The learner can turn it
   off (this device) or edit their focus areas; a company can switch it off (orgFeatures.compassTailoring).
   Pure: tests/tailor-core.test.mjs. Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var AREA = {
    discovery: 'Customer and Market Discovery', strategy: 'Product Strategy and Roadmapping', prioritization: 'Prioritization and Trade offs',
    execution: 'Execution and Delivery', stakeholder: 'Stakeholder Communication and Influence', aiIndividual: 'AI Fluency, Individual',
    aiOrg: 'AI Fluency, Organizational'
  };
  var KEY = 'pa_compass_tailor_v1';
  var LEVEL = { novice: 'Limited Experience', moderate: 'Moderate Experience', experienced: 'Lots of Experience', advanced: 'Advanced Experience' };
  var DRILL = { novice: 'a beginner', moderate: 'an intermediate', experienced: 'an experienced', advanced: 'an advanced' };
  var EDIT_URL = '/profile#goals';

  function levelOf(tier) {
    var t = String(tier || '').toLowerCase();
    return /advanced/.test(t) ? 'advanced' : /lots/.test(t) ? 'experienced' : /moderate/.test(t) ? 'moderate' : /limited|no exp/.test(t) ? 'novice' : '';
  }
  /** The parts of progress/{uid} Compass uses: scores per area, level, focus areas. Never answers or names. */
  function fromProgress(p) {
    p = p || {};
    var r = p.assessmentResult || {}, pct = {}, any = false;
    Object.keys(AREA).forEach(function (a) { var v = r.categoryPct && r.categoryPct[a]; if (typeof v === 'number' && isFinite(v)) { pct[a] = Math.max(0, Math.min(100, Math.round(v))); any = true; } });
    var focus = ((p.goals && p.goals.focus) || []).filter(function (a, i, l) { return AREA[a] && l.indexOf(a) === i; }).slice(0, 3);
    return { pct: any ? pct : null, level: levelOf(r.tier), focus: focus };
  }
  function has(t) { return !!(t && (t.pct || t.focus.length || t.level)); }
  function sorted(pct, dir) { return Object.keys(pct || {}).sort(function (a, b) { return dir * (pct[a] - pct[b]) || (a < b ? -1 : 1); }); }
  /** The area to work on first: the lowest scoring focus area, else the lowest area, else the first focus area. */
  function firstArea(t) {
    if (!t) return '';
    if (t.pct && t.focus.length) { var f = t.focus.filter(function (a) { return a in t.pct; }); if (f.length) return f.sort(function (a, b) { return t.pct[a] - t.pct[b]; })[0]; }
    if (t.pct) return sorted(t.pct, 1)[0] || '';
    return t.focus[0] || '';
  }
  /** Scores limited to the focus areas (for the Next best artifact starter), or all of them with none chosen. */
  function focusPct(t) {
    if (!t || !t.pct) return null;
    if (!t.focus.length) return t.pct;
    var out = {}; t.focus.forEach(function (a) { if (a in t.pct) out[a] = t.pct[a]; });
    return Object.keys(out).length ? out : t.pct;
  }
  /** Up to three starter questions for this learner. */
  function prompts(t) {
    if (!has(t)) return [];
    var out = [], first = firstArea(t), lv = t.level || 'novice';
    if (first) out.push('What should I practise first to get better at ' + AREA[first] + '?');
    var other = t.focus.filter(function (a) { return a !== first; })[0] || (t.pct ? sorted(t.pct, 1).filter(function (a) { return a !== first; })[0] : '');
    if (other) out.push('Give me ' + DRILL[lv] + ' drill on ' + AREA[other] + '.');
    var top = t.pct ? sorted(t.pct, -1)[0] : '';
    if (top && top !== first) out.push('How can I use my strength in ' + AREA[top] + ' to help my team?');
    return out.slice(0, 3);
  }
  /** The line above tailored starters. */
  function summary(t) {
    if (!has(t)) return '';
    var bits = [];
    if (t.pct) bits.push('your assessment scores');
    if (t.level) bits.push('your level (' + LEVEL[t.level] + ')');
    if (t.focus.length) bits.push('your focus on ' + t.focus.map(function (a) { return AREA[a]; }).join(' and '));
    return 'Tailored to ' + (bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0]) + '.';
  }
  function isOff(raw) { return raw === 'off'; }

  root.CompassTailor = { AREA: AREA, KEY: KEY, LEVEL: LEVEL, EDIT_URL: EDIT_URL, levelOf: levelOf, fromProgress: fromProgress, has: has,
    firstArea: firstArea, focusPct: focusPct, prompts: prompts, summary: summary, isOff: isOff };
})(typeof window !== 'undefined' ? window : globalThis);
