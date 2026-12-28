// The bottom bar on phones (pa-shell.js bottomNav, styles in pa-theme.css), in headless Chromium at 390px (phone),
// 768px (tablet) and 1280px (desktop). It serves the repo itself, so it checks what a push would publish. Outside
// hosts (Firebase, fonts, analytics) are cut off, so the pages never finish signing in: the shell's own state is
// what's tested, with "signed in" taken from the device's last sign in (pa_signed_in), as the real pages do at first.
//   At 390px, signed in: the bar shows Home, Learning, Toolkits, Compass, Notes and Profile in one row, no label is
//   clipped or wraps, each is a real tap target, the current place is marked and styled, the page pads for the bar,
//   the Compass button sits above it, and nothing scrolls sideways.
//   At 390px, signed out (the public assessment, the sign in page): no bar and no padding for it.
//   From 768px up: no bar.
// Screenshots go to tests/ui/out/.
// Run:  node tests/ui/mobile-bnav.mjs      (needs Playwright: npm install --no-save playwright && npx playwright install chromium)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let chromium;
try { ({ chromium } = await import('playwright')); }
catch (e) { console.log('Playwright is needed:  npm install --no-save playwright && npx playwright install chromium'); process.exit(2); }

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = path.join(root, 'tests', 'ui', 'out');
fs.mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg' };
// clean addresses, as Firebase Hosting serves them (/profile is profile.html)
const server = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0].split('#')[0]), f = path.join(root, u);
  if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (u === '/') f = path.join(root, 'index.html');
  else if (!path.extname(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise((res) => server.listen(0, '127.0.0.1', res));
const base = 'http://127.0.0.1:' + server.address().port;

const WANT = ['Home', 'Learning', 'Toolkits', 'Compass', 'Notes', 'Profile'];
const PAGES = { '/lms-dashboard': 'Home', '/lms-dashboard?view=learning': 'Learning', '/my-tools': 'Toolkits', '/workspace': 'Toolkits',
  '/coach': 'Compass', '/my-notes': 'Notes', '/profile': 'Profile', '/lesson?course=discovery-limited&lesson=1': 'Learning' };
const WIDTHS = [390, 768, 1280];

let pass = 0, fail = 0;
const t = (scn, label, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? 'PASS  ' : 'FAIL  ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']')); return ok; };

const browser = await chromium.launch();
async function open(w, url, signedIn) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : w < 1000 ? 1024 : 800 }, deviceScaleFactor: 1, hasTouch: w === 390 });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await ctx.addInitScript((on) => { try { localStorage.setItem('pa_signed_in', on ? '1' : '0'); } catch (e) {} }, signedIn);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => { if (/pa-shell|pa-theme/.test(String(e.stack || ''))) errs.push(e.message); });
  await page.goto(base + url, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { ctx, page, errs };
}
const measure = (page) => page.evaluate(() => {
  const bar = document.getElementById('paBnav'), cs = bar && getComputedStyle(bar);
  const shown = !!bar && cs.display !== 'none' && bar.getBoundingClientRect().height > 0;
  const items = bar ? [...bar.querySelectorAll('.pa-bnav-item')] : [];
  const r = bar ? bar.getBoundingClientRect() : null;
  const fab = document.getElementById('paCompassFab'), fr = fab && !fab.hidden && getComputedStyle(fab).display !== 'none' ? fab.getBoundingClientRect() : null;
  return {
    shown, parentIsBody: !!bar && bar.parentNode === document.body, label: bar && bar.getAttribute('aria-label'),
    barTop: r && r.top, barBottom: r && r.bottom, barH: r && r.height, vh: innerHeight,
    pos: cs && cs.position,
    items: items.map((a) => { const b = a.getBoundingClientRect(), l = a.querySelector('.pa-bnav-lbl');
      return { text: a.textContent.trim(), href: a.getAttribute('href'), top: Math.round(b.top), w: b.width, h: b.height,
        clipped: l.scrollWidth > l.clientWidth + 1, lines: Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight || 12)),
        current: a.getAttribute('aria-current'), color: getComputedStyle(a).color, mark: getComputedStyle(a, '::before').content }; }),
    padBottom: parseFloat(getComputedStyle(document.body).paddingBottom),
    fabBottom: fr && fr.bottom,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  };
});

for (const w of WIDTHS) {
  for (const [url, cur] of Object.entries(PAGES)) {
    const scn = w + 'px ' + url;
    const { ctx, page, errs } = await open(w, url, true);
    const m = await measure(page);
    if (w === 390) {
      t(scn, 'the bar shows, fixed to the bottom, as a direct child of the page with a name', m.shown && m.pos === 'fixed' && m.parentIsBody && m.label === 'Main pages' && Math.abs(m.barBottom - m.vh) < 1, JSON.stringify([m.shown, m.pos, m.barBottom, m.vh]));
      t(scn, 'six destinations in order, in one row', m.items.map((i) => i.text).join() === WANT.join() && new Set(m.items.map((i) => i.top)).size === 1, m.items.map((i) => i.text + '@' + i.top).join());
      t(scn, 'no label is clipped or wraps', m.items.every((i) => !i.clipped && i.lines <= 1), JSON.stringify(m.items.map((i) => [i.text, i.clipped, i.lines])));
      t(scn, 'each is a real tap target (at least 44 by 48)', m.items.every((i) => i.h >= 44 && i.w >= 48), JSON.stringify(m.items.map((i) => [i.text, Math.round(i.w), Math.round(i.h)])));
      const on = m.items.filter((i) => i.current === 'page');
      t(scn, cur + ' is marked as the current place, and styled', on.length === 1 && on[0].text === cur && on[0].mark !== 'none' && on[0].color !== m.items.find((i) => i.text !== cur).color, JSON.stringify(on));
      t(scn, 'the page pads for the bar', m.padBottom >= m.barH, m.padBottom + ' < ' + m.barH);
      if (m.fabBottom !== null) t(scn, 'the Compass button sits above the bar', m.fabBottom <= m.barTop, m.fabBottom + ' > ' + m.barTop);
      t(scn, 'nothing scrolls sideways', m.overflow <= 0, m.overflow + 'px');
      await page.screenshot({ path: path.join(out, 'bnav-390-' + url.replace(/[^a-z]+/gi, '-').replace(/^-|-$/g, '') + '.png') });
    } else {
      t(scn, 'no bar from 768px up, and no padding for it', !m.shown && !(m.padBottom >= 60), JSON.stringify([m.shown, m.padBottom]));
    }
    t(scn, 'no errors from the shell', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
}

// Signed out: the public assessment and the sign in page show no bar, and keep their own padding.
for (const url of ['/', '/lms-dashboard']) {
  const scn = '390px signed out ' + url;
  const { ctx, page } = await open(390, url, false);
  const m = await measure(page);
  t(scn, 'no bar for visitors who are not signed in', !m.shown, JSON.stringify(m.shown));
  t(scn, 'and no padding for it (only the Compass button\'s own 76px)', m.padBottom <= 76, String(m.padBottom));
  await ctx.close();
}

// The dashboard's switch between Home and My Learning (no reload) is checked in dash-test.js, with its real scripts.

await browser.close();
server.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed   (screenshots in tests/ui/out)');
process.exit(fail ? 1 : 0);
