// SEO and GEO checks for assessment.productadvisory.co: unique titles and descriptions, valid and honest JSON-LD,
// self referencing canonicals, sitemap coverage with no private routes, words people see free of dashes, and the
// links that tie the site to www.productadvisory.co and guide.productadvisory.co.
// Run:  node --experimental-default-type=module tests/seo-geo.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../downloads-core.js');
const S = require('../seo-catalog-core.js');
const D = globalThis.DownloadsCore;

let pass = 0, fail = 0;
function t(label, ok, extra) { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } }

const ORIGIN = 'https://assessment.productadvisory.co';
const DASH = /[\u2010-\u2015\u2212]|\w-\w|\s-\s/;
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const meta = (h, attr, k) => { const m = h.match(new RegExp('<meta ' + attr + '="' + k.replace(/[:]/g, '\\$&') + '" content="([^"]*)"')); return m ? unesc(m[1]) : null; };
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
const noindex = (h) => /<meta name="robots" content="[^"]*noindex/.test(h);
const info = pages.map((f) => {
  const h = read(f);
  const lds = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch (e) { return { bad: String(e) }; } });
  const body = h.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
  return { f, h, body, idx: !noindex(h), title: unesc((h.match(/<title>([^<]*)<\/title>/) || [])[1] || ''), desc: meta(h, 'name', 'description'),
    canon: (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || '', lds,
    heads: [...body.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => unesc(m[1].replace(/<[^>]+>/g, '').trim())).filter(Boolean),
    arias: [...h.matchAll(/aria-label="([^"]+)"/g)].map((m) => unesc(m[1])) };
});
const idx = info.filter((p) => p.idx);
const nodes = (ld) => (ld['@graph'] || [ld]);
const all = (p) => p.lds.flatMap(nodes);

console.log('--- the catalog pages are built and current ---');
{
  let ok = true, msg = '';
  try { execFileSync(process.execPath, [path.join(root, 'tools/build-seo-pages.mjs'), '--check'], { stdio: 'pipe' }); } catch (e) { ok = false; msg = String(e.stdout || '') + String(e.stderr || ''); }
  t('node tools/build-seo-pages.mjs --check passes (pages, templates list and sitemap match the catalog)', ok, msg.trim());
  const cat = S.pages(D.catalog());
  t('one page per catalog item and per Starter Kit file', cat.length === D.catalog().length + D.catalog().reduce((n, x) => n + (x.files || []).length, 0), String(cat.length));
  t('every catalog page exists', cat.every((p) => pages.includes(p.slug + '.html')));
  t('slugs are unique and URL safe', new Set(cat.map((p) => p.slug)).size === cat.length && cat.every((p) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)));
  t('the requested titles are present', ['AI PRD and Guardrail Builder | Product Advisory', 'Clinical AI Risk and Governance Register | Product Advisory'].every((x) => idx.some((p) => p.title === x)));
  t('the home page title is the seven domain assessment', info.find((p) => p.f === 'index.html').title === 'Seven Domain Product and AI Skill Assessment | Product Advisory');
}

console.log('--- titles, descriptions, canonical and sharing tags ---');
{
  const tt = idx.map((p) => p.title), dd = idx.map((p) => p.desc);
  t('every indexable page has a title ending in | Product Advisory', idx.every((p) => / \| Product Advisory$/.test(p.title)), idx.filter((p) => !/ \| Product Advisory$/.test(p.title)).map((p) => p.f + ': ' + p.title).join('; '));
  t('titles are unique', new Set(tt).size === tt.length, tt.filter((x, i) => tt.indexOf(x) !== i).join('; '));
  t('titles are at most 70 characters', idx.every((p) => p.title.length <= 70), idx.filter((p) => p.title.length > 70).map((p) => p.title).join('; '));
  t('every indexable page has a description of 50 to 160 characters', idx.every((p) => p.desc && p.desc.length >= 50 && p.desc.length <= 160), idx.filter((p) => !p.desc || p.desc.length < 50 || p.desc.length > 160).map((p) => p.f + ' ' + (p.desc || '').length).join('; '));
  t('descriptions are unique', new Set(dd).size === dd.length);
  const want = (p) => ORIGIN + '/' + (p.f === 'index.html' ? '' : p.f.replace(/\.html$/, ''));
  t('every indexable page has a self referencing canonical on the production origin', idx.every((p) => p.canon === want(p)), idx.filter((p) => p.canon !== want(p)).map((p) => p.f + ' ' + p.canon).join('; '));
  t('no noindex page carries a canonical', info.filter((p) => !p.idx).every((p) => !p.canon));
  t('og:url matches the canonical', idx.every((p) => meta(p.h, 'property', 'og:url') === p.canon));
  t('og:title, og:description, og:image and og:type are on every indexable page', idx.every((p) => ['og:title', 'og:description', 'og:image', 'og:type', 'og:site_name'].every((k) => meta(p.h, 'property', k))));
  t('og:description matches the meta description', idx.every((p) => meta(p.h, 'property', 'og:description') === p.desc), idx.filter((p) => meta(p.h, 'property', 'og:description') !== p.desc).map((p) => p.f).join());
  t('Twitter cards are large image cards with a title, description and image', idx.every((p) => meta(p.h, 'name', 'twitter:card') === 'summary_large_image' && meta(p.h, 'name', 'twitter:title') && meta(p.h, 'name', 'twitter:description') && meta(p.h, 'name', 'twitter:image')));
  t('the sharing image is the existing brand preview, which exists', idx.every((p) => meta(p.h, 'property', 'og:image') === S.OG_IMAGE) && fs.existsSync(path.join(root, 'images/og-assessment.jpg')));
  t('no title is reused on www or guide (their home and toolkit titles)', !idx.some((p) => ['Product Management Toolkits and Free Templates | Product Advisory', 'Product Leadership Playbooks and AI Guides | Product Advisory', 'Product Advisory | Building Market Driven Products', 'Build Buy or Partner Decision Matrix | Product Advisory'].includes(p.title)));
}

console.log('--- words people see use no hyphens or dashes ---');
{
  const bad = [];
  idx.forEach((p) => {
    const words = [p.title, p.desc, meta(p.h, 'property', 'og:title'), meta(p.h, 'property', 'og:description'), meta(p.h, 'property', 'og:image:alt'), meta(p.h, 'name', 'twitter:title'), meta(p.h, 'name', 'twitter:description')].concat(p.heads, p.arias).filter(Boolean);
    words.filter((w) => DASH.test(w)).forEach((w) => bad.push(p.f + ': ' + w));
  });
  t('titles, descriptions, sharing tags, headings and aria labels on indexable pages', bad.length === 0, bad.slice(0, 8).join(' | '));
  const cat = S.pages(D.catalog());
  const visible = cat.map((p) => info.find((x) => x.f === p.slug + '.html')).map((p) => p.body.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' '));
  t('the whole visible text of every catalog page', visible.every((v) => !DASH.test(v)), visible.map((v) => (v.match(/\S*(?:[\u2010-\u2015\u2212]|\w-\w)\S*/) || [''])[0]).filter(Boolean).slice(0, 5).join(' | '));
}

console.log('--- JSON-LD ---');
{
  t('every JSON-LD block on every page parses', info.every((p) => p.lds.every((l) => !l.bad)), info.filter((p) => p.lds.some((l) => l.bad)).map((p) => p.f).join());
  t('every block names schema.org as its context', info.every((p) => p.lds.every((l) => l['@context'] === 'https://schema.org')));
  t('every indexable page has JSON-LD', idx.every((p) => p.lds.length > 0), idx.filter((p) => !p.lds.length).map((p) => p.f).join());
  const flat = info.flatMap((p) => all(p).map((n) => ({ f: p.f, n })));
  t('no invented ratings or reviews anywhere', flat.every(({ n }) => !JSON.stringify(n).match(/"(aggregateRating|review|ratingValue|reviewCount)"/)));
  const apps = flat.filter(({ n }) => n['@type'] === 'SoftwareApplication' || n['@type'] === 'WebApplication');
  t('the skill check and every AI Plugin Pack are applications', apps.some(({ f }) => f === 'index.html') && S.pages(D.catalog()).filter((p) => p.kind === 'pack').every((p) => apps.some(({ f }) => f === p.slug + '.html')));
  t('applications are BusinessApplication with a free offer at price "0" USD', apps.every(({ n }) => n.applicationCategory === 'BusinessApplication' && n.offers && n.offers['@type'] === 'Offer' && n.offers.price === '0' && n.offers.priceCurrency === 'USD'));
  const arts = flat.filter(({ n }) => n['@type'] === 'TechArticle' || n['@type'] === 'Article');
  t('playbooks, guides and the Governance Starter Kit are TechArticles', ['when-agile-stops-being-agile', 'turning-ai-doubt-into-ai-strategy', 'uniting-people-and-ai-in-healthcare', 'healthcare-and-regulated-ai-governance-starter-kit', 'ai-guardrails-kit'].every((s) => arts.some(({ f }) => f === s + '.html')));
  t('every article names Robert Merrell as author and has a review date', arts.every(({ n }) => n.author && n.author.name === 'Robert Merrell' && /^\d{4}-\d{2}-\d{2}$/.test(n.dateModified)));
  t('and shows the author and that Last reviewed date on the page', arts.every(({ f, n }) => { const p = info.find((x) => x.f === f); return />Robert Merrell</.test(p.body) && p.body.includes('Last reviewed <time datetime="' + n.dateModified + '">'); }), arts.map(({ f }) => f).join());
  t('a review date is never in the future', flat.every(({ n }) => !n.dateModified || n.dateModified <= new Date().toISOString().slice(0, 10)));
  const faqs = info.filter((p) => all(p).some((n) => n['@type'] === 'FAQPage'));
  t('FAQPage appears only where each question is visible on the page', faqs.every((p) => all(p).filter((n) => n['@type'] === 'FAQPage').every((n) => n.mainEntity.every((q) => p.body.includes(q.name)))));
  t('every JSON-LD url and @id is on this site or a Product Advisory property', flat.every(({ n }) => [...JSON.stringify(n).matchAll(/"(?:url|@id|item)":"([^"]+)"/g)].every((m) => /^https:\/\/(assessment|www|guide|portfolio)\.productadvisory\.co\//.test(m[1]))));
  t('breadcrumbs point at real pages', flat.filter(({ n }) => n['@type'] === 'BreadcrumbList').every(({ n }) => n.itemListElement.every((li) => { const u = new URL(li.item); return u.pathname === '/' || pages.includes(u.pathname.slice(1) + '.html'); })));
}

console.log('--- context and links across the three properties ---');
{
  const cat = S.pages(D.catalog()).map((p) => ({ p, h: info.find((x) => x.f === p.slug + '.html') }));
  t('every catalog page says who it is for and what it produces, in plain text', cat.every(({ h }) => /<p class="cg-intro">For [^<]+(produces|gives you)[^<]+<\/p>/.test(h.h)));
  t('every catalog page links to www toolkits, the skill check, the guide and advisory services', cat.every(({ h }) => /href="https:\/\/www\.productadvisory\.co\/[a-z]/.test(h.h) && h.h.includes('href="/"') && h.h.includes('href="https://guide.productadvisory.co/"') && h.h.includes('href="https://www.productadvisory.co/services"')));
  t('every www link on a catalog page is a page that exists on www', cat.every(({ p }) => S.related(p).every((r) => /^https:\/\/www\.productadvisory\.co\/(impact-score|build-buy-partner|playbook-templates|scorecard|books\/product-managers-playbook|ai-readiness|ai-use-cases)$/.test(r.u))));
  t('the templates page links to every catalog item page', S.pages(D.catalog()).filter((p) => !p.parent).every((p) => read('templates.html').includes('href="/' + p.slug + '"')));
  const home = read('index.html');
  t('the results screen links to playbooks, toolkits, the guide and advisory services', ['https://www.productadvisory.co/books/product-managers-playbook', 'https://www.productadvisory.co/toolkits', 'https://guide.productadvisory.co/', 'https://www.productadvisory.co/services'].every((u) => home.includes('href="' + u + '"')));
  t('the framework page links to its companion book', read('framework.html').includes('href="https://www.productadvisory.co/books/product-managers-playbook"'));
  t('the guardrails kit links to the matching AI Plugin Pack and advisory services', read('ai-guardrails-kit.html').includes('href="/ai-prd-and-guardrail-builder"') && read('ai-guardrails-kit.html').includes('href="https://www.productadvisory.co/services"'));
}

console.log('--- sitemap and robots.txt ---');
{
  const xml = read('sitemap.xml'), robots = read('robots.txt');
  const rows = [...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)].map((m) => ({ loc: m[1], lastmod: m[2] }));
  t('every catalog page is in the sitemap', S.pages(D.catalog()).every((p) => rows.some((r) => r.loc === S.url(p))));
  t('every entry has a lastmod', rows.length === [...xml.matchAll(/<loc>/g)].length);
  t('every indexable page is listed exactly once', idx.every((p) => rows.filter((r) => r.loc === p.canon).length === 1) && rows.length === idx.length, rows.length + ' vs ' + idx.length);
  const priv = ['lms-dashboard', 'profile', 'lesson', 'owner', 'owner-tools', 'owner-pilot', 'owner-coach', 'reports', 'company', 'join', 'request-info', 'assessment-dashboard', 'my-tools', 'saved', 'snapshot', 'compass', 'workspace', 'email-settings', 'team-session', 'guide-studio'];
  t('no private, account or admin route is listed', rows.every((r) => !priv.includes(new URL(r.loc).pathname.slice(1))));
  t('every private route carries noindex', priv.filter((p) => pages.includes(p + '.html')).every((p) => noindex(read(p + '.html'))));
  t('robots.txt points at this site\'s own sitemap', robots.includes('Sitemap: ' + ORIGIN + '/sitemap.xml'));
  const llms = read('llms.txt');
  t('llms.txt links every page in the sitemap, and no private route', rows.every((r) => llms.includes('](' + r.loc + ')')) && priv.every((p) => !llms.includes(ORIGIN + '/' + p + ')')));
  const own = [...llms.matchAll(/\]\((https:\/\/assessment\.productadvisory\.co\/[^)#?]*)/g)].map((m) => m[1]);
  const real = (u) => { const p = new URL(u).pathname.replace(/^\/|\/$/g, ''); return !p || pages.includes(p.replace(/\.html$/, '') + '.html') || fs.existsSync(path.join(root, p)); };
  t('every link in llms.txt to this site is a real page or file (none removed or renamed)', own.length > 0 && own.every(real), own.filter((u) => !real(u)).slice(0, 5).join());
  t('llms.txt points at the other two properties', llms.includes('https://www.productadvisory.co/') && llms.includes('https://guide.productadvisory.co/'));
  t('llms.txt uses no hyphens or dashes in its words', llms.split('\n').every((l) => !DASH.test(l.replace(/^\s*- /, '').replace(/\]\([^)]*\)/g, ']'))), llms.split('\n').filter((l) => DASH.test(l.replace(/^\s*- /, '').replace(/\]\([^)]*\)/g, ']'))).slice(0, 3).join(' | '));
  t('robots.txt blocks no page, script, style or image', !/^\s*Disallow:\s*\S/m.test(robots));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
