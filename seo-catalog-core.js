/* seo-catalog-core.js: one public, crawlable page per catalog item (downloads-core.js): each template, playbook,
   guide, AI Plugin Pack, the Healthcare and Regulated AI Governance Starter Kit and each file in the kit.
   Pure, no DOM. tools/build-seo-pages.mjs writes the pages (/<slug>.html at the site root, so the shared header and
   Compass load as on any other page), the list on templates.html and sitemap.xml; tests/seo-geo.test.mjs checks them.

   Everything on a page comes from the catalog itself (title, summary, columns, sections, commands), so nothing is
   invented: no ratings, reviews or claims. Visible words use no hyphens or dashes; slugs and URLs may. */
(function (root) {
  'use strict';
  var ORIGIN = 'https://assessment.productadvisory.co';
  var WWW = 'https://www.productadvisory.co';
  var GUIDE = 'https://guide.productadvisory.co';
  var ORG_ID = WWW + '/#org';
  var AUTHOR = { '@type': 'Person', '@id': WWW + '/about#robert-merrell', name: 'Robert Merrell', url: WWW + '/about' };
  var AUTHOR_NAME = 'Robert Merrell';
  /** When the catalog pages were last reviewed. Bump it (and rebuild) when an item's content changes. */
  var REVIEWED = '2026-12-28';
  var OG_IMAGE = ORIGIN + '/images/og-assessment.jpg';
  var BRAND = ' | Product Advisory';

  var AREA = { discovery: 'Customer and Market Discovery', strategy: 'Product Strategy and Roadmapping', prioritization: 'Prioritization and Trade offs',
    execution: 'Execution and Delivery', stakeholder: 'Stakeholder Communication and Influence', aiIndividual: 'AI Fluency, Individual', aiOrg: 'AI Fluency, Organizational' };
  var KIND = { template: 'Template', playbook: 'Playbook', guide: 'Guide', pack: 'AI Plugin Pack', kit: 'Starter Kit', file: 'Kit file' };
  // who each column of the catalog is for (Topics columns, topics-core.js)
  var AUDIENCE = {
    strategy: 'For product leaders and portfolio owners deciding where the team puts its time and budget.',
    discovery: 'For product managers, designers and researchers working out what to build and how AI should behave in it.',
    growth: 'For product and growth teams who own acquisition, activation and retention.',
    careers: 'For product people stepping into a leadership role or preparing for one.'
  };
  // the free toolkit on www.productadvisory.co that pairs with each column, and the AI pages for AI items
  var COMPANION = {
    strategy: [{ t: 'Organizational Impact Score', u: WWW + '/impact-score' }, { t: 'Build Buy or Partner Decision Matrix', u: WWW + '/build-buy-partner' }],
    discovery: [{ t: 'Playbook Templates', u: WWW + '/playbook-templates' }, { t: 'Feature Prioritization Scorecard', u: WWW + '/scorecard' }],
    growth: [{ t: 'Playbook Templates', u: WWW + '/playbook-templates' }, { t: 'Feature Prioritization Scorecard', u: WWW + '/scorecard' }],
    careers: [{ t: 'The Product Manager\u2019s Playbook, free book', u: WWW + '/books/product-managers-playbook' }, { t: 'Playbook Templates', u: WWW + '/playbook-templates' }]
  };
  var AI_COMPANION = [{ t: 'AI Readiness Checklist', u: WWW + '/ai-readiness' }, { t: 'AI Use Case Prioritization', u: WWW + '/ai-use-cases' }];

  function slugOf(t) { return String(t || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70); }
  function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; var c = s.slice(0, n - 1); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:]$/, '') + '\u2026'; }
  function nodash(s) { return String(s || '').replace(/(\w)[-\u2010-\u2015\u2212](?=\w)/g, '$1 ').replace(/\s*[\u2013\u2014]\s*/g, ', '); }
  function headings(body) { return (String(body || '').match(/^## .+$/gm) || []).map(function (h) { return h.slice(3).trim(); }); }
  function longDate(iso) {
    var m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var p = iso.split('-'); return m[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }

  /** What a file produces, in words: the CSV columns or the Markdown sections. */
  function produces(f) {
    if (!f) return [];
    if (f.fmt === 'csv' && f.cols) return f.cols.slice();
    return headings(f.body);
  }

  /** Every page: the catalog items, then each file inside a kit. */
  function pages(catalog) {
    var out = [];
    (catalog || []).forEach(function (x) {
      var col = x.col in AUDIENCE ? x.col : 'discovery';
      var ai = (x.areas || []).some(function (a) { return /^ai/.test(a); });
      var tool = x.tool || null;
      var p = { id: x.id, kind: x.kind, t: x.t, s: x.s, col: col, areas: (x.areas || []).slice(), ai: ai, note: x.note || '',
        slug: slugOf(x.t), fmt: tool ? tool.fmt : '', inside: [], commands: (x.commands || []).map(function (c) { return { cmd: c[0], what: c[1] }; }),
        files: [], parent: null, templatesUrl: '/templates#' + x.id, compassUrl: '/compass?prompt=' + encodeURIComponent(x.id) };
      if (tool) p.inside = produces(tool);
      out.push(p);
      (x.files || []).forEach(function (f) {
        var fp = { id: x.id + '_' + (f.kind || 'file'), kind: 'file', t: f.title, s: '', col: col, areas: p.areas, ai: ai, note: '', slug: slugOf(f.title),
          fmt: f.fmt, inside: produces(f), commands: [], files: [], parent: p, fileKind: f.kind || '', templatesUrl: p.templatesUrl, compassUrl: p.compassUrl };
        fp.s = (f.fmt === 'csv' ? 'A spreadsheet to log, score and own each AI risk' : f.kind === 'checklist' ? 'A checklist to run with every AI vendor before protected data is shared'
          : 'A step by step flow for deciding when an AI feature needs compliance, legal or regulatory review') + ', from the ' + x.t + '.';
        p.files.push(fp);
        out.push(fp);
      });
    });
    return out;
  }

  function kindLabel(p) { return p.kind === 'file' ? (p.fmt === 'csv' ? 'Register' : p.fileKind === 'checklist' ? 'Checklist' : 'Flow') : KIND[p.kind] || 'Template'; }
  function title(p) { return nodash(p.t) + BRAND; }
  /** The meta description: the outcome, then what you get, kept under 160 characters. */
  function description(p) {
    var what = p.kind === 'pack' ? ' Free AI Plugin Pack with ' + p.commands.length + ' commands for Claude, ChatGPT or Compass.'
      : p.kind === 'kit' ? ' Free kit with ' + p.files.length + ' editable files.'
      : p.fmt === 'csv' ? ' Free CSV template to download or copy.' : ' Free Markdown template to download or copy.';
    var full = p.s + what;
    return nodash(full.length <= 158 ? full : (p.s + ' Free.').length <= 158 ? p.s + ' Free.' : clip(p.s, 158));
  }
  function audience(p) { return p.kind === 'kit' || (p.parent && p.parent.kind === 'kit') ? 'For product, clinical and compliance teams shipping AI in healthcare and other regulated work.' : AUDIENCE[p.col]; }
  function produceLine(p) {
    if (p.kind === 'pack') return 'It gives you ' + p.commands.length + ' ready commands to paste into Claude, ChatGPT or Compass, each producing one working document.';
    if (p.kind === 'kit') return 'It gives you ' + p.files.length + ' editable files: ' + p.files.map(function (f) { return f.t; }).join(', ') + '.';
    if (p.fmt === 'csv') return 'It produces a spreadsheet you can open in Excel, Google Sheets or Numbers, with ' + p.inside.length + ' columns.';
    return 'It produces a Markdown document with ' + p.inside.length + ' sections that you fill in with your team.';
  }
  function related(p) {
    var r = (COMPANION[p.col] || []).slice();
    if (p.ai) r = AI_COMPANION.concat(r);
    var seen = {};
    return r.filter(function (x) { if (seen[x.u]) return false; seen[x.u] = 1; return true; }).slice(0, 3);
  }
  function url(p) { return ORIGIN + '/' + p.slug; }
  function schemaType(p) {
    if (p.kind === 'pack') return 'SoftwareApplication';
    if (p.kind === 'kit' || p.kind === 'playbook' || p.kind === 'guide' || (p.kind === 'file' && p.fmt === 'md')) return 'TechArticle';
    return 'CreativeWork';
  }
  /** The JSON-LD graph for a page: the item, and a breadcrumb trail. Honest fields only. */
  function jsonld(p) {
    var type = schemaType(p), node = { '@type': type, '@id': url(p) + '#item', name: nodash(p.t), description: description(p), url: url(p),
      inLanguage: 'en', isAccessibleForFree: true, publisher: { '@id': ORG_ID }, about: p.areas.map(function (a) { return AREA[a]; }).filter(Boolean) };
    if (type === 'SoftwareApplication') {
      node.applicationCategory = 'BusinessApplication';
      node.operatingSystem = 'Web';
      node.offers = { '@type': 'Offer', price: '0', priceCurrency: 'USD' };
      node.author = AUTHOR;
      node.dateModified = REVIEWED;
      node.featureList = p.commands.map(function (c) { return c.cmd + ': ' + c.what; });
    } else {
      node.author = AUTHOR;
      node.dateModified = REVIEWED;
      if (type === 'TechArticle') { node.headline = nodash(p.t); node.proficiencyLevel = 'Beginner'; }
      else { node.learningResourceType = 'Template'; node.encodingFormat = p.fmt === 'csv' ? 'text/csv' : 'text/markdown'; }
      if (p.parent) node.isPartOf = { '@id': url(p.parent) + '#item' };
      if (p.files.length) node.hasPart = p.files.map(function (f) { return { '@id': url(f) + '#item' }; });
    }
    var crumbs = [{ n: 'Learning', u: ORIGIN + '/' }, { n: 'Templates and AI Plugin Packs', u: ORIGIN + '/templates' }];
    if (p.parent) crumbs.push({ n: nodash(p.parent.t), u: url(p.parent) });
    crumbs.push({ n: nodash(p.t), u: url(p) });
    return { '@context': 'https://schema.org', '@graph': [node, { '@type': 'BreadcrumbList', itemListElement: crumbs.map(function (c, i) { return { '@type': 'ListItem', position: i + 1, name: c.n, item: c.u }; }) }] };
  }

  var api = { ORIGIN: ORIGIN, WWW: WWW, GUIDE: GUIDE, ORG_ID: ORG_ID, AUTHOR: AUTHOR, AUTHOR_NAME: AUTHOR_NAME, REVIEWED: REVIEWED, OG_IMAGE: OG_IMAGE, BRAND: BRAND,
    AREA: AREA, KIND: KIND, slugOf: slugOf, clip: clip, nodash: nodash, longDate: longDate, pages: pages, kindLabel: kindLabel, title: title,
    description: description, audience: audience, produceLine: produceLine, related: related, url: url, schemaType: schemaType, jsonld: jsonld };
  root.SeoCatalogCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
