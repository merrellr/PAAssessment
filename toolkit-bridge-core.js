/* toolkit-bridge-core.js: the assessment to toolkit bridge. Each of the seven skill areas maps to one exact download, a
   CSV tracker or a Markdown AI prompt pack from downloads-core.js, so a gap on the skill check results comes with the
   file to start on. Also the one click executive summary: the score, the top gaps and the next deliverable.
   Pure, no DOM: index.html draws the section; tests/toolkit-bridge-core.test.mjs checks the mapping and the files.

   CSV files are safe in Excel and Google Sheets: every field is quoted, and a field that could run as a formula
   (=, +, -, @, a tab or a carriage return first, also after leading spaces) starts with an apostrophe. Visible words
   and CSV headers use no hyphens or dashes. Nothing here reads or sends what people type. */
(function (root) {
  'use strict';

  var AREAS = {
    discovery: 'Customer and Market Discovery',
    strategy: 'Product Strategy and Roadmapping',
    prioritization: 'Prioritization and Tradeoffs',
    execution: 'Execution and Delivery',
    stakeholder: 'Stakeholder Communication and Influence',
    aiIndividual: 'AI Fluency, Individual',
    aiOrg: 'AI Fluency, Organizational'
  };
  var ORDER = Object.keys(AREAS);

  // area -> the catalog item and which of its files: tool (the CSV tracker), pack (an AI Plugin Pack) or prompt
  var MAP = {
    discovery: { id: 'pack_feedback_intel', part: 'pack', why: 'Turn customer feedback into themes and decisions with AI.' },
    strategy: { id: 'portfolio_health', part: 'tool', why: 'Rate every initiative on value, risk, delivery and fit.' },
    prioritization: { id: 'initiative_roi', part: 'tool', why: 'Compare initiatives on benefit, cost and confidence.' },
    execution: { id: 'growth_metrics', part: 'tool', why: 'Track the few delivery and growth numbers that matter.' },
    stakeholder: { id: 'first_90_days', part: 'prompt', why: 'Plan who to meet, what to learn and what to decide first.' },
    aiIndividual: { id: 'pack_ai_prd', part: 'pack', why: 'Draft a PRD with its risks, evals and fallback states.' },
    aiOrg: { id: 'prompt_eval_sheet', part: 'tool', why: 'Test prompts against cases before your team relies on them.' }
  };
  var SITE = 'https://assessment.productadvisory.co';
  var FORMULA = /^[\s\u00a0\u3000]*[=+@\-\uff1d\uff0b\uff20\uff0d]|^[\t\r]/;

  /** One CSV field: always quoted; a field that could run as a formula starts with an apostrophe. */
  function cell(v) {
    var s = v == null ? '' : String(v);
    if (FORMULA.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function csv(cols, rows) { return [cols].concat(rows || []).map(function (r) { return r.map(cell).join(','); }).join('\r\n') + '\r\n'; }

  function D() { return root.DownloadsCore || null; }
  function clean(pct) {
    if (!pct || typeof pct !== 'object') return null;
    var out = {}, n = 0;
    ORDER.forEach(function (k) { var v = Number(pct[k]); if (pct[k] !== null && pct[k] !== '' && isFinite(v)) { out[k] = Math.max(0, Math.min(100, Math.round(v))); n++; } });
    return n ? out : null;
  }
  /** Areas lowest first; ties keep the area order. */
  function gaps(catPct) {
    var pct = clean(catPct); if (!pct) return [];
    return ORDER.filter(function (k) { return k in pct; }).sort(function (a, b) { return pct[a] - pct[b] || ORDER.indexOf(a) - ORDER.indexOf(b); })
      .map(function (k) { return { area: k, label: AREAS[k], pct: pct[k] }; });
  }

  /** The download for an area: { area, id, title, fmt: 'csv' | 'md', kind, why, url, fileName, mime, text } or null. */
  function deliverable(area) {
    var m = MAP[area], dc = D(); if (!m || !dc) return null;
    var item = dc.find(m.id); if (!item) return null;
    var f = m.part === 'tool' ? item.tool : item.prompt; if (!f) return null;
    var isCsv = f.fmt === 'csv';
    var text = isCsv ? csv(f.cols, f.rows) : f.body;
    var kind = isCsv ? 'CSV tracker' : m.part === 'pack' ? 'AI prompt pack' : 'AI prompt';
    return { area: area, id: m.id, title: m.part === 'pack' ? item.t : f.title, fmt: isCsv ? 'csv' : 'md', kind: kind, why: m.why,
      url: SITE + '/templates#' + m.id, fileName: dc.fileName(m.id + (m.part === 'tool' ? '' : '_' + m.part), isCsv ? 'csv' : 'md'),
      mime: isCsv ? 'text/csv;charset=utf-8' : 'text/markdown;charset=utf-8', text: text, cols: isCsv ? f.cols.slice() : null };
  }

  /** The executive summary to copy: plain text, no dashes. s: { overallPct, overallTotal, overallMax, tier, catPct }. */
  function summary(s, n) {
    var top = gaps(s && s.catPct).slice(0, n || 3);
    var next = top.length ? deliverable(top[0].area) : null;
    var pct = Math.round(Number(s && s.overallPct) || 0);
    var lines = ['Product and AI skill check: executive summary',
      'Score: ' + pct + '% overall' + (s && isFinite(s.overallTotal) && isFinite(s.overallMax) ? ' (' + s.overallTotal + ' of ' + s.overallMax + ')' : '') + (s && s.tier ? ', ' + s.tier : '')];
    if (top.length) {
      lines.push('Top gaps:');
      top.forEach(function (g, i) { lines.push((i + 1) + '. ' + g.label + ', ' + g.pct + '%'); });
    }
    if (next) lines.push('Next deliverable: ' + next.title + ' (' + next.kind + ') for ' + AREAS[next.area] + '. ' + next.why, 'Get it: ' + next.url);
    return lines.join('\n') + '\n';
  }

  var api = { AREAS: AREAS, ORDER: ORDER, MAP: MAP, cell: cell, csv: csv, gaps: gaps, deliverable: deliverable, summary: summary };
  root.ToolkitBridgeCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
