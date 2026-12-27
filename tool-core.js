/* Pure logic for the tool roadmap (tool-requests.html for the public, owner-tools.html
   for the owner). No Firebase and no page code, so it can be tested on its own
   (tests/tool-core.test.mjs).

   How voting is stored (see firestore.rules):
     tools/{toolId}        one document per tool, including its public vote count
     toolVotes/{uid_toolId} one document per person per tool they voted for
     toolSuggestions/{uid}  at most one suggestion per person, reviewed by the owner */
(function (root) {
  'use strict';

  const MAX_VOTES = 3;                                   // a person can back up to 3 tools, one vote each
  const STATUSES = ['considering', 'planned', 'in_progress', 'released'];
  const VOTABLE = ['considering', 'planned', 'in_progress'];
  const STATUS_LABELS = { considering: 'Under consideration', planned: 'Planned', in_progress: 'In progress', released: 'Released' };

  // The list the owner can add with one click (only the missing ones are added). The first ten are the original
  // starting set; the rest are the next ideas.
  const STARTER_TOOLS = [
    { id: 'feature-prioritization-scorecard', title: 'Feature Prioritization Scorecard', category: 'Prioritization', status: 'planned',
      description: 'Score and rank features against criteria you choose, so the tradeoffs are visible and easy to defend.' },
    { id: 'product-strategy-one-pager', title: 'Product Strategy One Pager', category: 'Strategy', status: 'planned',
      description: 'A single page that states who you serve, where you will win, and what you will not do.' },
    { id: 'ai-use-case-prioritization', title: 'AI Use Case Prioritization', category: 'AI Fluency', status: 'planned',
      description: 'Compare AI ideas by value, feasibility and risk to pick the few worth building.' },
    { id: 'customer-interview-guide', title: 'Customer Interview Guide', category: 'Discovery', status: 'considering',
      description: 'Question sets and a note template for discovery interviews that surface real problems.' },
    { id: 'competitive-analysis-matrix', title: 'Competitive Analysis Matrix', category: 'Discovery', status: 'considering',
      description: 'Compare alternatives on the dimensions customers care about and spot open positions.' },
    { id: 'stakeholder-map', title: 'Stakeholder Map', category: 'Stakeholders', status: 'considering',
      description: 'Map who has influence and interest, and plan how to bring each person along.' },
    { id: 'go-to-market-launch-checklist', title: 'Go to Market Launch Checklist', category: 'Execution', status: 'considering',
      description: 'A readiness checklist across product, sales, support and marketing before you ship.' },
    { id: 'product-metrics-tree', title: 'Product Metrics Tree', category: 'Execution', status: 'considering',
      description: 'Break one north star metric into the inputs your team can actually influence.' },
    { id: 'ai-readiness-checklist', title: 'AI Readiness Checklist', category: 'AI Fluency', status: 'considering',
      description: 'Assess whether your team, data and processes are ready for AI work.' },
    { id: 'okr-builder', title: 'OKR Builder', category: 'Strategy', status: 'considering',
      description: 'Draft objectives and measurable key results, and check them against common pitfalls.' },
    // Added November 2026: the next ideas, from the Product+ articles. "Add the missing starting tools" adds them.
    { id: 'experiment-brief-builder', title: 'Experiment Brief Builder', category: 'Discovery', status: 'planned',
      description: 'Turn a hypothesis into a one page test plan: primary and guardrail metrics, variants, sample size and a checklist to run before launch.' },
    { id: 'ai-agent-squad-planner', title: 'AI Agent Squad Planner', category: 'AI Fluency', status: 'planned',
      description: 'Design a squad of AI agents for one workflow: each role, its inputs and outputs, the handoffs, and which agent to build first.' },
    { id: 'ai-pilot-plan', title: 'AI Pilot Plan and Scorecard', category: 'AI Fluency', status: 'planned',
      description: 'Scope a four to six week AI pilot with one team and one number to judge it by, then decide: expand, fix or stop.' },
    { id: 'discovery-synthesis-board', title: 'Discovery Synthesis Board', category: 'Discovery', status: 'considering',
      description: 'Group interview notes and feedback into themes, keep the customer\'s own words, and rank problems by how often and how much they hurt.' },
    { id: 'now-next-later-roadmap', title: 'Now, Next, Later Roadmap', category: 'Strategy', status: 'considering',
      description: 'A roadmap built on themes, tied to business objectives, without dates you can\'t keep, ready to share with stakeholders.' },
    // Renamed December 2026 to the Pricing and Packaging Canvas (same id, so its votes carry over and no second card appears)
    { id: 'pricing-packaging-worksheet', title: 'Pricing and Packaging Canvas', category: 'Strategy', status: 'considering',
      description: 'Set the value metric, the tiers and the fences between them, and list the willingness to pay assumptions you still need to test.' },
    { id: 'one-page-prd', title: 'One Page PRD', category: 'Execution', status: 'considering',
      description: 'A short product requirements doc: the problem, who it is for, what success looks like, scope and open questions.' },
    { id: 'accessibility-quick-wins', title: 'Accessibility Quick Wins Checklist', category: 'Execution', status: 'considering',
      description: 'The accessibility features you can switch on today, and a short plan to find and fix the friction in your own product.' },
    { id: 'stakeholder-update-builder', title: 'Stakeholder Update Builder', category: 'Stakeholders', status: 'considering',
      description: 'Write the weekly or monthly update in a consistent shape: progress, decisions needed, risks and what is next, tailored to each audience.' },
    // Already live on www: added as Released, with their links.
    { id: 'build-buy-partner-decision-matrix', title: 'Build, Buy, or Partner Decision Matrix', category: 'Strategy', status: 'released',
      launchUrl: 'https://www.productadvisory.co/build-buy-partner',
      description: 'Score building, buying or partnering against ten criteria, compare the real three year cost, and record the decision.' },
    { id: 'organizational-impact-score', title: 'Organizational Impact Score', category: 'Prioritization', status: 'released',
      launchUrl: 'https://www.productadvisory.co/impact-score',
      description: 'Rate initiatives against the KPIs you already track, adjust for confidence, and get a next action for each.' },
    { id: 'pm-ai-workflow-audit', title: 'PM Workflow AI Audit', category: 'Prioritization', status: 'considering',
      description: 'List your recurring rituals, score each on frequency, time cost, risk and leverage, and find the first one worth automating.' },
    // Added December 2026: AI Plugin Packs, templates and canvases, and study utilities. None repeats a tool that is live
    // or coming soon on www.productadvisory.co/toolkits (LIVE_AND_QUEUED below; tests/tool-core.test.mjs checks it).
    { id: 'ai-pack-feedback-intelligence', title: 'Clinical and Customer Feedback Intelligence', category: 'AI Plugin Pack', status: 'considering',
      description: 'An AI Plugin Pack for Claude and Compass: weekly feedback briefings, risk alerts and launch audits, with notes on masking HIPAA and PCI data in the browser first.' },
    { id: 'ai-pack-prd-guardrails', title: 'AI PRD and Guardrail Builder', category: 'AI Plugin Pack', status: 'considering',
      description: 'An AI Plugin Pack for Claude and Compass that drafts a PRD together with its risk register, eval criteria and fallback states.' },
    { id: 'ai-pack-portfolio-roi', title: 'Executive Portfolio Health and ROI Pack', category: 'AI Plugin Pack', status: 'considering',
      description: 'An AI Plugin Pack for Claude and Compass: portfolio health checks ready for the board, and an ROI scorecard for each initiative.' },
    { id: 'ai-product-strategy-canvas', title: 'AI Product Strategy Canvas', category: 'Strategy', status: 'considering',
      description: 'Frame the problem, the data moat, the model risk and the success metrics for an AI product on one canvas.' },
    { id: 'product-vision-board', title: 'Product Vision Board', category: 'Strategy', status: 'considering',
      description: 'State the vision with its target group, their needs, the value you deliver and the business goals behind it.' },
    { id: 'opportunity-solution-tree', title: 'Opportunity Solution Tree', category: 'Discovery', status: 'considering',
      description: 'Link one outcome to the opportunities behind it, the solutions worth trying and the experiments that test them.' },
    { id: 'ai-user-flow-oversight-map', title: 'AI User Flow and Human Oversight Map', category: 'AI Fluency', status: 'considering',
      description: 'Map where the AI acts and where a person checks: confidence thresholds, overrides and what happens when it fails.' },
    { id: 'growth-metrics-cheat-sheet', title: 'Product Growth Metrics Cheat Sheet', category: 'Growth', status: 'considering',
      description: 'The retention and growth loop measures to track, with a definition and the telemetry each one needs.' },
    { id: 'ai-eval-prompt-test-sheet', title: 'AI Eval and Prompt Test Sheet', category: 'AI Fluency', status: 'considering',
      description: 'Test cases, scoring rubrics and regression checks for a prompt, so you can tell whether a change made it better.' },
    { id: 'exec-interview-prep-90-days', title: 'Executive Product Interview Prep Kit and First 90 Days Plan', category: 'Careers', status: 'considering',
      description: 'Prepare stories and answers for a senior product interview, then plan what you listen for, learn and deliver in your first 90 days.' },
    { id: 'study-guide-builder', title: 'Study Guide Builder', category: 'Study', status: 'considering',
      description: 'Turn a topic into a reading and practice checklist, paired with an AI prompt that quizzes you on it.' },
    { id: 'product-discovery-workspace', title: 'Product Discovery Workspace', category: 'Discovery', status: 'considering',
      description: 'A hypothesis log linked to your interview synthesis, so every assumption shows the evidence for and against it.' }
  ];

  /* Hybrid export metadata for every roadmap entry, kept the same on the voting card, in the Saved Library and in
     Ctrl K search. topicLane is a Topic Matrix column id (topics-core.js COLUMNS). preferredFormat is "md" (Markdown)
     or "csvPrimary" (CSV first, with Copy as Markdown). */
  const LANES = ['strategy', 'discovery', 'growth', 'careers'];
  const LANE_LABELS = { strategy: 'Strategy and Delivery', discovery: 'Discovery, Design and AI', growth: 'Growth and Markets', careers: 'Careers and Leadership' };
  const FORMATS = ['md', 'csvPrimary'];
  const FORMAT_LABELS = { md: 'Markdown', csvPrimary: 'CSV with Copy as Markdown' };
  const META = {
    'feature-prioritization-scorecard': ['strategy', 'csvPrimary'], 'product-strategy-one-pager': ['strategy', 'md'],
    'ai-use-case-prioritization': ['discovery', 'csvPrimary'], 'customer-interview-guide': ['discovery', 'md'],
    'competitive-analysis-matrix': ['growth', 'csvPrimary'], 'stakeholder-map': ['careers', 'md'],
    'go-to-market-launch-checklist': ['growth', 'md'], 'product-metrics-tree': ['growth', 'md'],
    'ai-readiness-checklist': ['discovery', 'csvPrimary'], 'okr-builder': ['strategy', 'md'],
    'experiment-brief-builder': ['discovery', 'md'], 'ai-agent-squad-planner': ['discovery', 'md'],
    'ai-pilot-plan': ['discovery', 'csvPrimary'], 'discovery-synthesis-board': ['discovery', 'md'],
    'now-next-later-roadmap': ['strategy', 'md'], 'pricing-packaging-worksheet': ['growth', 'md'],
    'one-page-prd': ['strategy', 'md'], 'accessibility-quick-wins': ['discovery', 'md'],
    'stakeholder-update-builder': ['careers', 'md'], 'build-buy-partner-decision-matrix': ['strategy', 'csvPrimary'],
    'organizational-impact-score': ['strategy', 'csvPrimary'], 'pm-ai-workflow-audit': ['strategy', 'csvPrimary'],
    'ai-pack-feedback-intelligence': ['discovery', 'md'], 'ai-pack-prd-guardrails': ['discovery', 'md'],
    'ai-pack-portfolio-roi': ['strategy', 'md'], 'ai-product-strategy-canvas': ['strategy', 'md'],
    'product-vision-board': ['strategy', 'md'], 'opportunity-solution-tree': ['discovery', 'md'],
    'ai-user-flow-oversight-map': ['discovery', 'md'], 'growth-metrics-cheat-sheet': ['growth', 'csvPrimary'],
    'ai-eval-prompt-test-sheet': ['discovery', 'csvPrimary'], 'exec-interview-prep-90-days': ['careers', 'md'],
    'study-guide-builder': ['careers', 'md'], 'product-discovery-workspace': ['discovery', 'csvPrimary']
  };
  STARTER_TOOLS.forEach(t => { const m = META[t.id]; if (m) { t.topicLane = m[0]; t.preferredFormat = m[1]; } });

  // Entries that already have a free version in Learning's template catalog (downloads-core.js): the card links to it.
  const LEARNING_LINKS = {
    'ai-pack-feedback-intelligence': '/templates#pack_feedback_intel', 'ai-pack-prd-guardrails': '/templates#pack_ai_prd',
    'ai-pack-portfolio-roi': '/templates#pack_portfolio_roi', 'opportunity-solution-tree': '/templates#opportunity_tree',
    'ai-user-flow-oversight-map': '/templates#ai_oversight_map', 'growth-metrics-cheat-sheet': '/templates#growth_metrics',
    'ai-eval-prompt-test-sheet': '/templates#prompt_eval_sheet', 'exec-interview-prep-90-days': '/templates#exec_interview_prep'
  };

  // What www.productadvisory.co/toolkits shows as live or coming soon (checked 27 December 2026). New roadmap entries
  // must not repeat these.
  const LIVE_AND_QUEUED = ['Feature Prioritization Scorecard', 'AI Use Case Prioritization', 'AI Readiness Checklist',
    'Playbook Templates', 'Build, Buy, or Partner Decision Matrix', 'Organizational Impact Score', 'Guides',
    'Product Strategy One Pager', 'Customer Interview Guide', 'Competitive Analysis Matrix', 'Go to Market Launch Checklist',
    'Product Metrics Tree', 'Stakeholder Map'];

  // A title reduced to its words, for duplicate checks ("Go-to-Market" and "Go to Market" match).
  function titleKey(t) { return String(t || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function laneOf(tool) { return LANES.indexOf(tool && tool.topicLane) > -1 ? tool.topicLane : ((META[tool && tool.id] || [])[0] || ''); }
  function formatOf(tool) { return FORMATS.indexOf(tool && tool.preferredFormat) > -1 ? tool.preferredFormat : ((META[tool && tool.id] || [])[1] || ''); }
  function learningUrl(tool) { return LEARNING_LINKS[tool && tool.id] || ''; }
  function toolUrl(id) { return '/tool-requests?tool=' + encodeURIComponent(id); }

  // A Saved Library item for a roadmap entry (saved-core.js type "toolkit").
  function saveItem(tool) {
    const lane = LANE_LABELS[laneOf(tool)], fmt = FORMAT_LABELS[formatOf(tool)];
    return { type: 'toolkit', ref: 'roadmap_' + String(tool.id).replace(/-/g, '_').slice(0, 60), title: tool.title, url: toolUrl(tool.id),
      note: ['Tool Roadmap', lane, fmt].filter(Boolean).join(', ') };
  }
  /* Changes that bring tools already in the database in line with this catalog, for the owner's one click update:
     wording with a hyphen or dash takes the catalog wording, a missing lane or format is filled in, and the renamed
     entry (pricing-packaging-worksheet) takes its new name. An entry whose catalog lane changed (MOVED) moves only
     while it still has the old lane, so a lane the owner picked by hand stays. The owner's own edits are kept otherwise. */
  const MOVED = { 'opportunity-solution-tree': 'strategy' };
  const RENAMED = { 'pricing-packaging-worksheet': ['Pricing & Packaging Worksheet', 'Pricing and Packaging Worksheet'] };
  const DASH = /[\-\u2010-\u2015\u2212]/;
  function catalogUpdates(tools) {
    const out = [];
    (tools || []).forEach(t => {
      const c = STARTER_TOOLS.filter(x => x.id === t.id)[0];
      if (!c) return;
      const f = {};
      if (DASH.test(t.title || '') || (RENAMED[t.id] || []).indexOf(t.title) > -1) f.title = c.title;
      if (DASH.test(t.description || '') || (RENAMED[t.id] || []).indexOf(t.title) > -1) f.description = c.description;
      if (LANES.indexOf(t.topicLane) === -1 || (MOVED[t.id] && t.topicLane === MOVED[t.id])) f.topicLane = c.topicLane;
      if (FORMATS.indexOf(t.preferredFormat) === -1) f.preferredFormat = c.preferredFormat;
      if (Object.keys(f).length) out.push({ id: t.id, fields: f });
    });
    return out;
  }

  // Rows for the Ctrl K palette. An entry with a Learning version is left out, since the template row already covers it.
  function paletteRows(tools) {
    return (tools || STARTER_TOOLS).filter(t => t.status !== 'released' && !learningUrl(t)).map(t => ({
      g: 'Tool Roadmap', t: t.title, sub: [STATUS_LABELS[t.status], LANE_LABELS[laneOf(t)]].filter(Boolean).join(', '), u: toolUrl(t.id)
    }));
  }

  function voteId(uid, toolId) { return uid + '_' + toolId; }

  // Most votes first; ties keep the owner's own order. Released tools go last.
  // { blind: true } ignores the votes (the owner's order only), so the order does not give the totals away
  // to someone who has not voted yet.
  function sortTools(tools, opts) {
    const blind = !!(opts && opts.blind);
    return tools.slice().sort((a, b) => {
      const ra = a.status === 'released' ? 1 : 0, rb = b.status === 'released' ? 1 : 0;
      return (ra - rb) || (blind ? 0 : ((b.voteCount || 0) - (a.voteCount || 0))) || ((a.order || 0) - (b.order || 0)) || String(a.title).localeCompare(String(b.title));
    });
  }

  // myVotes: the toolIds this person has voted for.
  function votesLeft(myVotes) { return Math.max(0, MAX_VOTES - myVotes.length); }

  // Why a person cannot vote for a tool right now, or null if they can.
  function voteBlocker(tool, myVotes, verified) {
    if (!verified) return 'verify';
    if (myVotes.indexOf(tool.id) !== -1) return 'voted';
    if (VOTABLE.indexOf(tool.status) === -1) return 'closed';
    if (myVotes.length >= MAX_VOTES) return 'full';
    return null;
  }

  function buildVote(user, toolId, notify) {
    return { uid: user.uid, toolId: toolId, email: String(user.email || '').toLowerCase(), notify: !!notify };
  }

  function validateTool(f) {
    const errors = {};
    const title = String(f.title || '').trim();
    if (!title) errors.title = 'Enter a name for the tool.';
    else if (title.length > 80) errors.title = 'Keep the name under 80 characters.';
    if (String(f.description || '').trim().length > 240) errors.description = 'Keep the description under 240 characters.';
    if (String(f.category || '').trim().length > 40) errors.category = 'Keep the category under 40 characters.';
    if (STATUSES.indexOf(f.status) === -1) errors.status = 'Choose a status.';
    const url = String(f.launchUrl || '').trim();
    if (url && (!/^https:\/\//i.test(url) || url.length > 300)) errors.launchUrl = 'The link must start with https:// and be under 300 characters.';
    if (f.status === 'released' && !url) errors.launchUrl = 'Add the link to the released tool so voters can find it.';
    if (/[\-\u2010-\u2015\u2212]/.test(title)) errors.title = errors.title || 'Use no hyphens or dashes in the name.';
    if (/[\-\u2010-\u2015\u2212]/.test(String(f.description || ''))) errors.description = errors.description || 'Use no hyphens or dashes in the description.';
    if (f.topicLane && LANES.indexOf(f.topicLane) === -1) errors.topicLane = 'Choose a topic lane.';
    if (f.preferredFormat && FORMATS.indexOf(f.preferredFormat) === -1) errors.preferredFormat = 'Choose a format.';
    const order = Number(f.order);
    if (String(f.order).trim() !== '' && (!Number.isInteger(order) || order < 0 || order > 10000)) errors.order = 'Order must be a whole number from 0 to 10,000.';
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function buildToolFields(f) {
    const out = {
      title: String(f.title).trim(),
      description: String(f.description || '').trim(),
      category: String(f.category || '').trim(),
      status: f.status,
      order: String(f.order).trim() === '' ? 0 : Number(f.order)
    };
    const url = String(f.launchUrl || '').trim();
    if (url) out.launchUrl = url;
    if (LANES.indexOf(f.topicLane) > -1) out.topicLane = f.topicLane;
    if (FORMATS.indexOf(f.preferredFormat) > -1) out.preferredFormat = f.preferredFormat;
    return out;
  }

  // A tool id for something the owner types in by hand.
  function slugify(title) {
    const s = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return s || 'tool';
  }

  function validateSuggestion(text) {
    const s = String(text || '').trim();
    if (s.length < 5) return { ok: false, error: 'Tell us a little more: at least a few words.' };
    if (s.length > 300) return { ok: false, error: 'Please keep it under 300 characters.' };
    return { ok: true, text: s };
  }

  // People who asked to be emailed when a tool launches. votes are toolVotes documents.
  function notifyList(votes, toolId) {
    const seen = {};
    const out = [];
    votes.forEach(v => {
      if (v.toolId !== toolId || !v.notify || !v.email || seen[v.email]) return;
      seen[v.email] = true;
      out.push(v.email);
    });
    return out.sort();
  }

  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function buildNotifyCsv(tools, votes) {
    const lines = [['Tool', 'Status', 'Email'].map(csvCell).join(',')];
    tools.forEach(t => notifyList(votes, t.id).forEach(e => lines.push([t.title, STATUS_LABELS[t.status] || t.status, e].map(csvCell).join(','))));
    return lines.join('\r\n');
  }

  // Counts the real votes behind each tool, for the owner's "Recount" repair.
  function countVotes(votes) {
    const counts = {};
    votes.forEach(v => { counts[v.toolId] = (counts[v.toolId] || 0) + 1; });
    return counts;
  }

  root.ToolCore = {
    MAX_VOTES, STATUSES, VOTABLE, STATUS_LABELS, STARTER_TOOLS,
    voteId, sortTools, votesLeft, voteBlocker, buildVote, validateTool, buildToolFields, slugify,
    validateSuggestion, notifyList, buildNotifyCsv, countVotes, csvCell,
    LANES, LANE_LABELS, FORMATS, FORMAT_LABELS, LIVE_AND_QUEUED, titleKey, laneOf, formatOf, learningUrl, toolUrl, saveItem, paletteRows, catalogUpdates
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
