/* community-core.js: the weekly community prompt. Discussion happens in the company's Slack, never on this site:
   the card (community-ui.js) shows this week's prompt and links out to the Slack thread (or channel), and
   payload() builds the Slack message (its button opens Topics in Learning) the hourly Slack run posts to each company's channel once a week
   (Code.gs section 21, through notify.gs). Pure:
   tests/community-core.test.mjs. Prompts are general product questions, no client or real company details.
   Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var PROMPTS = [
    { area: 'discovery', t: 'What is one assumption about your users you tested this month, and what did you learn?' },
    { area: 'prioritization', t: 'What did your team say no to recently, and how did you explain it?' },
    { area: 'strategy', t: 'If your roadmap lost a third of its items tomorrow, which would you keep and why?' },
    { area: 'execution', t: 'What is the smallest release you shipped that taught you the most?' },
    { area: 'stakeholder', t: 'Share a time a stakeholder changed your mind. What convinced you?' },
    { area: 'aiIndividual', t: 'Where has AI saved you real time at work, and where did you have to check it twice?' },
    { area: 'aiOrg', t: 'What is one guardrail you would set before your team ships an AI feature?' },
    { area: 'discovery', t: 'Which customer conversation surprised you most this quarter?' }
  ];
  /** Week number since a fixed Monday (5 Jan 2026), so every learner sees the same prompt in the same week. */
  function weekIndex(now) {
    var ms = (now instanceof Date ? now : new Date(now || Date.now())).getTime();
    return Math.floor((ms - Date.UTC(2026, 0, 5)) / (7 * 86400000));
  }
  function promptFor(now) { var n = weekIndex(now), i = ((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length; return { week: n, area: PROMPTS[i].area, t: PROMPTS[i].t }; }
  var TEAM = /^[TE][A-Z0-9]{6,20}$/, CHAN = /^[CG][A-Z0-9]{6,20}$/, TS = /^[0-9]{9,11}\.[0-9]{6}$/;
  /** The Slack link: the thread when the script recorded one, else the channel. null without a valid connection. */
  function slackLink(s) {
    if (!s || !TEAM.test(s.teamId || '') || !CHAN.test(s.channelId || '')) return null;
    var base = 'https://app.slack.com/client/' + s.teamId + '/' + s.channelId;
    return TS.test(s.promptThread || '') ? base + '/thread/' + s.channelId + '-' + s.promptThread : base;
  }
  function linkLabel(s) { return s && TS.test(s.promptThread || '') ? 'Join the thread in Slack' : 'Discuss it in Slack'; }
  /** The Slack message for this week's prompt (Block Kit). learnUrl is where the related course lives. habit, when
      given, is this week's micro challenge (HabitCore.slackHabit), added unless the company switched the habit off. */
  function payload(p, learnUrl, habit) {
    var text = 'This week\u2019s product prompt: ' + p.t;
    var blocks = [
      { type: 'section', text: { type: 'mrkdwn', text: '*This week\u2019s product prompt*\n' + p.t } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: 'Reply in this thread. Your answers stay in your Slack workspace.' }] }
    ];
    if (learnUrl && /^https:\/\/assessment\.productadvisory\.co\/[A-Za-z0-9/?=&_.%-]*(#[A-Za-z0-9_-]+)?$/.test(learnUrl)) {
      // links, not buttons: a button press makes Slack call the app, which has no interactivity address
      blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '*<' + learnUrl + '|Open Topics in Learning \u2192>*' } });
    }
    if (habit && habit.t && /^https:\/\/assessment\.productadvisory\.co\/[A-Za-z0-9/?=&_.%-]*(#[A-Za-z0-9_-]+)?$/.test(habit.url || '')) {
      blocks.push({ type: 'divider' });
      blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '*This week\u2019s micro challenge*\n' + habit.t + (habit.body ? '\n' + habit.body : '') + '\n*<' + habit.url + '|Open the challenge \u2192>*' } });
    }
    return { text: text, blocks: blocks, unfurl_links: false };
  }
  /** This week's prompt when it has not been posted yet (lastWeek is the week last posted), else null. */
  function promptDue(now, lastWeek) { var p = promptFor(now); return p.week >= 0 && p.week !== Number(lastWeek) ? p : null; }
  /** The thread to remember after a post: Slack's ts for the message, or null when it is not one. */
  function threadOf(reply) { return reply && reply.ok && TS.test(String(reply.ts || '')) ? String(reply.ts) : null; }
  root.CommunityCore = { PROMPTS: PROMPTS, weekIndex: weekIndex, promptFor: promptFor, slackLink: slackLink, linkLabel: linkLabel, payload: payload, promptDue: promptDue, threadOf: threadOf };
})(typeof window !== 'undefined' ? window : globalThis);
