// Tests for compass-history-core.js (Compass's saved chats: titles, ids, what is kept of a message, the chat list).
// Run:  node tests/compass-history-core.test.mjs
import fs from 'node:fs';
import '../compass-history-core.js';
const H = globalThis.CompassHistory;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2010-\u2015\u2212]/;

console.log('--- titles ---');
t('a short first question is the title', H.autoTitle('How do I run a discovery interview?') === 'How do I run a discovery interview');
t('spaces and line breaks are folded', H.autoTitle('  Spot   the\nproduct bias  ') === 'Spot the product bias');
t('a long question is cut at a word, with an ellipsis', (() => { const x = H.autoTitle('What should I put in my AI feature evaluation plan before we ship the assistant to every customer next quarter'); return x.length <= 61 && x.endsWith('…') && !/\s…$/.test(x); })(), H.autoTitle('What should I put in my AI feature evaluation plan before we ship the assistant to every customer next quarter'));
t('an empty question gives New chat', H.autoTitle('   ') === 'New chat' && H.autoTitle('?!') === 'New chat');
t('a rename is trimmed and capped at 80', H.cleanTitle('  My chat  ') === 'My chat' && H.cleanTitle('x'.repeat(90)).length === 80);
t('an empty rename is refused', H.cleanTitle('   ') === null);

console.log('--- ids ---');
const id = H.newId();
t('a new id is 20 letters and digits', /^[A-Za-z0-9]{20}$/.test(id) && H.validId(id));
t('ids differ', H.newId() !== H.newId());
t('ids the rules refuse are not valid here', !H.validId('short') && !H.validId('has/slash00000') && !H.validId(null));
t('message ids keep the order', H.msgId(0) === 'm000' && H.msgId(7) === 'm007' && H.msgId(399) === 'm399' && H.msgId(10) > H.msgId(9));
t('the limits match firestore.rules', (() => {
  const r = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  return r.includes('messageCount <= ' + H.MAX_MSGS) && r.includes('d.n < ' + H.MAX_MSGS) && r.includes('d.title.size() <= ' + H.TITLE_MAX) && r.includes("cid.matches('^[A-Za-z0-9]{8,32}$')");
})());

console.log('--- tags ---');
t('a guide and an area become tags', JSON.stringify(H.tagsFor({ area: 'aiOrg', path: '/guides', search: '?g=first-week' })) === '["area:aiorg","guide:first_week"]');
t('a lesson page is tagged with its course', JSON.stringify(H.tagsFor({ path: '/lesson', search: '?course=discovery-novice&lesson=2' })) === '["lesson:discovery_novice"]');
t('no context, no tags', H.tagsFor({}).length === 0 && H.tagsFor().length === 0);
t('at most four tags, no repeats', H.tagsFor({ area: 'x', path: '/guides', search: '?g=x', page: 'x' }).length <= 4 && new Set(H.tagsFor({ area: 'a', page: 'a' })).size === 2);

console.log('--- messages ---');
const u = H.packMsg({ r: 'u', t: 'What is a good problem statement?' }, 0);
t('a question keeps its words and order', u.r === 'u' && u.n === 0 && u.t.startsWith('What') && !('src' in u));
const a = H.packMsg({ r: 'a', t: 'Start with the user [1].', cited: [1, 9, 'x'], src: [{ t: 'Lesson: Problems', u: '/lesson/discovery-novice', extra: 'dropped' }], local: true }, 1);
t('an answer keeps its sources and only real citations', a.src.length === 1 && a.src[0].u === '/lesson/discovery-novice' && !('extra' in a.src[0]) && JSON.stringify(a.cited) === '[1]' && a.local === true);
t('an error reply is not kept', H.packMsg({ r: 'a', err: 'offline' }, 2) === null);
t('long words are cut to what the rules allow', H.packMsg({ r: 'u', t: 'x'.repeat(7000) }, 3).t.length === 6000);
t('a stored message reads back the same', (() => { const m = H.unpackMsg(a); return m.r === 'a' && m.t === a.t && m.src[0].t === 'Lesson: Problems' && m.cited[0] === 1 && m.local; })());
t('only the fields the rules allow are written', [u, a].every((d) => Object.keys(d).every((k) => ['r', 't', 'n', 'cited', 'src', 'local', 'fallback'].includes(k))));

console.log('--- the chat list ---');
const list = H.sortChats([
  { id: 'aaaaaaaaaa', title: 'Old', updatedAt: 1000 },
  { id: 'bbbbbbbbbb', title: '', updatedAt: 3000 },
  { id: 'bad', title: 'Bad id', updatedAt: 9000 },
  { id: 'cccccccccc', title: 'Middle', updatedAt: { toMillis: () => 2000 } }
]);
t('newest first, bad ids dropped', list.map((c) => c.id).join() === 'bbbbbbbbbb,cccccccccc,aaaaaaaaaa');
t('a chat without a title shows New chat', list[0].title === 'New chat');
t('a changed chat moves to the top', H.upsert(list, { id: 'aaaaaaaaaa', title: 'Old', updatedAt: 5000 })[0].id === 'aaaaaaaaaa');
t('a deleted chat leaves the list', H.upsert(list, { id: 'cccccccccc' }, true).every((c) => c.id !== 'cccccccccc'));
const now = new Date(2026, 11, 27, 15, 0).getTime();
t('today, yesterday, a weekday, a date', H.whenLabel(now - 3600e3, now) === 'Today' && H.whenLabel(now - 864e5, now) === 'Yesterday' &&
  H.whenLabel(new Date(2026, 11, 23, 9).getTime(), now) === 'Wednesday' && H.whenLabel(new Date(2026, 10, 2).getTime(), now) === '2 Nov' && H.whenLabel(new Date(2025, 10, 2).getTime(), now) === '2 Nov 2025');

console.log('--- words people see ---');
t('labels have no hyphens or dashes', [H.EMPTY, H.SIGN_IN, H.UNTITLED, 'Today', 'Yesterday'].every((s) => !DASH.test(s)));
t('the empty state reads as asked', H.EMPTY === 'Your saved conversations will appear here.');
const ui = fs.readFileSync(new URL('../compass-ui.js', import.meta.url), 'utf8');
const labels = [...ui.matchAll(/(?:aria-label|title)="([^"]+)"|textContent = '([^']+)'|setAttribute\('aria-label', '([^']+)'/g)].map((m) => m[1] || m[2] || m[3]);
t('the panel and the rail use labels with no hyphens or dashes', labels.length > 10 && labels.every((s) => !DASH.test(s)), labels.filter((s) => DASH.test(s)).join(' | '));

console.log('--- signed out: a preview with a sign in prompt ---');
const g = H.gateLinks('/lesson.html', '?course=discovery-novice&lesson=2');
t('Sign in comes back to the same page', g.signIn === '/lms-dashboard?next=' + encodeURIComponent('/lesson?course=discovery-novice&lesson=2'));
t('Create account opens the sign up tab and comes back too', g.create === '/lms-dashboard?signup=1&next=' + encodeURIComponent('/lesson?course=discovery-novice&lesson=2'));
t('the full page comes back to /compass', H.gateLinks('/compass', '').signIn === '/lms-dashboard?next=%2Fcompass');
t('a chat id in the link is dropped', H.gateLinks('/compass', '?c=abcDEF12').signIn === '/lms-dashboard?next=%2Fcompass');
t('an odd path falls back to /compass', H.gateLinks('//evil.example', '').signIn === '/lms-dashboard?next=%2Fcompass' && H.gateLinks('/a:b', '').signIn.endsWith('%2Fcompass'));
t('the dashboard follows only a path on this site', (() => {
  const dash = fs.readFileSync(new URL('../lms-dashboard.html', import.meta.url), 'utf8');
  const m = dash.match(/return (\/\^.*\$\/)\.test\(n\) \? n : ''/); if (!m) return false;
  const re = eval(m[1]);
  return re.test('/compass') && re.test('/lesson?course=discovery-novice&lesson=2') && !re.test('//evil.example') && !re.test('https://evil.example') && !re.test('/a/../b') && !re.test('javascript:alert(1)');
})());
t('the prompt, example and placeholder use no hyphens or dashes', [H.GATE.title, H.GATE.body, H.GATE.signIn, H.GATE.create, H.GATE.placeholder, H.EXAMPLE.q, H.EXAMPLE.a, H.EXAMPLE.src.t].every((x) => !DASH.test(x)));
t('the example links to a real lesson', /^\/lesson\?course=[a-zA-Z]+-[a-z]+&lesson=\d$/.test(H.EXAMPLE.src.u));
const cui = fs.readFileSync(new URL('../compass-ui.js', import.meta.url), 'utf8');
t('asking, the local Assistant and starters all stop at the prompt when signed out',
  /function ask\(q\) \{\n    if \(signedOut\(\)\) return gate\(\);/.test(cui) && /function askLocal\(q, starterId, label\) \{\n    if \(signedOut\(\)\) return gate\(\);/.test(cui));
t('signed out, the composer is read only', /input\.readOnly = out;/.test(cui));

console.log('--- Help holds What\u2019s new and Search (pa-shell.js) ---');
const sh = fs.readFileSync(new URL('../pa-shell.js', import.meta.url), 'utf8');
const head = sh.slice(sh.indexOf('function header()'), sh.indexOf('</div></div></header>'));
t('the header has no What\u2019s new link', !/href="\/whats-new"/.test(head));
t('the header has no separate search button', !/data-pa="search"/.test(head));
t('the Help buttons carry the dot and the count', /data-pa-newsdot/.test(head) && /pa-help-m[^>]*>Help<span class="pa-news-count" data-pa-newscount/.test(head));
const hp = sh.slice(sh.indexOf('function buildHelp()'), sh.indexOf('document.body.appendChild(help);'));
t('Help has a What\u2019s new row with its count', /class="pa-help-row" href="\/whats-new" data-pa-news/.test(hp) && /data-pa-newscount/.test(hp));
t('and a Search row with the Ctrl K or Command K hint', /class="pa-help-row" data-pa="search" aria-keyshortcuts/.test(hp) && /"⌘" : "Ctrl"/.test(hp));
t('Search in Help opens the palette', /=== "search"\) \{ closeHelp\(\); openPalette\(\); \}/.test(sh));
t('Ctrl K and Command K stay on everywhere', /\(e\.metaKey \|\| e\.ctrlKey\)[^\n]*"k"/i.test(sh), (sh.match(/[^\n]*metaKey[^\n]*/) || [''])[0]);
const hw = [...hp.matchAll(/<b>([^<]+)<\/b>|<small>([^<]+)<\/small>|aria-label="([^"]+)"/g)].map((m) => m[1] || m[2] || m[3]).concat([...head.matchAll(/data-help-label="([^"]+)"/g)].map((m) => m[1]));
t('Help labels use no hyphens or dashes', hw.length >= 6 && hw.every((x) => !DASH.test(x.replace(/\\u2019/g, '’'))), hw.filter((x) => DASH.test(x)).join(' | '));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
