/* habit-core.js: the Weekly Product Habit Loop. Every Monday a small challenge tied to a tool, an article or an AI
   Plugin Pack; a Complete button keeps a personal streak, and a company admin sees how many on the team completed it.
   Pure, no DOM: habit-ui.js draws the card on Home, the Slack run (Code.gs section 21, through notify.gs) adds the
   week's challenge to the weekly Slack message, and tests/habit-core.test.mjs checks it.

   Weeks are CommunityCore's: counted from Monday 5 January 2026 (UTC), so everyone sees the same challenge in the same
   week and it changes on Monday. Completion is stored as { <week>: <ISO time> } on the learner's own progress record
   (progress/{uid}.habits); the team count is one empty entry per person (orgHabits/{orgId}/weeks/{week}/done/{uid}).
   Nothing a person types is stored or sent. Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var EPOCH = Date.UTC(2026, 0, 5), WEEK = 7 * 86400000;
  var MAX_WEEKS = 60;   // completions kept on the progress record

  var CHALLENGES = [
    { id: 'score_three', kind: 'tool', title: 'Score three features before Friday', body: 'Open the Feature Prioritization Scorecard and score three things on your list. Share the top one with your team.', url: '/my-tools?new=scorecard', label: 'Open the Scorecard' },
    { id: 'one_assumption', kind: 'article', title: 'Name one risky assumption', body: 'Read the lesson on problem statements, then write down the one assumption about your users you are least sure of.', url: '/lesson?course=discovery-novice&lesson=1', label: 'Read the lesson' },
    { id: 'ai_prd_pass', kind: 'pack', title: 'Run one AI PRD check', body: 'Download the AI PRD and Guardrail Builder and run its risk check on one feature you are planning.', url: '/templates#pack_ai_prd', label: 'Get the pack' },
    { id: 'kpi_link', kind: 'tool', title: 'Tie one initiative to a KPI', body: 'Use the Organizational Impact Score on one initiative and note the KPI it moves most.', url: '/my-tools?new=impact', label: 'Open the Impact Score' },
    { id: 'say_no', kind: 'article', title: 'Say no with a reason', body: 'Read the lesson on saying no, then write a two line note for one request you will not take on this quarter.', url: '/lesson?course=prioritization-novice&lesson=5', label: 'Read the lesson' },
    { id: 'ai_ready', kind: 'tool', title: 'Check your AI readiness', body: 'Run the AI Readiness Checklist for your team and pick the one gap to close this month.', url: '/my-tools?new=ready', label: 'Open the checklist' },
    { id: 'feedback_themes', kind: 'pack', title: 'Find three feedback themes', body: 'Use the Clinical and Customer Feedback Intelligence pack on last month\u2019s feedback and name the top three themes.', url: '/templates#pack_feedback_intel', label: 'Get the pack' },
    { id: 'launch_check', kind: 'tool', title: 'Check your next launch', body: 'Open the launch readiness checklist for your next release and close one open item today.', url: '/my-tools?new=templates&pick=launch-readiness-checklist', label: 'Open the checklist' }
  ];

  function weekIndex(now) {
    var ms = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
    return Math.floor((ms - EPOCH) / WEEK);
  }
  function weekStart(week) { return new Date(EPOCH + week * WEEK).toISOString().slice(0, 10); }
  /** This week's challenge: { week, id, kind, title, body, url, label, starts }. */
  function challengeFor(now) {
    var w = weekIndex(now), c = CHALLENGES[((w % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length];
    return { week: w, id: c.id, kind: c.kind, title: c.title, body: c.body, url: c.url, label: c.label, starts: weekStart(w) };
  }

  /** The completions map, cleaned: only whole week numbers with an ISO time, newest MAX_WEEKS kept. */
  function clean(habits) {
    var out = {};
    if (!habits || typeof habits !== 'object') return out;
    Object.keys(habits).filter(function (k) { return /^\d{1,4}$/.test(k) && typeof habits[k] === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(habits[k]); })
      .map(Number).sort(function (a, b) { return b - a; }).slice(0, MAX_WEEKS)
      .forEach(function (k) { out[k] = habits[k].slice(0, 30); });
    return out;
  }
  function isDone(habits, week) { return Object.prototype.hasOwnProperty.call(clean(habits), String(week)); }
  /** The patch to merge into progress/{uid} when this week is completed (or null if it already is). */
  function complete(habits, now) {
    var w = weekIndex(now);
    if (w < 0 || isDone(habits, w)) return null;
    var h = {}; h[w] = new Date(now instanceof Date ? now.getTime() : now || Date.now()).toISOString();
    return { habits: h };
  }
  /** Weeks in a row completed, ending this week, or last week while this week is still open. */
  function streak(habits, now) {
    var h = clean(habits), w = weekIndex(now), n = 0;
    if (!h[w]) w -= 1;
    while (w >= 0 && h[w]) { n++; w--; }
    return n;
  }
  /** The card's state: { challenge, done, streak, total }. */
  function state(habits, now) {
    var c = challengeFor(now), h = clean(habits);
    return { challenge: c, done: !!h[c.week], streak: streak(h, now), total: Object.keys(h).length };
  }
  /** The team line for an admin: count is how many completed this week, of size people. */
  function teamLine(count, size) {
    var c = Math.max(0, count | 0), s = Math.max(0, size | 0);
    if (!c) return 'No one on your team has completed this week\u2019s challenge yet.';
    if (s) return c + ' of ' + s + ' people on your team ' + (c === 1 ? 'has' : 'have') + ' completed this week\u2019s challenge.';
    return c + (c === 1 ? ' person on your team has' : ' people on your team have') + ' completed this week\u2019s challenge.';
  }
  function streakLine(n) { return n ? n + (n === 1 ? ' week' : ' weeks') + ' in a row' : 'Start a streak this week'; }

  /** The Slack block for this week's challenge, added to the weekly prompt message (CommunityCore.payload). */
  function slackHabit(now, site) {
    var c = challengeFor(now), base = /^https:\/\/assessment\.productadvisory\.co\/$/.test(site || '') ? site : 'https://assessment.productadvisory.co/';
    return { t: c.title, body: c.body, url: base + 'lms-dashboard#weeklyHabit' };
  }

  var TEXT = {
    eyebrow: 'Monday micro challenge',
    complete: 'Mark it complete',
    completed: 'Completed this week',
    undoNote: 'Nice work. A new challenge arrives on Monday.',
    signIn: 'Sign in to keep a streak.',
    kind: { tool: 'Tool', article: 'Lesson', pack: 'AI Plugin Pack' }
  };

  var api = { CHALLENGES: CHALLENGES, EPOCH: EPOCH, MAX_WEEKS: MAX_WEEKS, TEXT: TEXT, weekIndex: weekIndex, weekStart: weekStart, challengeFor: challengeFor,
    clean: clean, isDone: isDone, complete: complete, streak: streak, state: state, teamLine: teamLine, streakLine: streakLine, slackHabit: slackHabit };
  root.HabitCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
