// Tests for slack-core.js (Slack notifications: events, settings, limits, messages).
// Run:  node tests/slack-core.test.mjs
import '../company-core.js';
import '../company-report.js';
import '../notify-core.js';
import '../assignments-core.js';
import '../slack-core.js';
import fs from 'node:fs';

const S = globalThis.SlackCore;
let pass = 0, fail = 0;
function t(label, ok, extra) {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); }
}
const DAY = 86400000;
const NOW = Date.parse('2026-11-30T17:00:00Z');   // a Monday
const TODAY = '2026-11-30';
const all = (n) => Array.from({ length: n }, (_, i) => i + 1);

/* ---------------- settings */
t('no settings: all direct messages and weekly nudges', JSON.stringify(S.prefsOf({})) === JSON.stringify({ slack: 'all', slackNudge: 'weekly' }));
t('unknown choices fall back to the defaults', S.prefsOf({ notify: { slack: 'loud', slackNudge: 'daily' } }).slack === 'all' && S.prefsOf({ notify: { slackNudge: 'x' } }).slackNudge === 'weekly');
t('important only: assignments yes, celebrations and nudges no',
  S.allowsDm('assigned', { slack: 'important', slackNudge: 'weekly' }) && S.allowsDm('due', { slack: 'important', slackNudge: 'weekly' }) &&
  !S.allowsDm('course', { slack: 'important', slackNudge: 'weekly' }) && !S.allowsDm('nudge', { slack: 'important', slackNudge: 'weekly' }));
t('off means nothing, even essential messages', !S.allowsDm('assigned', { slack: 'off', slackNudge: 'weekly' }) && !S.allowsDm('due', { slack: 'off', slackNudge: 'weekly' }));
t('nudges can be turned off on their own', !S.allowsDm('nudge', { slack: 'all', slackNudge: 'off' }) && S.allowsDm('course', { slack: 'all', slackNudge: 'off' }));
t('company settings: defaults on, a bad channel id is dropped',
  (() => { const o = S.orgSettings({ teamId: 'T1', channelId: 'bad id' }); return o.connected && o.dms && o.channelId === '' && o.events.digest && o.events.celebrate && o.events.status; })());
t('the admin page can only set channel, DMs and events',
  (() => { const o = S.cleanAdminSettings({ channelId: 'C0123ABC', channelName: '#learn<b>', dms: false, events: { digest: false }, teamId: 'T9', token: 'x' });
    return o.channelId === 'C0123ABC' && o.channelName === 'learnb' && o.dms === false && o.events.digest === false && o.events.celebrate === true && !('teamId' in o) && !('token' in o); })());
t('working hours are 8am to 6pm', !S.inHours(7) && S.inHours(8) && S.inHours(17) && !S.inHours(18));

/* ---------------- a person's events */
const first = S.personEvents({ progress: { courses: { 'discovery-novice': { completed: all(5) } }, assessmentResult: { submittedAt: '2026-10-01T10:00:00Z' } }, state: null, assignments: [], nowMs: NOW, todayIso: TODAY });
t('the first look sends nothing and records where they are', first.events.length === 0 && first.state.seen === TODAY && first.state.courses.join() === 'discovery-novice' && first.state.skillAt === '2026-10-01T10:00:00Z');

const prog = { courses: { 'discovery-novice': { completed: all(5) }, 'strategy-novice': { completed: all(5) }, 'execution-novice': { completed: [1, 2] } },
  assessmentResult: { submittedAt: '2026-11-29T10:00:00Z', tier: 'Moderate Experience', overallPct: 55 }, lessonLog: { '2026-11-29': 2 } };
const asg = [{ id: 'a1', course: 'execution-novice', due: '2026-12-03', note: 'Before planning' }, { id: 'a2', course: 'strategy-novice', due: '', note: '' }];
const r = S.personEvents({ progress: prog, state: first.state, assignments: asg, nowMs: NOW, todayIso: TODAY });
const kinds = r.events.map(e => e.kind).sort().join();
t('a newly finished course, a new skill check, a new assignment and a due date', kinds === 'assigned,course,due,skill', kinds);
t('an assignment already finished is not announced', !r.events.some(e => e.kind === 'assigned' && e.course === 'strategy-novice'));
t('due in 3 days, with lessons left', r.events.some(e => e.kind === 'due' && e.days === 3 && e.left === 3));
const again = S.personEvents({ progress: prog, state: r.state, assignments: asg, nowMs: NOW + 3600000, todayIso: TODAY });
t('nothing is sent twice', again.events.length === 0, again.events.map(e => e.kind).join());
const twoDays = S.personEvents({ progress: prog, state: r.state, assignments: asg, nowMs: NOW + 2 * DAY, todayIso: '2026-12-02' });
t('the 1-day reminder comes on its own day', twoDays.events.length === 1 && twoDays.events[0].kind === 'due' && twoDays.events[0].days === 1);

/* ---------------- nudges */
const quiet = { courses: {}, lessonLog: { '2026-11-01': 1 }, studyPlan: { list: [{ d: 'x', items: [] }] } };
const base = S.personEvents({ progress: quiet, state: null, assignments: [], nowMs: NOW, todayIso: TODAY }).state;
let n = S.personEvents({ progress: quiet, state: base, assignments: [], nowMs: NOW, todayIso: TODAY });
t('7+ quiet days with a plan: a nudge', n.events.length === 1 && n.events[0].kind === 'nudge' && n.events[0].days >= 7);
S.afterSend(n.state, n.events, new Date(NOW).toISOString());
const n2 = S.personEvents({ progress: quiet, state: n.state, assignments: [], nowMs: NOW + 3 * DAY, todayIso: '2026-12-03' });
t('no second nudge within a week', n2.events.length === 0);
let st = n.state, cnt = 1;
for (let w = 1; w <= 5; w++) {
  const x = S.personEvents({ progress: quiet, state: st, assignments: [], nowMs: NOW + w * 7 * DAY, todayIso: 'w' + w });
  if (x.events.length) { cnt++; S.afterSend(x.state, x.events, new Date(NOW + w * 7 * DAY).toISOString()); }
  st = x.state;
}
t('nudges stop after 3 with no response', cnt === 3, String(cnt));
const back = Object.assign({}, quiet, { lessonLog: { '2026-11-01': 1, '2027-01-20': 1 } });
const x = S.personEvents({ progress: back, state: st, assignments: [], nowMs: Date.parse('2027-01-28T17:00:00Z'), todayIso: '2027-01-28' });
t('coming back resets the count, so a later quiet spell can nudge again', x.state.nudges === 0 && x.events.length === 1);
const noPlan = S.personEvents({ progress: { lessonLog: { '2026-11-01': 1 } }, state: Object.assign({}, base), assignments: [], nowMs: NOW, todayIso: TODAY });
t('no plan and nothing assigned: no nudge', noPlan.events.length === 0);

/* ---------------- limits */
const ev = [{ kind: 'course' }, { kind: 'nudge' }, { kind: 'due' }];
t('important only drops the celebration and the nudge, keeps the due date',
  (() => { const p = S.pickForPerson(ev, { slack: 'important', slackNudge: 'weekly' }, 0, 10); return p.send.map(e => e.kind).join() === 'due' && p.drop.length === 2; })());
t('2 a day for ordinary news', S.pickForPerson([{ kind: 'course' }], { slack: 'all', slackNudge: 'weekly' }, 2, 10).send.length === 0 && S.pickForPerson([{ kind: 'course' }], { slack: 'all', slackNudge: 'weekly' }, 1, 10).send.length === 1);
t('essential news can go up to 4 a day', S.pickForPerson([{ kind: 'due' }], { slack: 'all', slackNudge: 'weekly' }, 3, 10).send.length === 1 && S.pickForPerson([{ kind: 'due' }], { slack: 'all', slackNudge: 'weekly' }, 4, 10).send.length === 0);
t('nothing when the company has used today\'s allowance', S.pickForPerson([{ kind: 'due' }], { slack: 'all', slackNudge: 'weekly' }, 0, 0).send.length === 0);

/* ---------------- messages */
const m = S.dmMessage(r.events, { site: 'https://assessment.productadvisory.co/', name: 'Dana Lee', settingsUrl: 'https://assessment.productadvisory.co/email-settings?u=x&k=y' });
const js = JSON.stringify(m);
t('one message with a greeting, every item, a link and the settings link',
  m.blocks[0].text.text.startsWith('Hi Dana,') && /finished \*Product Strategy/.test(js) && /due in 3 days/.test(js) && m.blocks[1].text.text.includes('lesson?course=execution-novice') && !js.includes('"button"') && js.includes('Notification settings'));
t('the fallback text has no Slack markup', !/[*<>]|:[a-z_]+:/.test(m.text), m.text);
t('links point at the learning site', !/productadvisory\.co\/(?!email-settings|lesson|my-learning|lms-dashboard)/.test(js.replace(/assessment\.productadvisory\.co/g, 'A')) && js.includes('assessment.productadvisory.co'));
t('names are escaped', JSON.stringify(S.dmMessage([{ kind: 'assigned', course: 'discovery-novice', due: '', note: '<b>&' }], { site: '/', name: '<x>', settingsUrl: '/s' })).includes('&lt;b&gt;&amp;'));

const te = S.teamEvents({ assignments: [{ id: 'a1', course: 'execution-novice', due: '2026-12-03' }], todayIso: TODAY, state: null,
  people: [{ uid: 'u1', name: 'Ana', shares: true, courses: { 'execution-novice': { completed: all(5) } }, newlyFinished: ['execution-novice'] },
    { uid: 'u2', name: 'Ben', shares: false, courses: {}, newlyFinished: ['discovery-novice'] }, { uid: 'u3', name: 'Cy', shares: true, courses: {}, newlyFinished: [] }] });
t('the channel celebrates only people who share progress', te.events.filter(e => e.kind === 'celebrate').length === 1 && te.events[0].name === 'Ana');
t('assignment status 3 days before it is due', te.events.some(e => e.kind === 'status' && e.finished === 1 && e.people === 3));
t('and only once', S.teamEvents({ assignments: [{ id: 'a1', course: 'execution-novice', due: '2026-12-03' }], todayIso: TODAY, state: te.state, people: [{ uid: 'u1', name: 'A', shares: true, courses: {} }] }).events.length === 0);
const cm = S.channelMessage(te.events, { site: '/', companyUrl: '/company?org=o1' });
t('one channel post', /Ana finished/.test(cm.blocks[0].text.text) && /1 of 3 have finished/.test(cm.blocks[0].text.text));
const dg = S.digestMessage({ orgName: 'Acme', headline: 'Steady week', tiles: [{ label: 'People', n: 8 }], highlights: [{ text: 'Two finished' }], url: '/company?org=o1#reportCard' });
t('the weekly digest has a header, numbers and a dashboard link (no buttons)', dg.blocks[0].type === 'header' && dg.blocks.some(b => b.fields) && dg.blocks.some(b => b.text && b.text.text.includes('company?org=o1#reportCard|Open the company dashboard')) && !JSON.stringify(dg).includes('"button"'));
t('the digest goes on Mondays, once', S.digestDue(NOW, -480, '') && !S.digestDue(NOW, -480, '2026-11-30') && !S.digestDue(NOW + DAY, -480, ''));

/* ---------------- connecting */
const u = S.authorizeUrl('123.456', 'https://assessment.productadvisory.co/slack-connected', 'abc.def');
t('the Add to Slack link asks for the bot permissions only', u.startsWith('https://slack.com/oauth/v2/authorize?') && u.includes('chat%3Awrite') && u.includes('users%3Aread.email') && !u.includes('user_scope'));
t('a state is good for 15 minutes, for the same person',
  S.stateOk({ k: 'org', u: 'u1', o: 'org1', t: NOW }, 'u1', NOW + 60000) && !S.stateOk({ k: 'org', u: 'u1', o: 'org1', t: NOW }, 'u2', NOW) &&
  !S.stateOk({ k: 'org', u: 'u1', o: 'org1', t: NOW }, 'u1', NOW + 16 * 60000) && !S.stateOk({ k: 'org', u: 'u1', o: '', t: NOW }, 'u1', NOW) && S.stateOk({ k: 'me', u: 'u1', t: NOW }, 'u1', NOW));

const man = JSON.parse(fs.readFileSync(new URL('../docs/slack-app-manifest.json', import.meta.url), 'utf8'));
t('the Slack app manifest asks for exactly the permissions the code uses', JSON.stringify(man.oauth_config.scopes.bot.slice().sort()) === JSON.stringify(S.SCOPES.slice().sort()));
t('and sends people back to the learning site', man.oauth_config.redirect_urls.join() === 'https://assessment.productadvisory.co/slack-connected' && man.settings.token_rotation_enabled === false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
