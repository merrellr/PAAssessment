// Accessibility check (axe-core, WCAG 2.1 A and AA) on every app page, with the same seeded sample data as the
// UI tests. Run it after run-ui-tests.mjs, which builds the test site it reads.
//
//   npm install --no-save axe-core@4.10.2
//   node tests/ui/run-ui-tests.mjs "join"        (any run builds the site)
//   node tests/ui/a11y-contrast.mjs               light mode
//   node tests/ui/a11y-contrast.mjs --dark        light and dark mode
//
// Exits with 1 when any page has a violation, and lists each one with the element and colours.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

let chromium;
try { ({ chromium } = await import('playwright')); }
catch (e) { console.error('Playwright is needed: npm install --no-save playwright && npx playwright install chromium'); process.exit(2); }
let axeSrc;
try { axeSrc = fs.readFileSync(createRequire(path.join(process.cwd(), 'x.js')).resolve('axe-core/axe.min.js'), 'utf8'); }
catch (e) { console.error('axe-core is needed: npm install --no-save axe-core@4.10.2'); process.exit(2); }

const site = path.join(os.tmpdir(), 'pa-ui-site');
if (!fs.existsSync(path.join(site, 'dash-test.html'))) { console.error('Build the test site first: node tests/ui/run-ui-tests.mjs "join"'); process.exit(2); }
const schemes = process.argv.includes('--dark') ? ['light', 'dark'] : ['light'];

// each page as the UI tests seed it, without the test script (so nothing is clicked or changed)
for (const f of fs.readdirSync(site).filter(f => f.endsWith('-test.html'))) {
  const html = fs.readFileSync(path.join(site, f), 'utf8');
  const t = (html.match(/src="([a-z-]+-test\.js)"/) || [])[1];
  if (t) fs.writeFileSync(path.join(site, 'a11y-' + f.replace('-test.html', '.html')), html.split('<script type="module" src="' + t + '"></script>').join('').split('<script src="' + t + '"></script>').join(''));
}

const PAGES = [
  ['Home', 'a11y-dash.html?scn=member'], ['Home: study plan', 'a11y-dash.html?scn=plan'], ['Home: CV evidence', 'a11y-dash.html?scn=cv'],
  ['Lesson', 'a11y-les.html?scn=member&course=discovery-novice&lesson=2'], ['Lesson figures', 'a11y-les.html?scn=figs&course=prioritization-novice&lesson=2'],
  ['Practice', 'a11y-practice.html?scn=area&area=prioritization&n=3'], ['Competency check', 'a11y-check.html?scn=fresh'],
  ['Coach', 'a11y-coach.html?scn=free'], ['Skill check', 'a11y-index.html'], ['Work styles', 'a11y-styles.html?scn=done'],
  ['My Toolkits', 'a11y-mytools.html'], ['Team workspace', 'a11y-ws.html'], ['Guides', 'a11y-guides.html'], ['Builder Path', 'a11y-builder.html?scn=locked'], ['Builder lesson', 'a11y-builder.html?scn=new&route=design&step=dtrust'], ['Course', 'a11y-course.html?scn=new'], ['Course module', 'a11y-course.html?scn=deeplink&m=pm320'], ['Course graded', 'a11y-course.html?scn=reviewed&m=pm320'], ['Course review', 'a11y-review.html?scn=admin'], ['Course review one', 'a11y-review.html?scn=admin&s=uC_pm320'], ['Join', 'a11y-join.html'],
  ['Profile', 'a11y-del.html'], ['Team session', 'a11y-team.html'], ['Company', 'a11y-company.html'], ['Super Admin', 'a11y-owner.html'],
  ['Reports', 'a11y-reports.html'], ['Tool roadmap', 'a11y-owner-tools.html'], ['Compass Pro access', 'a11y-owner-coach.html'],
  ['Pilot tracker', 'a11y-pilot.html'], ['Request info', 'a11y-request-info.html'], ['Feedback', 'a11y-feedback.html'],
  ['Email settings', 'a11y-es.html'], ['Tool requests', 'a11y-tool-requests.html'], ['Guide Studio', 'a11y-studio.html'],
];

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(site, p);
  if (!f.startsWith(site) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const base = 'http://127.0.0.1:' + srv.address().port + '/';

const browser = await chromium.launch({ args: ['--no-proxy-server'] });
let bad = 0;
for (const [name, url] of PAGES) for (const scheme of schemes) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: scheme });
  let found = [];
  try {
    await page.goto(base + url, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    await page.evaluate(axeSrc);
    found = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
      return r.violations.map(v => ({ id: v.id, help: v.help, nodes: v.nodes.map(n => { const d = (n.any[0] || {}).data || {}; return { html: n.html.replace(/\s+/g, ' ').slice(0, 100), fg: d.fgColor, bg: d.bgColor, cr: d.contrastRatio }; }) }));
    });
  } catch (e) { found = [{ id: 'page-error', help: e.message.slice(0, 200), nodes: [] }]; }
  await page.close();
  const n = found.reduce((s, v) => s + Math.max(1, v.nodes.length), 0);
  bad += n;
  console.log((n ? 'FAIL ' : 'ok   ') + (name + ' (' + scheme + ')').padEnd(34) + (n ? n + ' issue' + (n === 1 ? '' : 's') : ''));
  for (const v of found) for (const node of v.nodes.length ? v.nodes : [{ html: '' }])
    console.log('       ' + v.id + ': ' + v.help + (node.fg ? ' [' + node.fg + ' on ' + node.bg + ', ' + node.cr + ':1]' : '') + (node.html ? '\n         ' + node.html : ''));
}
await browser.close(); srv.close();
console.log('\n' + (bad ? bad + ' accessibility issue' + (bad === 1 ? '' : 's') : 'No accessibility issues') + ' on ' + PAGES.length + ' pages (' + schemes.join(' and ') + ').');
process.exit(bad ? 1 : 0);
