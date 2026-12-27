/* Next best artifact: one skill gap paired with one thing to make on your own work. The parts with no page in them,
   tested in tests/artifact-core.test.mjs. Used by the card on the skill check results and the Guides page
   (artifact-card.js), by the Assistant's first starter (assistant-core.js) and by the AI Evaluation and Guardrails
   Kit (ai-guardrails-kit.html).

   pick(catPct): the lowest skill area (ties go to the order below), and its artifact, with the reason.
   Completion: { id: { doneAt, area } } on this device (localStorage pa_artifacts_v1) and, when signed in, on the
   learner's own progress record (progress/{uid}.artifacts, written through PAAccount.saveProgress). The last
   area scores are kept on this device only (pa_last_scores_v1), so the card and the Assistant can use them. */
(function (root) {
  'use strict';

  // The seven skill areas, named as the dashboard names them but with no hyphens or dashes, for visible labels.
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

  // What to make. Toolkits and Playbook Templates are in My Toolkits (my-tools.html); the kit is a page of its own.
  var ARTIFACTS = {
    guardrails: { name: 'AI Evaluation and Guardrails Kit', kind: 'Kit', url: '/ai-guardrails-kit',
      blurb: 'Define what good looks like for an AI feature, test it on real cases, and set the guardrails before it ships.' },
    'problem-statement': { name: 'Problem statement', kind: 'Template', url: '/my-tools?new=templates&pick=problem-statement',
      blurb: 'Write the problem in one page: who has it, what it costs them and how you will know it is solved.' },
    bbp: { name: 'Build, Buy, or Partner Decision Matrix', kind: 'Toolkit', url: '/my-tools?new=bbp',
      blurb: 'Compare build, buy and partner on weighted criteria and three year cost.' },
    scorecard: { name: 'Feature Prioritization Scorecard', kind: 'Toolkit', url: '/my-tools?new=scorecard',
      blurb: 'Rank features by value, effort and risk, or by RICE.' },
    'launch-readiness-checklist': { name: 'Launch readiness checklist', kind: 'Template', url: '/my-tools?new=templates&pick=launch-readiness-checklist',
      blurb: 'Check that product, support, sales and data are ready before a release goes out.' },
    impact: { name: 'Organizational Impact Score', kind: 'Toolkit', url: '/my-tools?new=impact',
      blurb: 'Score initiatives against weighted KPIs and get a suggested action for each.' }
  };
  var AREA_ARTIFACT = { discovery: 'problem-statement', strategy: 'bbp', prioritization: 'scorecard', execution: 'launch-readiness-checklist',
    stakeholder: 'impact', aiIndividual: 'guardrails', aiOrg: 'guardrails' };

  var DONE_KEY = 'pa_artifacts_v1', SCORES_KEY = 'pa_last_scores_v1';

  function clean(pct) {
    var out = {}, any = false;
    if (!pct || typeof pct !== 'object') return null;
    ORDER.forEach(function (k) { var v = Number(pct[k]); if (isFinite(v)) { out[k] = Math.max(0, Math.min(100, Math.round(v))); any = true; } });
    return any ? out : null;
  }

  // The lowest area and its artifact. done: the completion map; a finished artifact moves to the next lowest area.
  function pick(catPct, done) {
    var pct = clean(catPct);
    if (!pct) return null;
    var areas = ORDER.filter(function (k) { return pct[k] !== undefined; }).sort(function (a, b) { return pct[a] - pct[b] || ORDER.indexOf(a) - ORDER.indexOf(b); });
    var d = done || {}, area = areas[0], i;
    for (i = 0; i < areas.length; i++) { if (!d[AREA_ARTIFACT[areas[i]]]) { area = areas[i]; break; } }
    var allDone = i === areas.length;
    var id = AREA_ARTIFACT[area], a = ARTIFACTS[id];
    return { area: area, label: AREAS[area], pct: pct[area], id: id, artifact: a, done: !!d[id], allDone: allDone,
      why: (i > 0 && !allDone ? 'Your lowest open area is ' : 'Your lowest area is ') + AREAS[area] + ' at ' + pct[area] + '%. ' +
        'The ' + a.name + ' puts it to work on your own product.' };
  }

  function readDone(raw) {
    var s = null;
    try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { s = null; }
    var out = {};
    if (s && typeof s === 'object') Object.keys(s).forEach(function (id) { if (ARTIFACTS[id] && s[id] && typeof s[id].doneAt === 'string') out[id] = { doneAt: s[id].doneAt.slice(0, 30), area: AREAS[s[id].area] ? s[id].area : '' }; });
    return out;
  }
  // The device's record and the account's, together: the earliest finish wins.
  function mergeDone(a, b) {
    var out = readDone(a);
    var o = readDone(b);
    Object.keys(o).forEach(function (id) { if (!out[id] || o[id].doneAt < out[id].doneAt) out[id] = o[id]; });
    return out;
  }
  function markDone(done, id, area, nowIso) {
    var out = readDone(done);
    if (ARTIFACTS[id] && !out[id]) out[id] = { doneAt: nowIso || new Date().toISOString(), area: AREAS[area] ? area : '' };
    return out;
  }
  // What goes on the progress record for one finished artifact (merged, so other fields are kept).
  function progressPatch(done, id) { var e = readDone(done)[id]; if (!e) return null; var p = { artifacts: {} }; p.artifacts[id] = e; return p; }

  function readScores(raw) {
    var s = null;
    try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { s = null; }
    var pct = s && clean(s.pct);
    return pct ? { pct: pct, at: typeof s.at === 'string' ? s.at.slice(0, 30) : '' } : null;
  }
  function packScores(catPct, nowIso) { var pct = clean(catPct); return pct ? { pct: pct, at: nowIso || new Date().toISOString() } : null; }

  // Visible names from the lessons, with their hyphens and dashes turned into words and commas.
  function label(s) { return String(s == null ? '' : s).replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/(\w)-(\w)/g, '$1 $2').replace(/\s-\s/g, ', '); }

  root.ArtifactCore = { AREAS: AREAS, ORDER: ORDER, ARTIFACTS: ARTIFACTS, AREA_ARTIFACT: AREA_ARTIFACT, DONE_KEY: DONE_KEY, SCORES_KEY: SCORES_KEY,
    pick: pick, readDone: readDone, mergeDone: mergeDone, markDone: markDone, progressPatch: progressPatch, readScores: readScores, packScores: packScores, label: label };
})(typeof window !== 'undefined' ? window : globalThis);
