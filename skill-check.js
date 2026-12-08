/* ================================================================
   Skill Check: the question set, Compass's lines, the follow-ups and
   the results logic. Pure, no page code, so it is tested on its own
   (tests/skill-check.test.mjs). index.html draws the screens.

   VERSIONING: every saved and logged result carries
   questionSetVersion. Change QUESTION_SET_VERSION whenever a question
   or its points change, so history, the dashboard and reports keep
   the versions apart. Results saved before versioning count as "v1".
   ================================================================ */
(function (root) {
  'use strict';

  const QUESTION_SET_VERSION = '2026-12';
  const LEGACY_VERSION = 'v1';

  /* Benchmarks ("PMs at companies your size"). A size band shows a peer
     figure only once it has at least BENCHMARK_MIN_SAMPLE results (the
     Apps Script doesn't send smaller bands at all). Set to false to hide them. */
  const SHOW_BENCHMARKS = true;
  const BENCHMARK_MIN_SAMPLE = 30;

  /* ---------------------------------------------- EASY-EDIT: ABOUT YOU
     Three unscored questions before the skill questions. */
  const PROFILE = [
    { id: 'role', short: 'Role', text: 'First, what best describes your role?',
      options: ['Product manager', 'Senior or lead PM', 'Head of product or VP', 'Founder or GM', 'Moving into product'],
      react: 'Thanks. I\'ll match the examples to that.' },
    { id: 'companySize', short: 'Company size', text: 'Roughly how many people work at your company?',
      options: ['Under 50', '50 to 250', '250 to 1,000', 'More than 1,000'],
      react: 'Thanks, that helps tailor your plan.' },
    { id: 'toolFit', short: 'Tool fit', text: 'How well do your current tools (roadmap, analytics, AI) fit how you actually work?',
      options: ['They fit well', 'Some workarounds', 'Lots of spreadsheets and side tools', 'We have outgrown them'],
      react: 'Noted. It won\'t change your score, but it shapes the plan.' }
  ];

  /* ---------------------------------------------- EASY-EDIT: QUESTIONS
     cat matches a key in CATEGORIES (index.html). Points 0 to 3.
     notSure: true marks the "Not sure" answer (0 points, flagged).
     react: [what Compass says after a low answer, after a high one]. */
  const NOT_SURE = { text: 'Not sure', points: 0, notSure: true };
  const QUESTIONS = [
    { id: 'd1', cat: 'discovery', short: 'Last customer talk', text: 'When did you last talk to a customer or user directly?',
      options: [{ text: 'This week', points: 3 }, { text: 'This month', points: 2 }, { text: 'This quarter', points: 1 }, { text: 'I can\'t remember', points: 0 }],
      react: ['That\'s honest, and very common. Many PMs get pulled away from customers.', 'Recent customer contact is one of the strongest habits a PM can have.'] },
    { id: 'd2', cat: 'discovery', short: 'Evidence before build', text: 'Before your last feature went into build, what evidence did you have that it was worth building?',
      options: [{ text: 'Mostly a stakeholder asked for it', points: 0 }, { text: 'Some anecdotes or support tickets', points: 1 }, { text: 'Interviews or data pointing to the problem', points: 2 }, { text: 'A tested prototype or experiment result', points: 3 }],
      react: ['Stakeholder-driven builds are where most teams start.', 'That\'s solid evidence. Few teams test before building.'] },
    { id: 's1', cat: 'strategy', short: 'Shared strategy', text: 'If someone on your team were asked what your product strategy is, what would they say?',
      options: [{ text: 'They\'d describe the backlog', points: 0 }, { text: 'It depends who you ask', points: 1 }, { text: 'Roughly the same goals', points: 2 }, { text: 'The same goals, and how we\'ll measure them', points: 3 }, NOT_SURE],
      react: ['A strategy only some people can repeat is the usual starting point.', 'A strategy people can repeat is rarer than you\'d think.'] },
    { id: 's2', cat: 'strategy', short: 'Roadmap today', text: 'What is on your roadmap right now?',
      options: [{ text: 'We don\'t keep a roadmap', points: 0 }, { text: 'Features with dates', points: 1 }, { text: 'Problems or outcomes, plus some features', points: 2 }, { text: 'Outcomes tied to business goals, reviewed monthly', points: 3 }],
      react: ['Feature-and-date roadmaps are where most teams sit.', 'Outcome roadmaps make trade-offs much easier to defend.'] },
    { id: 'p1', cat: 'prioritization', short: 'Tie-breaker', text: 'Two important requests compete for the same sprint. What usually decides it?',
      help: 'RICE scores an idea by Reach, Impact, Confidence and Effort, so ideas can be compared on one scale.',
      options: [{ text: 'Whoever is loudest or most senior', points: 0 }, { text: 'My judgment, case by case', points: 1 }, { text: 'A shared framework, such as RICE', points: 2 }, { text: 'A framework the org agreed on, with the trade-off written down', points: 3 }],
      react: ['Deciding case by case is where most PMs start.', 'Writing down the trade-off is what makes a framework stick.'] },
    { id: 'p2', cat: 'prioritization', short: 'Requests declined', text: 'In the last month, how many stakeholder requests did you turn down or defer?',
      options: [{ text: 'None. We try to fit everything in', points: 0 }, { text: 'One or two, with my manager\'s backing', points: 1 }, { text: 'Several, and I explained the trade-off', points: 2 }, { text: 'Several, and people accepted the call', points: 3 }, NOT_SURE],
      react: ['Saying no is a skill, and it gets easier with a clear strategy behind you.', 'Being trusted to say no is a strong signal of seniority.'] },
    { id: 'e1', cat: 'execution', short: 'During a sprint', text: 'Where are you during a sprint with engineering and design?',
      options: [{ text: 'I hand off requirements and step back', points: 0 }, { text: 'I check in a few times', points: 1 }, { text: 'Closely involved, unblocking as issues come up', points: 2 }, { text: 'I\'ve shaped how the whole delivery process runs', points: 3 }],
      react: ['Plenty of PMs are stretched too thin to stay close.', 'Staying close to delivery shortens every feedback loop.'] },
    { id: 'e2', cat: 'execution', short: 'Last launch worked?', text: 'Think of your last launch. Do you know whether it worked?',
      options: [{ text: 'We didn\'t check', points: 0 }, { text: 'We looked at usage once', points: 1 }, { text: 'We set success metrics first and checked them', points: 2 }, { text: 'Results fed straight into the next roadmap decision', points: 3 }, NOT_SURE],
      react: ['Most launches are never measured, so you\'re far from alone.', 'Closing the loop after launch is where real learning happens.'] },
    { id: 'k1', cat: 'stakeholder', short: 'Senior disagreement', text: 'The last time a senior leader disagreed with your direction, what happened?',
      options: [{ text: 'I changed course', points: 0 }, { text: 'I raised concerns, then let it go', points: 1 }, { text: 'I made the case with data and we aligned', points: 2 }, { text: 'We aligned, and I brought other teams along', points: 3 }],
      react: ['Deferring is understandable, especially without data to lean on.', 'Aligning with data is exactly the move.'] },
    { id: 'k2', cat: 'stakeholder', short: 'Presenting to leaders', text: 'How often do you present product plans to leadership?',
      options: [{ text: 'Never so far', points: 0 }, { text: 'When asked, and it\'s stressful', points: 1 }, { text: 'Regularly, and I\'m comfortable', points: 2 }, { text: 'Regularly, and I coach others', points: 3 }],
      react: ['Presenting is a muscle, and it builds quickly with practice.', 'Comfort in the room with leadership opens a lot of doors.'] },
    { id: 'a1', cat: 'aiIndividual', short: 'AI this week', text: 'Which of these best describes what you did with AI tools this week?',
      options: [{ text: 'Nothing yet', points: 0 }, { text: 'Drafted or summarized something', points: 1 }, { text: 'Regular research, analysis or specs', points: 2 }, { text: 'It\'s built into my workflow, with prompts or agents I reuse', points: 3 }],
      react: ['Lots of PMs are still at the start here, and it moves fast once you begin.', 'Reusable prompts and agents are where the time savings compound.'] },
    { id: 'a2', cat: 'aiIndividual', short: 'AI feature specs', text: 'Could you write requirements for an AI feature today, including how you\'d measure its quality?',
      help: 'Measuring an AI feature\'s quality usually means evals: a fixed set of test inputs with the answers you expect, run on every change.',
      options: [{ text: 'I\'ve never done this', points: 0 }, { text: 'With guidance', points: 1 }, { text: 'I could lead it with some support', points: 2 }, { text: 'I\'ve done it, evals included', points: 3 }],
      react: ['Few PMs have written an AI spec yet. It\'s very learnable.', 'Specifying quality for AI is the scarcest skill in this set.'] },
    { id: 'o1', cat: 'aiOrg', short: 'AI guidance', text: 'Does your company have written guidance on which AI tools you can use, and with what data?',
      options: [{ text: 'No', points: 0 }, { text: 'Informally. People do their own thing', points: 1 }, { text: 'Some shared guidance or approved tools', points: 2 }, { text: 'A clear policy, approved tools and training', points: 3 }, NOT_SURE],
      react: ['Most companies are still catching up on this.', 'Clear guidance makes everyone faster, not slower.'] },
    { id: 'o2', cat: 'aiOrg', short: 'Your AI role', text: 'What\'s your part in how your company adopts AI?',
      options: [{ text: 'I\'m not involved', points: 0 }, { text: 'I share ideas now and then', points: 1 }, { text: 'I help decide strategy or tools', points: 2 }, { text: 'I lead or co-lead it', points: 3 }],
      react: ['That\'s everything. Let me pull your results together.', 'That\'s everything. Let me pull your results together.'] }
  ];

  /* ---------------------------------------------- EASY-EDIT: COMPASS'S LINES */
  const LINES = {
    hello: 'Hi, I\'m Compass. Three quick questions about you, then 14 across seven areas. Pick whatever is closest to true.',
    notSure: '"Not sure" is useful too. I\'ll flag it as something to find out.',
    edit: 'Sure, change it if you like. Your other answers stay as they are.',
    followThanks: 'Thanks, that helps. I\'ll use it in your watch-outs.',
    followSkip: 'No problem, moving on.'
  };
  const AREA_INTROS = {
    discovery: 'First area: discovery, how you learn what to build.',
    strategy: 'Next: strategy. Less about the plan, more about whether people share it.',
    prioritization: 'Now prioritization, the part everyone finds hardest.',
    execution: 'On to execution: how work actually ships, and whether it worked.',
    stakeholder: 'Next: stakeholders. How you hold a position with senior people.',
    aiIndividual: 'Two on your own use of AI.',
    aiOrg: 'Last area: how your company handles AI.'
  };

  /* ---------------------------------------------- EASY-EDIT: FOLLOW-UPS
     Asked once, straight after the question named by `after`, only when
     two answers pull apart. Not scored. */
  const FOLLOW_UPS = [
    { id: 'p2', after: 'p2', when: (a) => avg(['s1', 's2'], a) >= 2 && pts('p2', a) <= 1,
      ask: 'You described a clear strategy, but you rarely turn requests down. What usually gets in the way?',
      options: ['Leadership overrides it', 'I don\'t want to let people down', 'The strategy isn\'t written where others see it', 'Something else'] },
    { id: 'e2', after: 'e2', when: (a) => pts('s2', a) >= 2 && pts('e2', a) <= 1,
      ask: 'Your roadmap is built on outcomes, but launches aren\'t measured. How do you tell which outcomes moved?',
      options: ['Gut feel and anecdotes', 'Someone else tracks it', 'We don\'t, really', 'Something else'] },
    { id: 'o1', after: 'o1', when: (a) => pts('a1', a) >= 2 && pts('o1', a) <= 1,
      ask: 'You use AI a lot, without clear company guidance. Do you ever put customer or company data into these tools?',
      options: ['Never', 'Sometimes', 'Often', 'Not sure'] }
  ];
  const FOLLOW_TEXT_MAX = 500;

  // What each "Not sure" is about, for the Blind spots watch-out.
  const NOT_SURE_LABELS = {
    s1: 'whether your team shares the strategy',
    p2: 'how many requests you declined',
    e2: 'whether your last launch worked',
    o1: 'your company\'s AI guidance'
  };

  /* ---------------------------------------------- EASY-EDIT: FIRST STEP AND PLAN */
  const FIRST_STEPS = {
    discovery: 'Book three 30-minute customer calls this week, about a problem, not a feature.',
    strategy: 'Write your strategy on one page (goals, bets, how you\'ll measure) and ask two teammates to repeat it back.',
    prioritization: 'Score your next five requests with RICE and share the trade-off note with stakeholders.',
    execution: 'Pick your last launch, define one success metric now, and pull the numbers.',
    stakeholder: 'Ask to present a 10-minute roadmap update at the next leadership meeting.',
    aiIndividual: 'Build one reusable prompt for a task you repeat weekly, such as research synthesis.',
    aiOrg: 'Draft a one-page "which tools, which data" guide and bring it to your manager.'
  };
  const PLAN_STEPS = {
    discovery: ['Run five customer interviews on one problem', 'Set up a monthly discovery rhythm', 'Test one prototype before your next build'],
    strategy: ['Write the one-page strategy', 'Re-cut the roadmap around three outcomes', 'Review it monthly with leadership'],
    prioritization: ['Adopt one scoring framework', 'Publish trade-offs with each decision', 'Agree the framework with your org'],
    execution: ['Define success metrics for the next launch', 'Hold a post-launch review', 'Feed results into the roadmap'],
    stakeholder: ['Map your key stakeholders and what they need', 'Present a roadmap update', 'Lead one cross-team alignment'],
    aiIndividual: ['Use AI daily for one task', 'Build three reusable prompts', 'Write a spec for an AI feature with evals'],
    aiOrg: ['Draft AI tool and data guidance', 'Run a pilot with one team', 'Propose a lightweight governance rhythm']
  };

  /* ================================================================
     Logic. `answers` is { questionId: optionIndex } throughout.
     ================================================================ */
  const byId = {};
  QUESTIONS.forEach(q => { byId[q.id] = q; });
  const CAT_ORDER = [];
  QUESTIONS.forEach(q => { if (CAT_ORDER.indexOf(q.cat) < 0) CAT_ORDER.push(q.cat); });

  function option(id, a) { const q = byId[id], v = a ? a[id] : null; return q && v !== null && v !== undefined ? q.options[v] || null : null; }
  function pts(id, a) { const o = option(id, a); return o ? (o.points || 0) : 0; }
  function avg(ids, a) { return ids.reduce((t, id) => t + pts(id, a), 0) / ids.length; }
  function isNotSure(id, a) { const o = option(id, a); return !!(o && o.notSure); }
  function notSureIds(a) { return QUESTIONS.filter(q => isNotSure(q.id, a)).map(q => q.id); }

  // What Compass says after an answer.
  function reaction(id, optionIndex) {
    const p = PROFILE.find(x => x.id === id);
    if (p) return p.react;
    const q = byId[id], o = q && q.options[optionIndex];
    if (!o) return '';
    if (o.notSure) return LINES.notSure;
    return q.react[(o.points || 0) >= 2 ? 1 : 0];
  }

  // The follow-up due straight after question `id`, or null. One per rule, asked once.
  function followUpAfter(id, a, done) {
    const f = FOLLOW_UPS.find(x => x.after === id);
    if (!f || (done && done[f.id] !== undefined)) return null;
    return f.when(a || {}) ? f : null;
  }

  // A saved follow-up answer, cleaned: { ask, choice, text } or { ask, skipped: true }.
  function cleanFollowUp(f, choiceIndex, text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, FOLLOW_TEXT_MAX);
    const choice = Number.isInteger(choiceIndex) && f.options[choiceIndex] ? f.options[choiceIndex] : '';
    if (!choice && !t) return { ask: f.ask, skipped: true };
    const out = { ask: f.ask };
    if (choice) out.choice = choice;
    if (t) out.text = t;
    return out;
  }

  // Scores in the same shape the page always used.
  function score(a) {
    const catTotals = {}, catMax = {};
    CAT_ORDER.forEach(k => { catTotals[k] = 0; catMax[k] = 0; });
    let overallTotal = 0, overallMax = 0;
    QUESTIONS.forEach(q => { const p = pts(q.id, a); catTotals[q.cat] += p; catMax[q.cat] += 3; overallTotal += p; overallMax += 3; });
    const catPct = {};
    CAT_ORDER.forEach(k => { catPct[k] = catMax[k] ? catTotals[k] / catMax[k] * 100 : 0; });
    return { overallPct: overallMax ? overallTotal / overallMax * 100 : 0, overallTotal, overallMax, catPct, catTotals, catMax };
  }

  // Areas lowest first; ties keep the area order.
  function lowestAreas(catPct) {
    return CAT_ORDER.slice().sort((x, y) => (catPct[x] - catPct[y]) || (CAT_ORDER.indexOf(x) - CAT_ORDER.indexOf(y)));
  }
  function firstStep(catPct) { const lo = lowestAreas(catPct)[0]; return { area: lo, text: FIRST_STEPS[lo] }; }
  function plan(catPct) {
    const lo = lowestAreas(catPct);
    return [0, 1, 2].map(k => ({ days: (k + 1) * 30, steps: [PLAN_STEPS[lo[0]][k], PLAN_STEPS[lo[1]][k]] }));
  }

  /* Watch-outs: patterns worth a second look, at most `max` (3).
     Each is { id, title, text } in plain text. fu is the saved follow-ups. */
  function watchOuts(a, fu, max) {
    fu = fu || {};
    const w = [];
    if (avg(['s1', 's2'], a) >= 2 && pts('p2', a) <= 1) {
      const c = fu.p2 && fu.p2.choice && fu.p2.choice !== 'Something else' ? 'You said: "' + fu.p2.choice + '". ' : '';
      w.push({ id: 'strategyNo', title: 'Strategy without the "no"', text: 'Your strategy is clear, but requests still get through. ' + c + 'Make the strategy visible, then point to it when you decline.' });
    }
    if (pts('s2', a) >= 2 && pts('e2', a) <= 1)
      w.push({ id: 'outcomesUnseen', title: 'Outcomes you can\'t see', text: 'Your roadmap is built on outcomes, but launches aren\'t measured, so the roadmap can\'t learn.' });
    if (pts('a1', a) >= 2 && pts('o1', a) <= 1) {
      const c = fu.o1 && (fu.o1.choice === 'Sometimes' || fu.o1.choice === 'Often') ? 'You said you ' + fu.o1.choice.toLowerCase() + ' use customer or company data. ' : '';
      w.push({ id: 'aiAhead', title: 'AI use ahead of guidance', text: 'Heavy AI use with no company guidance is a data risk. ' + c + 'Find out what is allowed.' });
    }
    const ns = notSureIds(a);
    if (ns.length) w.push({ id: 'blindSpots', title: 'Blind spots', text: 'You weren\'t sure about ' + ns.map(id => NOT_SURE_LABELS[id] || byId[id].short.toLowerCase()).join(' or ') + '. Finding out is a quick win.' });
    if (pts('d1', a) <= 1 && pts('d2', a) <= 1)
      w.push({ id: 'requestsNotEvidence', title: 'Building on requests, not evidence', text: 'Little recent customer contact and stakeholder-led builds usually go together. Discovery is your highest-leverage fix.' });
    if (!w.length) w.push({ id: 'none', title: 'No conflicts found', text: 'Your answers line up across areas. Focus on your two lowest areas below.' });
    return w.slice(0, max || 3);
  }

  /* A peer figure for a company-size band, or null when benchmarks are
     off or the band has too few results. table: { band: { n, catPct, overallPct } } */
  function benchmarkFor(band, table, opts) {
    const on = opts && 'show' in opts ? opts.show : SHOW_BENCHMARKS;
    const min = opts && opts.min ? opts.min : BENCHMARK_MIN_SAMPLE;
    const b = on && table && band ? table[band] : null;
    return b && Number(b.n) >= min ? b : null;
  }

  // The version a saved result belongs to.
  function versionOf(r) { return (r && r.questionSetVersion) || LEGACY_VERSION; }

  // A saved in-progress copy, checked before it is trusted. Returns null when it doesn't fit this version.
  function readProgress(data) {
    if (!data || data.v !== QUESTION_SET_VERSION || typeof data.answers !== 'object' || !data.answers) return null;
    const total = PROFILE.length + QUESTIONS.length;
    if (!Number.isInteger(data.step) || data.step < 0 || data.step >= total) return null;
    const answers = {}, profile = {};
    QUESTIONS.forEach(q => { const v = data.answers[q.id]; if (Number.isInteger(v) && q.options[v]) answers[q.id] = v; });
    PROFILE.forEach(p => { const v = (data.profile || {})[p.id]; if (Number.isInteger(v) && p.options[v]) profile[p.id] = v; });
    const followUps = {};
    FOLLOW_UPS.forEach(f => { const v = (data.followUps || {})[f.id]; if (v && typeof v === 'object') followUps[f.id] = v; });
    if (!Object.keys(answers).length && !Object.keys(profile).length) return null;
    const far = Number.isInteger(data.far) ? Math.min(Math.max(data.far, data.step), total - 1) : data.step;
    return { step: data.step, far: far, answers: answers, profile: profile, followUps: followUps };
  }

  /* The first step, watch-outs and plan for a SAVED result (the dashboard), rebuilt from its saved
     answers and follow-ups. null when the result is from another question set or has no area scores,
     so an old result is never read against new questions. */
  function adviceFromResult(r) {
    if (!r || versionOf(r) !== QUESTION_SET_VERSION || !r.categoryPct || typeof r.categoryPct !== 'object') return null;
    const catPct = {};
    for (const k of CAT_ORDER) { const v = Number(r.categoryPct[k]); if (!isFinite(v)) return null; catPct[k] = v; }
    const answers = {};
    (Array.isArray(r.answers) ? r.answers : []).forEach(a => {
      const q = a && QUESTIONS[Number(a.n) - 1];
      if (!q) return;
      const i = q.options.findIndex(o => o.text === a.answer);
      if (i >= 0) answers[q.id] = i;
    });
    const fu = {};
    FOLLOW_UPS.forEach(f => { const v = r.followUps && r.followUps[f.id]; if (v && typeof v === 'object') fu[f.id] = v; });
    // watch-outs read answer patterns, so they need every answer; without them, only the first step and plan
    const complete = Object.keys(answers).length === QUESTIONS.length;
    return { firstStep: firstStep(catPct), watchOuts: complete ? watchOuts(answers, fu) : [], plan: plan(catPct), lowest: lowestAreas(catPct).slice(0, 2) };
  }

  const api = {
    QUESTION_SET_VERSION, LEGACY_VERSION, SHOW_BENCHMARKS, BENCHMARK_MIN_SAMPLE, FOLLOW_TEXT_MAX,
    PROFILE, QUESTIONS, LINES, AREA_INTROS, FOLLOW_UPS, NOT_SURE_LABELS, FIRST_STEPS, PLAN_STEPS, CAT_ORDER,
    pts, avg, isNotSure, notSureIds, reaction, followUpAfter, cleanFollowUp, score, lowestAreas, firstStep, plan,
    watchOuts, benchmarkFor, versionOf, readProgress, adviceFromResult
  };
  root.SkillCheck = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
