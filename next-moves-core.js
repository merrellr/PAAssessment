/* next-moves-core.js: Recommended Next Moves, the bridge from a skill gap to something to do this week. For each of a
   learner's two lowest skill areas: one live interactive tool to run (My Toolkits, my-tools.html), one AI Plugin Pack
   or starter kit to download (downloads-core.js) and one starter prompt that waits in Compass. Pure, no DOM:
   next-moves-ui.js draws the section on the skill check results; compass-ui.js reads starter() for /compass?prompt=<id>,
   so a starter saved in the Saved Library still opens; tests/next-moves-core.test.mjs checks the mapping.

   Visible words use no hyphens or dashes. Nothing here reads or sends what people type. */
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

  // The live tools in My Toolkits (saved-tools-core.js TOOLS); each opens a new copy to work on.
  var TOOLS = {
    scorecard: { name: 'Feature Prioritization Scorecard', url: '/my-tools?new=scorecard', blurb: 'Rank this quarter\u2019s features by value, effort and risk, or by RICE.' },
    bbp: { name: 'Build, Buy, or Partner Decision Matrix', url: '/my-tools?new=bbp', blurb: 'Compare build, buy and partner for one real decision on weighted criteria and cost.' },
    impact: { name: 'Organizational Impact Score', url: '/my-tools?new=impact', blurb: 'Score your initiatives against the KPIs leaders care about and get an action for each.' },
    ai: { name: 'AI Use Case Prioritization', url: '/my-tools?new=ai', blurb: 'Sort your AI ideas into quick wins and bets, and pick a first pilot.' },
    ready: { name: 'AI Readiness Checklist', url: '/my-tools?new=ready', blurb: 'Check whether your team, data, tools and guardrails are ready, and get three next moves.' },
    problem: { name: 'Problem statement', url: '/my-tools?new=templates&pick=problem-statement', blurb: 'Write one real problem in a page: who has it, what it costs and how you will know it is solved.' },
    launch: { name: 'Launch readiness checklist', url: '/my-tools?new=templates&pick=launch-readiness-checklist', blurb: 'Check that product, support, sales and data are ready before your next release.' }
  };

  /* Each area: the tool, then the packs in order of fit (the second lowest area takes its next pack when the first
     is already recommended), then the Compass starter. Pack ids are downloads-core.js PACKS and KITS. */
  var MOVES = {
    discovery: { tool: 'problem', packs: ['pack_feedback_intel', 'pack_ai_prd'],
      starter: 'Coach me through one customer discovery move this week. Ask me about my product and the assumption I am least sure of, then help me plan three customer conversations and what I want to learn from each.' },
    strategy: { tool: 'bbp', packs: ['pack_portfolio_roi', 'pack_ai_prd'],
      starter: 'Help me tighten my product strategy this week. Ask me for my goals and my current roadmap themes, then show me which themes do not serve a goal and what to cut or reframe.' },
    prioritization: { tool: 'scorecard', packs: ['pack_portfolio_roi', 'pack_ai_prd'],
      starter: 'Help me make one hard prioritization call this week. Ask me for the options and my criteria, score them with me, and write the short note that explains what we will not do and why.' },
    execution: { tool: 'launch', packs: ['pack_ai_prd', 'pack_portfolio_roi'],
      starter: 'Help me get my next release out cleanly. Ask me what is shipping and when, then check readiness across product, support, sales and data, and list the three risks to close first.' },
    stakeholder: { tool: 'impact', packs: ['pack_portfolio_roi', 'pack_feedback_intel'],
      starter: 'Help me prepare one stakeholder update this week. Ask me who it is for and what I need from them, then draft a one page update with the decision I am asking for.' },
    aiIndividual: { tool: 'ai', packs: ['pack_ai_prd', 'pack_feedback_intel'],
      starter: 'Help me find one place AI can save me real time this week. Ask me about my weekly work, pick the best candidate, and give me a prompt to try plus how to check its output.' },
    aiOrg: { tool: 'ready', packs: ['pack_ai_prd', 'kit_regulated_ai'],
      starter: 'Help me set one AI guardrail for my team this week. Ask me what AI we use and on what data, then draft a short guardrail with an owner and how we will check it is followed.' }
  };

  function starterId(area) { return 'nm_' + String(area).toLowerCase(); }
  /** The Compass starter for /compass?prompt=nm_<area>, or null. */
  function starter(id) {
    var area = ORDER.filter(function (a) { return starterId(a) === id; })[0];
    return area ? { id: id, area: area, run: MOVES[area].starter.slice(0, 400) } : null;
  }

  function clean(pct) {
    if (!pct || typeof pct !== 'object') return null;
    var out = {}, n = 0;
    ORDER.forEach(function (k) { var v = Number(pct[k]); if (pct[k] !== null && pct[k] !== '' && isFinite(v)) { out[k] = Math.max(0, Math.min(100, Math.round(v))); n++; } });
    return n >= 2 ? out : null;
  }
  /** Areas lowest first; ties keep the area order. */
  function lowest(catPct) {
    var pct = clean(catPct);
    if (!pct) return [];
    return ORDER.filter(function (k) { return k in pct; }).sort(function (a, b) { return pct[a] - pct[b] || ORDER.indexOf(a) - ORDER.indexOf(b); });
  }

  /** The two moves: [{ area, label, pct, tool: { id, name, url, blurb }, pack: id, starter: { id, run } }].
      packOk(id) says whether a pack can be offered (it exists and downloads are on); the next pack is tried if not. */
  function nextMoves(catPct, packOk) {
    var pct = clean(catPct), lo = lowest(catPct).slice(0, 2), used = {}, ok = packOk || function () { return true; };
    return lo.map(function (area) {
      var m = MOVES[area], pack = m.packs.filter(function (p) { return !used[p] && ok(p); })[0] || m.packs.filter(ok)[0] || null;
      if (pack) used[pack] = true;
      var t = TOOLS[m.tool];
      return { area: area, label: AREAS[area], pct: pct[area], tool: { id: m.tool, name: t.name, url: t.url, blurb: t.blurb }, pack: pack,
        starter: { id: starterId(area), run: m.starter } };
    });
  }

  /** Save button data (saved-ui.js) for a move's tool and starter. Packs use DownloadsCore.saveData. */
  function saveTool(move) { return { type: 'toolkit', ref: 'move_' + move.tool.id, title: move.tool.name, url: move.tool.url, note: 'Next move for ' + move.label }; }
  function saveStarter(move) { return { type: 'template', ref: move.starter.id, title: 'Compass starter: ' + move.label, url: '/compass?prompt=' + move.starter.id, note: 'Compass starter' }; }

  var TEXT = {
    title: 'Recommended next moves',
    intro: 'Your two lowest areas, each with one tool to run this week, one AI Plugin Pack to download and one prompt ready in Compass.',
    tool: 'Run this week',
    pack: 'Download',
    starter: 'Ask Compass',
    open: 'Open the tool',
    tryCompass: 'Try in Compass',
    getPack: 'See the pack',
    signedOutStarter: 'Compass opens as a preview. Sign in to send the prompt.'
  };

  var api = { AREAS: AREAS, ORDER: ORDER, TOOLS: TOOLS, MOVES: MOVES, TEXT: TEXT, lowest: lowest, nextMoves: nextMoves, starter: starter, starterId: starterId,
    saveTool: saveTool, saveStarter: saveStarter };
  root.NextMovesCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
