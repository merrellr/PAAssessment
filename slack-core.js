/* Slack notifications: what to send, to whom, and how it looks. Pure logic (no Firebase, no Slack calls) so it can be
   tested on its own (tests/slack-core.test.mjs) and run unchanged in Apps Script, where apps-script/notify.gs is built
   from it by tools/build-notify-gs.mjs. Needs company-core.js and assignments-core.js loaded first.

   How it works: every hour the script looks at each person's progress and compares it with what it last saw
   (slackState/{uid}, server only). Anything new becomes an event. The first time it sees someone it only records
   where they are, so connecting Slack never floods anyone with old news.

   Direct messages to a learner (bundled: one message per person per run):
     course       a course finished                         not essential
     skill        a new skill check result                  not essential
     assigned     their company assigned a course           essential
     due          an assigned course is due in 3 days or 1  essential
     nudge        7+ quiet days with a plan or assignment   weekly at most, stops after 3 in a row
   Company channel (bundled: one post per company per run):
     celebrate    a teammate who shares progress finished a course
     status       "5 of 8 have finished X", 3 days before it is due
     digest       the weekly team summary (Mondays)

   A learner's settings (progress.notify):
     slack:      'all' (default) | 'important' (assignments only) | 'off'
     slackNudge: 'weekly' (default) | 'off'
   A company's settings (orgSlack/{orgId}): { dms, channelId, events: { celebrate, status, digest } }

   Limits, so a busy company can't hit Slack's or Google's limits: messages only go out 8am to 6pm (script time);
   at most 2 direct messages a day to one person (essential ones always go, up to 4); at most 60 direct messages and
   8 channel posts a day per company. Whatever is held back waits for the next run. */
(function (root) {
  'use strict';
  const C = root.CompanyCore, A = root.AssignmentsCore;
  const DAY = 86400000;

  const DM_CHOICES = ['all', 'important', 'off'];
  const NUDGE_CHOICES = ['weekly', 'off'];
  const START_HOUR = 8, END_HOUR = 18;
  const PER_PERSON_DAY = 2, PER_PERSON_DAY_ESSENTIAL = 4;
  const PER_ORG_DM_DAY = 60, PER_ORG_POST_DAY = 8;
  const NUDGE_QUIET_DAYS = 7, NUDGE_MAX = 3;
  const DUE_DAYS = [3, 1];
  const ESSENTIAL = { assigned: true, due: true };
  const SCOPES = ['chat:write', 'chat:write.public', 'im:write', 'users:read', 'users:read.email', 'channels:read'];

  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));

  /* ------------------------------------------------------------ settings */
  function prefsOf(progress) {
    const n = (progress && progress.notify) || {};
    return { slack: DM_CHOICES.indexOf(n.slack) > -1 ? n.slack : 'all', slackNudge: NUDGE_CHOICES.indexOf(n.slackNudge) > -1 ? n.slackNudge : 'weekly' };
  }
  function orgSettings(raw) {
    raw = raw || {};
    const ev = raw.events || {};
    return {
      connected: !!raw.teamId, teamId: String(raw.teamId || ''), teamName: String(raw.teamName || ''),
      dms: raw.dms !== false,
      channelId: /^[A-Z0-9]{6,20}$/.test(String(raw.channelId || '')) ? String(raw.channelId) : '',
      channelName: String(raw.channelName || '').slice(0, 80),
      events: { celebrate: ev.celebrate !== false, status: ev.status !== false, digest: ev.digest !== false }
    };
  }
  // Only these keys may come from the admin's page (the connection itself is written by the server)
  function cleanAdminSettings(input) {
    input = input || {};
    const ev = input.events || {};
    const id = String(input.channelId || '');
    return {
      dms: input.dms !== false,
      channelId: /^[A-Z0-9]{6,20}$/.test(id) ? id : '',
      channelName: id && /^[A-Z0-9]{6,20}$/.test(id) ? String(input.channelName || '').replace(/[^\w.-]/g, '').slice(0, 80) : '',
      events: { celebrate: ev.celebrate !== false, status: ev.status !== false, digest: ev.digest !== false }
    };
  }
  // May this kind of direct message go to this person?
  function allowsDm(kind, prefs) {
    if (prefs.slack === 'off') return false;
    if (kind === 'nudge') return prefs.slack === 'all' && prefs.slackNudge === 'weekly';
    return prefs.slack === 'all' || !!ESSENTIAL[kind];
  }
  // Messages go out in working hours only (script time)
  function inHours(hour) { return hour >= START_HOUR && hour < END_HOUR; }

  /* ------------------------------------------------------------ what changed */
  function finishedCourses(courses) {
    const out = [];
    Object.keys(courses || {}).forEach(id => {
      const total = C.LESSON_COUNTS[id];
      if (total && A.lessonsDone(courses, id, total) >= total) out.push(id);
    });
    return out.sort();
  }
  function lastActiveMs(progress) {
    let best = 0;
    Object.keys((progress && progress.lessonLog) || {}).forEach(d => { const t = Date.parse(d + 'T12:00:00Z'); if (t > best) best = t; });
    const a = progress && progress.assessmentResult && Date.parse(progress.assessmentResult.submittedAt || '');
    if (a > best) best = a;
    return best;
  }
  function hasOpenWork(progress, assignments) {
    const plan = progress && progress.studyPlan && Array.isArray(progress.studyPlan.list) && progress.studyPlan.list.length;
    const courses = (progress && progress.courses) || {};
    const open = (assignments || []).some(x => (A.lessonsDone(courses, x.course, C.LESSON_COUNTS[x.course] || 0) < (C.LESSON_COUNTS[x.course] || 0)));
    return !!plan || open;
  }

  /* One person's new events since last time.
     input: { progress, state (slackState doc or null), assignments (their company's, normalized), nowMs, todayIso }
     Returns { events: [{ kind, key, ... }], state: the state to save once they are sent }.
     With no state yet it returns no events and a state recording where they are now. */
  function personEvents(input) {
    const p = input.progress || {}, prev = input.state, todayIso = input.todayIso, now = input.nowMs;
    const assignments = input.assignments || [];
    const done = finishedCourses(p.courses);
    const skillAt = (p.assessmentResult && p.assessmentResult.submittedAt) || '';
    const assignedIds = assignments.map(x => x.id).sort();
    const state = {
      courses: done, skillAt: skillAt, assigned: assignedIds,
      due: (prev && Array.isArray(prev.due)) ? prev.due.slice() : [],
      nudges: (prev && prev.nudges) || 0, nudgeAt: (prev && prev.nudgeAt) || '', lastActive: lastActiveMs(p),
      ids: (prev && prev.ids) || {}
    };
    if (!prev || !prev.seen) { state.seen = todayIso; return { events: [], state: state }; }
    state.seen = prev.seen;
    const events = [];
    const had = prev.courses || [];
    done.filter(id => had.indexOf(id) < 0).forEach(id => events.push({ kind: 'course', key: 'course_' + id, course: id }));
    if (skillAt && skillAt !== prev.skillAt) {
      const a = p.assessmentResult || {};
      events.push({ kind: 'skill', key: 'skill_' + skillAt.replace(/\D/g, '').slice(0, 14), tier: a.tier || '', overallPct: typeof a.overallPct === 'number' ? a.overallPct : null });
    }
    const hadA = prev.assigned || [];
    assignments.forEach(x => {
      const total = C.LESSON_COUNTS[x.course] || 0, left = total - A.lessonsDone(p.courses || {}, x.course, total);
      if (hadA.indexOf(x.id) < 0 && left > 0) events.push({ kind: 'assigned', key: 'assigned_' + x.id, course: x.course, due: x.due, note: x.note });
      if (x.due && left > 0) {
        const days = A.daysBetween(todayIso, x.due);
        DUE_DAYS.forEach(d => {
          const k = x.id + '_' + x.due + '_' + d;
          if (days === d && state.due.indexOf(k) < 0) { events.push({ kind: 'due', key: 'due_' + k, course: x.course, due: x.due, days: d, left: left }); state.due.push(k); }
        });
      }
    });
    state.due = state.due.slice(-40);
    // Active again since the last nudge? Start counting afresh.
    if (state.lastActive > (Date.parse(state.nudgeAt || '') || 0)) state.nudges = 0;
    const quiet = state.lastActive ? (now - state.lastActive) / DAY : (now - (Date.parse(prev.seen + 'T00:00:00Z') || now)) / DAY;
    const sinceNudge = state.nudgeAt ? (now - Date.parse(state.nudgeAt)) / DAY : Infinity;
    if (quiet >= NUDGE_QUIET_DAYS && sinceNudge >= 7 && state.nudges < NUDGE_MAX && hasOpenWork(p, assignments)) {
      events.push({ kind: 'nudge', key: 'nudge_' + todayIso, days: Math.floor(quiet) });
    }
    return { events: events, state: state };
  }
  // Mark a nudge as sent on the state to save
  function afterSend(state, events, nowIso) {
    if (events.some(e => e.kind === 'nudge')) { state.nudges = (state.nudges || 0) + 1; state.nudgeAt = nowIso; }
    return state;
  }

  /* Which of a person's events go now, given their settings and today's counts.
     sentToday: direct messages they have had today; orgLeft: what the company has left today. */
  function pickForPerson(events, prefs, sentToday, orgLeft) {
    const allowed = events.filter(e => allowsDm(e.kind, prefs));
    if (!allowed.length || orgLeft <= 0) return { send: [], drop: events.filter(e => allowed.indexOf(e) < 0) };
    const essential = allowed.some(e => ESSENTIAL[e.kind]);
    const cap = essential ? PER_PERSON_DAY_ESSENTIAL : PER_PERSON_DAY;
    if (sentToday >= cap) return { send: [], drop: events.filter(e => allowed.indexOf(e) < 0) };
    return { send: allowed, drop: events.filter(e => allowed.indexOf(e) < 0) };
  }

  /* ------------------------------------------------------------ messages (Slack Block Kit) */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function link(url, text) { return '<' + url + '|' + esc(text).replace(/\|/g, '-') + '>'; }
  function courseTitle(id) { return C.prettyCourseId(id); }
  function section(text) { return { type: 'section', text: { type: 'mrkdwn', text: text } }; }
  function button(text, url, primary) { const b = { type: 'button', text: { type: 'plain_text', text: text }, url: url }; if (primary) b.style = 'primary'; return b; }
  function footer(text) { return { type: 'context', elements: [{ type: 'mrkdwn', text: text }] }; }

  function lineFor(e, site) {
    if (e.kind === 'course') return ':tada: You finished *' + esc(courseTitle(e.course)) + '*. Nice work.';
    if (e.kind === 'skill') return ':bar_chart: Your skill check is in' + (e.tier ? ': *' + esc(e.tier) + '*' + (e.overallPct !== null ? ' (' + e.overallPct + '%)' : '') : '') + '. ' + link(site + 'my-learning', 'See your results');
    if (e.kind === 'assigned') return ':pushpin: Your company assigned *' + esc(courseTitle(e.course)) + '*' + (e.due ? ', due ' + A.prettyDay(e.due) : '') + '.' + (e.note ? ' _' + esc(e.note) + '_' : '');
    if (e.kind === 'due') return ':alarm_clock: *' + esc(courseTitle(e.course)) + '* is due ' + (e.days === 1 ? 'tomorrow' : 'in ' + e.days + ' days') + ' (' + plural(e.left, 'lesson') + ' to go).';
    if (e.kind === 'nudge') return ':wave: It has been ' + e.days + ' days since your last lesson. Ten minutes today keeps your plan on track.';
    return '';
  }
  // One direct message for everything new for a person
  function dmMessage(events, opts) {
    const site = opts.site, first = String(opts.name || '').trim().split(/\s+/)[0];
    const lines = events.map(e => lineFor(e, site)).filter(Boolean);
    const due = events.filter(e => e.kind === 'due' || e.kind === 'assigned')[0];
    const go = due ? button('Open ' + courseTitle(due.course), site + 'lesson?course=' + encodeURIComponent(due.course), true) : button('Continue learning', site + 'lms-dashboard', true);
    const text = (first ? 'Hi ' + first + '. ' : '') + lines.join(' ').replace(/[*_]|:[a-z_]+:\s?/g, '').replace(/<[^|>]+\|([^>]+)>/g, '$1');
    return {
      text: text.slice(0, 300),
      blocks: [section((first ? 'Hi ' + esc(first) + ',\n' : '') + lines.join('\n')), { type: 'actions', elements: [go] },
        footer(link(opts.settingsUrl, 'Notification settings') + ' · Product Advisory Learning')]
    };
  }

  /* The company channel: celebrations and assignment status in one post */
  function teamEvents(input) {
    // input: { assignments, people: [{ uid, name, shares, courses, newlyFinished: [courseIds] }], state: { status: [keys] }, todayIso }
    const out = [], state = { status: ((input.state && input.state.status) || []).slice() };
    (input.people || []).forEach(p => {
      if (!p.shares) return;
      (p.newlyFinished || []).forEach(c => out.push({ kind: 'celebrate', key: 'celebrate_' + p.uid + '_' + c, name: p.name, course: c }));
    });
    (input.assignments || []).forEach(x => {
      if (!x.due) return;
      const k = x.id + '_' + x.due;
      if (A.daysBetween(input.todayIso, x.due) !== 3 || state.status.indexOf(k) > -1) return;
      const tp = A.teamProgress(x, input.people.map(p => ({ name: p.name, courses: p.courses || {} })), C.LESSON_COUNTS, input.todayIso);
      if (!tp.people) return;
      out.push({ kind: 'status', key: 'status_' + k, course: x.course, due: x.due, finished: tp.finished, people: tp.people });
      state.status.push(k);
    });
    state.status = state.status.slice(-40);
    return { events: out, state: state };
  }
  function channelMessage(events, opts) {
    const site = opts.site, lines = [];
    const cel = events.filter(e => e.kind === 'celebrate');
    if (cel.length) {
      const names = {};
      cel.forEach(e => { (names[e.course] = names[e.course] || []).push(e.name || 'A teammate'); });
      Object.keys(names).forEach(c => lines.push(':tada: ' + esc(listNames(names[c])) + ' finished *' + esc(courseTitle(c)) + '*.'));
    }
    events.filter(e => e.kind === 'status').forEach(e => lines.push(':clipboard: *' + esc(courseTitle(e.course)) + '*: ' + e.finished + ' of ' + e.people + ' have finished. Due ' + A.prettyDay(e.due) + '.'));
    return { text: lines.join(' ').replace(/[*_]|:[a-z_]+:\s?/g, '').slice(0, 300),
      blocks: [section(lines.join('\n')), footer(link(opts.companyUrl, 'Company dashboard') + ' · Product Advisory Learning')] };
  }
  function listNames(a) { return a.length <= 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  // The weekly digest, from NotifyCore.orgReport('weekly')
  function digestMessage(report) {
    const tiles = (report.tiles || []).slice(0, 6).map(t => ({ type: 'mrkdwn', text: '*' + esc(String(t.n)) + '*\n' + esc(t.label) }));
    const blocks = [{ type: 'header', text: { type: 'plain_text', text: (report.orgName || 'Your team') + ': the week in learning' } }];
    if (report.headline) blocks.push(section(esc(report.headline)));
    if (tiles.length) blocks.push({ type: 'section', fields: tiles });
    (report.highlights || []).slice(0, 2).forEach(h => blocks.push(section('• ' + esc(h.text))));
    blocks.push({ type: 'actions', elements: [button('Open the company dashboard', report.url, true)] });
    return { text: (report.orgName || 'Your team') + ': the week in learning. ' + (report.headline || ''), blocks: blocks };
  }
  function digestDue(nowMs, offsetMin, lastIso) {
    const p = root.NotifyCore.localParts(nowMs, offsetMin);
    if (p.dow !== 1) return false;
    const today = root.NotifyCore.dateKey(nowMs, offsetMin);
    return lastIso !== today;
  }

  /* ------------------------------------------------------------ connecting */
  // What the "Add to Slack" link asks for
  function authorizeUrl(clientId, redirectUri, state) {
    return 'https://slack.com/oauth/v2/authorize?client_id=' + encodeURIComponent(clientId) + '&scope=' + encodeURIComponent(SCOPES.join(',')) +
      '&redirect_uri=' + encodeURIComponent(redirectUri) + '&state=' + encodeURIComponent(state);
  }
  // The signed "state" travels through Slack and back. body: { k: 'org'|'me', u: uid, o: orgId, t: ms }
  function packState(body) { return JSON.stringify({ k: body.k, u: body.u, o: body.o || '', t: body.t }); }
  function stateOk(body, uid, nowMs) {
    return !!body && (body.k === 'org' || body.k === 'me') && body.u === uid && typeof body.t === 'number' && nowMs - body.t < 15 * 60000 && nowMs - body.t > -60000 &&
      (body.k === 'me' || /^[A-Za-z0-9_-]{4,64}$/.test(body.o));
  }

  root.SlackCore = {
    DM_CHOICES, NUDGE_CHOICES, START_HOUR, END_HOUR, PER_PERSON_DAY, PER_PERSON_DAY_ESSENTIAL, PER_ORG_DM_DAY, PER_ORG_POST_DAY,
    NUDGE_QUIET_DAYS, NUDGE_MAX, SCOPES, ESSENTIAL,
    prefsOf, orgSettings, cleanAdminSettings, allowsDm, inHours, finishedCourses, lastActiveMs, hasOpenWork,
    personEvents, afterSend, pickForPerson, courseTitle, dmMessage, teamEvents, channelMessage, digestMessage, digestDue,
    authorizeUrl, packState, stateOk
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
