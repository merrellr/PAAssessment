// Tests for habit-core.js (the Weekly Product Habit Loop).   Run:  node --experimental-default-type=module tests/habit-core.test.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const H = require('../habit-core.js');

let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const at = (y, m, d, h = 12) => new Date(Date.UTC(y, m - 1, d, h));

console.log('--- weeks and challenges ---');
t('week 0 starts on Monday 5 January 2026', H.weekIndex(at(2026, 1, 5, 0)) === 0 && H.weekIndex(at(2026, 1, 4, 23)) === -1 && H.weekStart(0) === '2026-01-05');
t('the challenge changes on Monday, not before', H.challengeFor(at(2026, 12, 27)).id !== H.challengeFor(at(2026, 12, 28)).id && H.challengeFor(at(2026, 12, 21)).id === H.challengeFor(at(2026, 12, 27)).id);
require('../community-core.js');
t('uses the same weeks as the community prompt', [at(2026, 1, 5), at(2026, 6, 30), at(2026, 12, 28)].every((d) => globalThis.CommunityCore.weekIndex(d) === H.weekIndex(d)));
t('each challenge is a tool, a lesson or a pack, with a link inside the site', H.CHALLENGES.every((c) => ['tool', 'article', 'pack'].includes(c.kind) && /^\/[a-z-]/.test(c.url) && c.label && c.title && c.body));
t('every kind is used', ['tool', 'article', 'pack'].every((k) => H.CHALLENGES.some((c) => c.kind === k)));
t('ids are unique', new Set(H.CHALLENGES.map((c) => c.id)).size === H.CHALLENGES.length);
const packIds = (fs.readFileSync(new URL('../downloads-core.js', import.meta.url), 'utf8').match(/id: '(pack_[a-z_]+)'/g) || []).map((s) => s.slice(5, -1));
t('pack challenges point at real packs', H.CHALLENGES.filter((c) => c.kind === 'pack').every((c) => packIds.includes(c.url.split('#')[1])), packIds.join());

console.log('--- completing and the streak ---');
const now = at(2026, 12, 23), w = H.weekIndex(now);
const p1 = H.complete({}, now);
t('completing gives one entry for this week, with the time', p1 && Object.keys(p1.habits).join() === String(w) && /^2026-12-23T/.test(p1.habits[w]));
t('completing twice does nothing', H.complete(p1.habits, now) === null);
t('before week 0 there is nothing to complete', H.complete({}, at(2025, 12, 1)) === null);
const iso = '2026-01-01T00:00:00.000Z', h3 = { [w]: iso, [w - 1]: iso, [w - 2]: iso, [w - 4]: iso };
t('three weeks in a row', H.streak(h3, now) === 3);
t('the streak holds while this week is still open', H.streak({ [w - 1]: iso, [w - 2]: iso }, now) === 2);
t('a missed week ends it', H.streak({ [w - 2]: iso }, now) === 0);
t('state shows done, streak and total', (() => { const s = H.state(h3, now); return s.done && s.streak === 3 && s.total === 4 && s.challenge.week === w; })());
t('bad entries are ignored', Object.keys(H.clean({ abc: iso, 5: 'yesterday', 6: 7, 7: iso })).join() === '7');
const many = {}; for (let i = 0; i < 80; i++) many[i] = iso;
t('only the newest ' + H.MAX_WEEKS + ' weeks are kept', Object.keys(H.clean(many)).length === H.MAX_WEEKS && H.clean(many)[79] && !H.clean(many)[0]);

console.log('--- the team line and Slack ---');
t('team line: none yet', /No one/.test(H.teamLine(0, 12)));
t('team line: one person', H.teamLine(1, 12) === '1 of 12 people on your team has completed this week\u2019s challenge.' && H.teamLine(1, 0) === '1 person on your team has completed this week\u2019s challenge.');
t('team line: several', H.teamLine(5, 12) === '5 of 12 people on your team have completed this week\u2019s challenge.');
t('streak line', H.streakLine(0) === 'Start a streak this week' && H.streakLine(1) === '1 week in a row' && H.streakLine(4) === '4 weeks in a row');
const sl = H.slackHabit(now, 'https://evil.example/');
t('the Slack block links only to the site', sl.url === 'https://assessment.productadvisory.co/lms-dashboard#weeklyHabit' && sl.t === H.challengeFor(now).title);

const pay = globalThis.CommunityCore.payload(globalThis.CommunityCore.promptFor(now), 'https://assessment.productadvisory.co/topics', sl);
t('the weekly Slack message carries the challenge with a link to the card', JSON.stringify(pay).includes(sl.t) && pay.blocks.some((b) => b.text && b.text.text.includes('<' + sl.url + '|Open the challenge')) && !JSON.stringify(pay).includes('"button"'));
t('without a challenge (habit switched off) the message is unchanged', !JSON.stringify(globalThis.CommunityCore.payload(globalThis.CommunityCore.promptFor(now), '', null)).includes('micro challenge'));
t('a challenge linking off the site is dropped', !JSON.stringify(globalThis.CommunityCore.payload(globalThis.CommunityCore.promptFor(now), '', { t: 'x', url: 'https://evil.example/' })).includes('evil'));

console.log('--- no dashes in what people see ---');
const visible = [].concat(...H.CHALLENGES.map((c) => [c.title, c.body, c.label]), Object.values(H.TEXT).filter((v) => typeof v === 'string'), Object.values(H.TEXT.kind), [H.teamLine(0, 1), H.teamLine(3, 9), H.streakLine(2)]);
const dashed = visible.filter((s) => /[-\u2013\u2014]/.test(s));
t('no hyphens, en dashes or em dashes', dashed.length === 0, dashed.join(' | '));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
