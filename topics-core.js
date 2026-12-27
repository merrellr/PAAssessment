/* topics-core.js: the Topic and Role Matrix (topics.html) and the toolkit and topic lists the search palette
   (pa-shell.js) adds to its results. Four columns, each with topic lanes; each lane points at the assessment areas,
   courses, toolkits and pages it covers. Only links inside Learning. Pure: tests/topics-core.test.mjs checks it.
   Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var AREA = {
    discovery: 'Customer and Market Discovery', strategy: 'Product Strategy and Roadmapping', prioritization: 'Prioritization and Trade offs',
    execution: 'Execution and Delivery', stakeholder: 'Stakeholder Communication and Influence', aiIndividual: 'AI Fluency, Individual',
    aiOrg: 'AI Fluency, Organizational'
  };
  var LEVELS = ['novice', 'moderate', 'experienced', 'advanced'];
  var LEVEL_NAME = { novice: 'Limited Experience', moderate: 'Moderate Experience', experienced: 'Lots of Experience', advanced: 'Advanced Experience' };

  // Every toolkit in Learning, with where it opens (My Toolkits or its own page).
  var TOOLKITS = [
    { id: 'scorecard', t: 'Feature Prioritization Scorecard', s: 'Rank features by value, effort and risk, or by RICE', u: '/my-tools?new=scorecard' },
    { id: 'bbp', t: 'Build, Buy, or Partner Decision Matrix', s: 'Compare build, buy and partner on weighted criteria', u: '/my-tools?new=bbp' },
    { id: 'impact', t: 'Organizational Impact Score', s: 'Score initiatives against weighted KPIs', u: '/my-tools?new=impact' },
    { id: 'ai', t: 'AI Use Case Prioritization', s: 'Rank AI use cases by value and feasibility', u: '/my-tools?new=ai' },
    { id: 'ready', t: 'AI Readiness Checklist', s: 'Check data, people and process before an AI project', u: '/my-tools?new=ready' },
    { id: 'templates', t: 'Playbook Templates', s: 'Problem statements, launch checklists and more', u: '/my-tools?new=templates' },
    { id: 'guardrails', t: 'AI Evaluation and Guardrails Kit', s: 'Define good, test real cases, set guardrails', u: '/ai-guardrails-kit' }
  ];
  function toolkit(id) { return TOOLKITS.filter(function (k) { return k.id === id; })[0] || null; }

  // The four columns. Each lane: areas it draws on, toolkits that put it into practice, and other Learning pages.
  var COLUMNS = [
    { id: 'strategy', t: 'Strategy and Delivery', lanes: [
      { id: 'roadmaps', t: 'Strategy and roadmaps', s: 'Set direction and turn it into a roadmap people follow.', areas: ['strategy'], tools: ['bbp'] },
      { id: 'prioritization', t: 'Prioritization', s: 'Choose what to build and say no with reasons.', areas: ['prioritization'], tools: ['scorecard'] },
      { id: 'delivery', t: 'Execution and delivery', s: 'Ship on time and know it worked.', areas: ['execution'], tools: ['impact', 'templates'] }
    ] },
    { id: 'discovery', t: 'Discovery, Design and AI', lanes: [
      { id: 'discovery', t: 'Customer discovery', s: 'Find the real problem before you build.', areas: ['discovery'], tools: ['templates'] },
      { id: 'ai-practice', t: 'AI in your own work', s: 'Use AI well and check what it gives you.', areas: ['aiIndividual'], tools: ['ai', 'guardrails'] },
      { id: 'ai-products', t: 'AI products and teams', s: 'Bring AI into a product and a company safely.', areas: ['aiOrg'], tools: ['ready', 'guardrails'] }
    ] },
    { id: 'growth', t: 'Growth and Markets', lanes: [
      { id: 'markets', t: 'Markets and positioning', s: 'Understand the market and where you win.', areas: ['discovery', 'strategy'], tools: ['bbp'] },
      { id: 'value', t: 'Value and impact', s: 'Show what an initiative is worth to the business.', areas: ['execution', 'prioritization'], tools: ['impact', 'scorecard'] },
      { id: 'build-buy', t: 'Build, buy or partner', s: 'Weigh the options and their three year cost.', areas: ['strategy'], tools: ['bbp'] }
    ] },
    { id: 'careers', t: 'Careers and Leadership', lanes: [
      { id: 'influence', t: 'Influence and communication', s: 'Bring stakeholders with you.', areas: ['stakeholder'], tools: ['impact'],
        pages: [{ t: 'DISC Work Styles', u: '/work-styles' }] },
      { id: 'growth-path', t: 'Your growth path', s: 'Know your level and what to work on next.', areas: ['stakeholder', 'strategy'], tools: [],
        pages: [{ t: 'Competency check', u: '/check' }, { t: 'The training framework', u: '/framework' }, { t: 'My Learning', u: '/my-learning' }] },
      { id: 'coaching', t: 'Coaching and practice', s: 'Rehearse hard conversations and decisions.', areas: ['stakeholder'], tools: [],
        pages: [{ t: 'Practice with Compass', u: '/practice' }, { t: 'Talk to Compass Coach', u: '/coach' }] }
    ] }
  ];

  /** The course level from an assessment tier name ('Lots of Experience' → experienced); novice when unknown. */
  function levelOf(tier) {
    var t = String(tier || '').toLowerCase();
    if (/advanced/.test(t)) return 'advanced';
    if (/lots/.test(t)) return 'experienced';
    if (/moderate/.test(t)) return 'moderate';
    return 'novice';
  }
  function courseUrl(area, level) { return '/lesson?course=' + area + '-' + (LEVELS.indexOf(level) > -1 ? level : 'novice') + '&lesson=1'; }

  /** A lane's links, in order: assessment areas, courses at the learner's level, toolkits, pages. */
  function laneLinks(lane, level) {
    var out = [];
    lane.areas.forEach(function (a) { out.push({ kind: 'Assessment area', t: AREA[a], u: '/framework#' + a, area: a }); });
    lane.areas.forEach(function (a) { out.push({ kind: 'Course', t: AREA[a] + ', ' + LEVEL_NAME[level || 'novice'], u: courseUrl(a, level), area: a }); });
    lane.tools.forEach(function (id) { var k = toolkit(id); if (k) out.push({ kind: 'Toolkit', t: k.t, u: k.u, tool: id }); });
    (lane.pages || []).forEach(function (p) { out.push({ kind: 'Page', t: p.t, u: p.u }); });
    return out;
  }
  function lanes() { var out = []; COLUMNS.forEach(function (c) { c.lanes.forEach(function (l) { out.push(Object.assign({ col: c.id, colT: c.t }, l)); }); }); return out; }
  function words(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(function (w) { return w.length > 1; }); }
  /** Lanes whose title, blurb, areas or toolkits hold every word of q, optionally only those covering one area. */
  function filter(q, area) {
    var ws = words(q);
    return lanes().filter(function (l) {
      if (area && l.areas.indexOf(area) < 0) return false;
      if (!ws.length) return true;
      var hay = (l.t + ' ' + l.s + ' ' + l.colT + ' ' + l.areas.map(function (a) { return AREA[a]; }).join(' ') + ' ' +
        l.tools.map(function (id) { var k = toolkit(id); return k ? k.t : ''; }).join(' ')).toLowerCase();
      return ws.every(function (w) { return hay.indexOf(w) > -1; });
    });
  }
  /** Palette rows: { g, t, sub, u } for the toolkits and the topic lanes. */
  function paletteRows() {
    return TOOLKITS.map(function (k) { return { g: 'Toolkits', t: k.t, sub: k.s, u: k.u }; })
      .concat(lanes().map(function (l) { return { g: 'Topics', t: l.t, sub: l.colT, u: '/topics#' + l.id }; }));
  }

  root.TopicsCore = { AREA: AREA, LEVELS: LEVELS, LEVEL_NAME: LEVEL_NAME, TOOLKITS: TOOLKITS, COLUMNS: COLUMNS, toolkit: toolkit,
    levelOf: levelOf, courseUrl: courseUrl, laneLinks: laneLinks, lanes: lanes, filter: filter, paletteRows: paletteRows };
})(typeof window !== 'undefined' ? window : globalThis);
