// Tests for whats-new-core.js and whats-new-data.js (the What's new page, its header count and the Slack builder).
// Run:  node tests/whats-new-core.test.mjs
import fs from 'node:fs';
import '../whats-new-core.js';
globalThis.window = globalThis;
await import('../whats-new-data.js');
const W = globalThis.WhatsNewCore, DATA = globalThis.PA_WHATS_NEW;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2010-\u2015\u2212]/;

console.log('--- the data ---');
t('every entry is complete and valid', DATA.every(W.valid), DATA.filter(x => !W.valid(x)).map(x => x.id).join());
t('ids are unique', new Set(DATA.map(x => x.id)).size === DATA.length);
t('every entry names its category and kind', DATA.every(x => W.CATS.includes(x.cat) && W.KINDS.includes(x.kind)));
t('visible text has no hyphens or dashes', DATA.every(x => !DASH.test(x.title) && !DASH.test(x.summary)), DATA.filter(x => DASH.test(x.title + x.summary)).map(x => x.id).join());
t('local links point at real pages', DATA.filter(x => x.url.startsWith('/')).every(x => { const p = x.url.split(/[?#]/)[0]; return p === '/' || fs.existsSync(p.slice(1) + '.html'); }), DATA.map(x => x.url).join());

console.log('--- the list ---');
const items = [
  { id: 'a', date: '2026-12-01', cat: 'Toolkit', kind: 'New', title: 'A', summary: 'a', url: '/' },
  { id: 'b', date: '2026-12-05', cat: 'Guide', kind: 'Fixed', title: 'B', summary: 'b', url: '/guides' },
  { id: 'c', date: '2026-12-05', cat: 'Cohort', title: 'C', summary: 'c', url: 'https://example.com/x' },
  { id: 'future', date: '2099-01-01', cat: 'Guide', title: 'F', summary: 'f', url: '/' },
  { id: 'a', date: '2026-12-09', cat: 'Toolkit', title: 'dupe', summary: 'x', url: '/' },
  { id: 'bad', date: '2026-12-05', cat: 'Blog', title: 'X', summary: 'x', url: '/' },
  { id: 'js', date: '2026-12-05', cat: 'Guide', title: 'X', summary: 'x', url: 'javascript:alert(1)' }
];
const now = Date.parse('2026-12-27T12:00:00Z');
const l = W.list(items, now);
t('newest first, ties keep their order', l.map(x => x.id).join() === 'b,c,a', l.map(x => x.id).join());
t('future, duplicate, unknown category and unsafe links are dropped', !l.some(x => ['future', 'bad', 'js'].includes(x.id)) && l.length === 3);
t('grouped by day', JSON.stringify(W.groups(l).map(g => [g.date, g.items.length])) === '[["2026-12-05",2],["2026-12-01",1]]');
t('counts per filter', JSON.stringify(W.counts(l)) === '{"All":3,"Toolkit":1,"Guide":1,"Assessment":0,"Cohort":1}');
t('filter by category, and an unknown one shows all', W.byCat(l, 'Guide').length === 1 && W.byCat(l, 'Nope').length === 3);
t('day labels read as words', W.longDate('2026-12-17') === 'Thursday 17 December 2026' && W.updatesLabel(1) === '1 update' && W.updatesLabel(3) === '3 updates');

console.log('--- unread state ---');
let st = W.readState(null);
t('a first visit: everything is new', W.unseen(l, st).length === 3);
t('the badge shows only when something is unseen', W.badge(0) === '' && W.badge(3) === '3' && W.badge(12) === '9+' && W.badgeLabel(0) === '' && W.badgeLabel(1) === '1 new update');
st = W.markSeen(st, l);
t('after a visit: nothing is new, and the count goes away', W.unseen(l, st).length === 0 && W.badge(W.unseen(l, st).length) === '');
const later = W.list(items.concat([{ id: 'd', date: '2026-12-20', cat: 'Assessment', title: 'D', summary: 'd', url: '/' }]), now);
t('a new entry counts as one unseen', W.unseen(later, W.readState(JSON.stringify(st))).map(x => x.id).join() === 'd');
t('broken saved state is treated as empty', W.readState('{nope').seen.length === 0 && W.readState({ seen: [1, 'a'] }).seen.join() === 'a');
t('the saved state stays small', W.markSeen({ seen: Array.from({ length: 300 }, (_, i) => 'x' + i) }, l).seen.length === 200);

console.log('--- Slack learning notification ---');
const sp = W.slackPayload(l, { site: 'https://assessment.example' });
t('a header, one section per entry and a footer', sp.blocks[0].type === 'header' && sp.blocks.filter(b => b.type === 'section').length === 3 && sp.blocks[sp.blocks.length - 1].type === 'context');
t('local links become full addresses; outside ones are kept', JSON.stringify(sp).includes('https://assessment.example/guides') && JSON.stringify(sp).includes('https://example.com/x'));
t('only entries after "since", and none means no message', W.slackPayload(l, { since: '2026-12-02' }).blocks.filter(b => b.type === 'section').length === 2 && W.slackPayload(l, { since: '2026-12-30' }) === null);
t('Slack markup in an entry is escaped', W.slackPayload([{ id: 'z', date: '2026-12-01', cat: 'Guide', title: 'A <b>|c', summary: '<!channel> & co', url: '/' }]).blocks[1].text.text.includes('&lt;!channel&gt; &amp; co'));
t('the header text has no hyphens or dashes', !DASH.test(sp.blocks[0].text.text));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
