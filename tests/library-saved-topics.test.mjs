// Tests for the Saved Library (saved-core.js), Topics (topics-core.js), Compass tailoring (tailor-core.js) and the
// weekly Slack prompt (community-core.js). Run:  node tests/library-saved-topics.test.mjs
import fs from 'node:fs';
import '../saved-core.js';
import '../topics-core.js';
import '../tailor-core.js';
import '../community-core.js';
const S = globalThis.SavedCore, T = globalThis.TopicsCore, TL = globalThis.CompassTailor, C = globalThis.CommunityCore;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2010-\u2015\u2212]/;
const rules = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

console.log('--- Saved Library ---');
t('an id is the type and a slug of the ref', S.itemId('guide', 'discovery-novice') === 'guide_discovery_novice' && S.itemId('compass', 'Ab12Cd34Ef') === 'compass_ab12cd34ef');
t('an unknown type has no id', S.itemId('video', 'x') === null && S.itemId('guide', '***') === null);
t('ids match the rules pattern', S.validId('toolkit_scorecard') && !S.validId('toolkit_') && !S.validId('other_x') && !S.validId('guide_A'));
t('only links inside Learning are kept', S.localUrl('/lesson?course=a-novice&lesson=1') === '/lesson?course=a-novice&lesson=1' && S.localUrl('https://evil.example/x') === null &&
  S.localUrl('//evil.example') === null && S.localUrl('javascript:alert(1)') === null && S.localUrl('/a/../b') === null);
t('a .html link is cleaned', S.localUrl('/framework.html#discovery') === '/framework#discovery');
const p = S.pack({ type: 'framework', ref: 'aiIndividual', title: 'AI Fluency \u2014 Individual', url: '/framework#aiIndividual', note: 'Framework area' });
t('pack keeps type, ref, title, url and note', p && p.id === 'framework_aiindividual' && p.data.title === 'AI Fluency, Individual' && p.data.note === 'Framework area' && Object.keys(p.data).length === 5);
t('pack drops an empty note', !('note' in S.pack({ type: 'toolkit', ref: 'bbp', title: 'BBP', url: '/my-tools?new=bbp' }).data));
t('pack refuses a missing title or a bad url', S.pack({ type: 'toolkit', ref: 'x', title: ' ', url: '/x' }) === null && S.pack({ type: 'toolkit', ref: 'x', title: 'X', url: 'x' }) === null);
t('a long title is cut to the rules limit', S.pack({ type: 'guide', ref: 'g', title: 'x'.repeat(300), url: '/g' }).data.title.length === S.TITLE_MAX && /title\.size\(\) <= 120/.test(rules));
t('Trade-offs reads as Trade offs', S.label('Prioritization & Trade-offs') === 'Prioritization & Trade offs');
const list = S.sortItems([
  { id: 'guide_a', type: 'guide', title: 'A', url: '/a', savedAt: 100 },
  { id: 'toolkit_b', type: 'toolkit', title: 'B', url: '/b', savedAt: 300 },
  { id: 'toolkit_b', type: 'toolkit', title: 'B again', url: '/b', savedAt: 50 },
  { id: 'bad', type: 'guide', title: 'Bad', url: '/c', savedAt: 999 },
  { id: 'compass_c', type: 'compass', title: 'C', url: 'https://x.example', savedAt: 999 },
  { id: 'framework_d', type: 'framework', title: 'D', url: '/d', savedAt: { seconds: 0.2 } }
]);
t('the list is valid items only, newest first, one each', list.map((x) => x.id).join() === 'toolkit_b,framework_d,guide_a', list.map((x) => x.id).join());
const c = S.counts(list);
t('counts per type', c.all === 3 && c.toolkit === 1 && c.framework === 1 && c.guide === 1 && c.compass === 0);
t('filter by type', S.byType(list, 'toolkit').length === 1 && S.byType(list, 'all').length === 3);
t('search finds by title and type', S.search(list, 'toolkit').length === 1 && S.search(list, 'zz').length === 0 && S.search(list, ' ').length === 0);
t('empty states for signed out, nothing saved and one type', S.emptyText(false) === S.EMPTY_OUT && S.emptyText(true) === S.EMPTY && S.emptyText(true, 'compass') === S.EMPTY_TYPE.compass);
t('the rules allow the same five types', /d\.type in \['guide', 'toolkit', 'framework', 'template', 'compass'\]/.test(rules));

console.log('--- Topics ---');
t('four columns with the agreed names', T.COLUMNS.map((x) => x.t).join('|') === 'Strategy and Delivery|Discovery, Design and AI|Growth and Markets|Careers and Leadership');
t('every lane has at least one area and a unique id', (() => { const ids = T.lanes().map((l) => l.id); return T.lanes().every((l) => l.areas.length && l.areas.every((a) => T.AREA[a])) && new Set(ids).size === ids.length; })());
t('every area appears in some lane', Object.keys(T.AREA).every((a) => T.lanes().some((l) => l.areas.includes(a))));
t('every toolkit a lane names exists', T.lanes().every((l) => l.tools.every((id) => T.toolkit(id))));
t('every link stays inside Learning', T.lanes().every((l) => T.laneLinks(l, 'moderate').every((k) => k.u.startsWith('/') && !k.u.startsWith('//'))));
t('courses open at the learner level', T.laneLinks(T.lanes()[0], 'experienced').some((k) => k.u === '/lesson?course=strategy-experienced&lesson=1'));
t('tier names map to levels', T.levelOf('Lots of Experience') === 'experienced' && T.levelOf('Advanced Experience') === 'advanced' && T.levelOf('') === 'novice');
t('filter by words', T.filter('roadmap').some((l) => l.id === 'roadmaps') && T.filter('nothingmatches').length === 0 && T.filter('').length === T.lanes().length);
t('filter by area', T.filter('', 'aiOrg').every((l) => l.areas.includes('aiOrg')) && T.filter('', 'aiOrg').length >= 1);
t('palette rows cover toolkits and topics', T.paletteRows().filter((r) => r.g === 'Toolkits').length === T.TOOLKITS.length && T.paletteRows().some((r) => r.u === '/topics#roadmaps'));

console.log('--- Compass tailoring ---');
const prog = { assessmentResult: { categoryPct: { discovery: 40, strategy: 80, prioritization: 55, execution: 70, stakeholder: 90, aiIndividual: 30, aiOrg: 60 }, tier: 'Moderate Experience' },
  goals: { focus: ['prioritization', 'discovery', 'nope'] }, profile: { jobTitle: 'Fake Title', phone: '555 0100' } };
const tl = TL.fromProgress(prog);
t('only scores, level and known focus areas are read', tl.level === 'moderate' && tl.focus.join() === 'prioritization,discovery' && !('profile' in tl) && JSON.stringify(tl).indexOf('Fake') < 0);
t('first area is the lowest focus area', TL.firstArea(tl) === 'discovery');
t('without focus areas, the lowest area', TL.firstArea(TL.fromProgress({ assessmentResult: prog.assessmentResult })) === 'aiIndividual');
t('focus scores feed the Next best artifact', Object.keys(TL.focusPct(tl)).join() === 'prioritization,discovery');
const pr = TL.prompts(tl);
t('three tailored starters', pr.length === 3 && /Customer and Market Discovery/.test(pr[0]) && /an intermediate drill on Prioritization/.test(pr[1]) && /Stakeholder/.test(pr[2]), pr.join(' | '));
t('the summary names what it used', /assessment scores/.test(TL.summary(tl)) && /Moderate Experience/.test(TL.summary(tl)) && /focus on Prioritization and Trade offs and Customer/.test(TL.summary(tl)));
t('nothing known, nothing tailored', TL.prompts(TL.fromProgress({})).length === 0 && TL.summary(TL.fromProgress(null)) === '');
t('focus only still gives a starter', TL.prompts(TL.fromProgress({ goals: { focus: ['aiOrg'] } })).length === 1);
t('turned off reads as off', TL.isOff('off') && !TL.isOff(null));
t('tailored words use no hyphens or dashes', pr.concat([TL.summary(tl)]).every((s) => !DASH.test(s)));

console.log('--- Slack community prompt ---');
const a = C.promptFor(new Date(Date.UTC(2026, 0, 5))), b = C.promptFor(new Date(Date.UTC(2026, 0, 11, 23))), d = C.promptFor(new Date(Date.UTC(2026, 0, 12)));
t('one prompt per week, the same all week', a.t === b.t && a.t !== d.t && a.week === 0 && d.week === 1);
t('weeks before the start still pick a prompt', !!C.promptFor(new Date(Date.UTC(2025, 5, 1))).t);
t('the channel link', C.slackLink({ teamId: 'T0FAKE123', channelId: 'C0FAKE456' }) === 'https://app.slack.com/client/T0FAKE123/C0FAKE456');
t('the thread link when the script recorded one', C.slackLink({ teamId: 'T0FAKE123', channelId: 'C0FAKE456', promptThread: '1700000000.000200' }) === 'https://app.slack.com/client/T0FAKE123/C0FAKE456/thread/C0FAKE456-1700000000.000200' &&
  C.linkLabel({ promptThread: '1700000000.000200' }) === 'Join the thread in Slack');
t('no link without a valid connection', C.slackLink(null) === null && C.slackLink({ teamId: 'T0FAKE123', channelId: '' }) === null && C.slackLink({ teamId: 'x"><script', channelId: 'C0FAKE456' }) === null);
const pl = C.payload(a, 'https://assessment.productadvisory.co/topics');
t('the Slack payload has text, the prompt and a link (no button)', pl.text.includes(a.t) && pl.blocks.length === 3 && /\/topics\|Open Topics in Learning/.test(pl.blocks[2].text.text) && !JSON.stringify(pl).includes('"button"') && pl.unfurl_links === false);
t('the link reads Open Topics in Learning', /\|Open Topics in Learning \u2192>/.test(pl.blocks[2].text.text));
t('the payload drops a link outside Learning', C.payload(a, 'https://evil.example').blocks.length === 2);
// the hourly Slack run posts it once a week and remembers the thread (Code.gs section 21)
const wk = C.promptFor(new Date('2026-12-28T15:00:00Z')).week;
t('the prompt is due when this week has not been posted', C.promptDue(new Date('2026-12-28T15:00:00Z'), wk - 1)?.week === wk && C.promptDue(new Date('2026-12-28T15:00:00Z'), undefined)?.week === wk);
t('and not again the same week', C.promptDue(new Date('2026-12-30T15:00:00Z'), wk) === null);
t('the next Monday it is due again, with the next prompt', C.promptDue(new Date('2027-01-04T15:00:00Z'), wk)?.week === wk + 1);
t('the thread is Slack\u2019s ts from a good reply only', C.threadOf({ ok: true, ts: '1798387200.123456' }) === '1798387200.123456' && C.threadOf({ ok: false, ts: '1798387200.123456' }) === null && C.threadOf({ ok: true, ts: 'x' }) === null && C.threadOf(null) === null);
const gs = fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');
const ng = fs.readFileSync(new URL('../apps-script/notify.gs', import.meta.url), 'utf8');
t('notify.gs carries community-core.js', ng.includes('----- community-core.js -----') && ng.includes('function promptDue('));
t('the Slack run posts the prompt, honours the slackPrompts switch, claims it once and saves the thread',
  /CommunityCore\.promptDue\(nowMs, ost\.promptWeek\)/.test(gs) && /feat\.slackPrompts === false/.test(gs) && /notifyClaim_\('slackprompt_' \+ o \+ '_' \+ due\.week/.test(gs)
  && /slackPatch_\('orgSlack\/' \+ encodeURIComponent\(o\), \{ promptThread: thread, promptWeek: due\.week \}\)/.test(gs) && /dry \? null : CommunityCore\.threadOf\(r3\)/.test(gs));
t('prompts and labels use no hyphens or dashes', C.PROMPTS.every((x) => !DASH.test(x.t)) && !DASH.test(C.linkLabel({})) && !DASH.test(pl.blocks[1].elements[0].text));

console.log('--- visible words ---');
const ui = ['saved-ui.js', 'saved-page.js', 'topics-page.js', 'community-ui.js', 'saved.html', 'topics.html'].map((f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
const shown = [...ui.matchAll(/(?:aria-label|title|placeholder)="([^"$]+)"|<h[12][^>]*>([^<]+)<|'(Saved|Save|Remove|Nothing [^']+|Topics are switched off|Saved is switched off|Every assessment area|Toolkits)'/g)].map((m) => m[1] || m[2] || m[3]);
t('labels, headings and empty states have no hyphens or dashes', shown.length > 8 && shown.every((s) => !DASH.test(s)), shown.filter((s) => DASH.test(s)).join(' | '));
t('labels in the core files have no hyphens or dashes', [S.EMPTY, S.EMPTY_OUT].concat(Object.values(S.LABEL), Object.values(S.ONE), Object.values(S.EMPTY_TYPE), T.COLUMNS.map((x) => x.t),
  T.lanes().map((l) => l.t + ' ' + l.s), T.TOOLKITS.map((k) => k.t + ' ' + k.s), Object.values(T.AREA)).every((s) => !DASH.test(s)));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
