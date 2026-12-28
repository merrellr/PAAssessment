// Tests for downloads-core.js (AI prompts, tool templates, the curated catalog and AI Plugin Packs) and how they plug
// into Topics, the search palette, the Saved Library, What's new and Compass.
// Run:  node --experimental-default-type=module tests/downloads-core.test.mjs
import fs from 'node:fs';
globalThis.window = globalThis;
for (const f of fs.readdirSync(new URL('../content/', import.meta.url))) if (f.endsWith('.js')) (0, eval)(fs.readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
await import('../topics-core.js');
await import('../saved-core.js');
await import('../compass-history-core.js');
await import('../whats-new-core.js');
await import('../whats-new-data.js');
await import('../downloads-core.js');
const D = globalThis.DownloadsCore, T = globalThis.TopicsCore, S = globalThis.SavedCore, H = globalThis.CompassHistory, W = globalThis.WhatsNewCore;
const O = globalThis.CONTENT_OVERRIDES;
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2010-\u2015\u2212]/;

// a small CSV reader, to prove the files parse back into the same table
function readCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\r') { /* part of \r\n */ } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  return rows;
}
function goodCsv(p) {
  const rows = readCsv(p.body);
  return rows.length === p.rows.length + 1 && rows.every((r) => r.length === p.cols.length) && rows[0].join('|') === p.cols.join('|');
}
function goodPrompt(p) {
  return p && p.fmt === 'md' && p.kind === 'prompt' && ['## Role', '## Context', '## Framework', '## Inputs', '## Steps', '## Output', '## Guardrails'].every((h) => p.body.includes(h)) &&
    /^# /.test(p.body) && typeof p.run === 'string' && p.run.length > 40 && p.run.length <= 400;
}
function goodTool(p) {
  if (!p || D.formatOf(p.kind) !== p.fmt) return false;
  return p.fmt === 'csv' ? goodCsv(p) && p.table.split('\n')[1].startsWith('| ---') : /^# /.test(p.body) && /\n## /.test(p.body);
}

console.log('--- the format rule ---');
t('narrative and AI ready kinds are Markdown', ['prompt', 'pack', 'prd', 'memo', 'plan', 'prep', 'playbook', 'flow', 'canvas', 'guide', 'worksheet'].every((k) => D.formatOf(k) === 'md'));
t('tabular, scored and tracking kinds are CSV', ['roi', 'scorecard', 'health', 'metrics', 'evals', 'tracker', 'map'].every((k) => D.formatOf(k) === 'csv'));
t('an unknown kind has no format', D.formatOf('video') === null);
t('CSV first: Download CSV, then Copy as Markdown', JSON.stringify(D.actions({ fmt: 'csv', kind: 'roi' }).map((a) => a.label)) === '["Download CSV","Copy as Markdown"]');
t('Markdown first: Download Markdown, then Copy', JSON.stringify(D.actions({ fmt: 'md', kind: 'prompt' }).map((a) => a.label)) === '["Download Markdown","Copy"]');
t('a pack: Download Pack, then Copy', JSON.stringify(D.actions({ fmt: 'md', kind: 'pack' }).map((a) => a.label)) === '["Download Pack","Copy"]');
t('copying a CSV tool gives its Markdown table', D.copyText({ fmt: 'csv', table: '| a |', body: 'a' }) === '| a |' && D.copyText({ fmt: 'md', body: '# x' }) === '# x');
t('the right file types', D.mime('csv').startsWith('text/csv') && D.mime('md').startsWith('text/markdown') && D.fileName('Initiative ROI', 'csv') === 'pa_initiative_roi.csv');

console.log('--- CSV and Markdown tables ---');
t('a comma, quote or line break is quoted', D.csvCell('a,b') === '"a,b"' && D.csvCell('say "hi"') === '"say ""hi"""' && D.csvCell('a\nb') === '"a\nb"');
t('a formula is kept as text', D.csvCell('=SUM(A1:A3)') === "'=SUM(A1:A3)" && D.csvCell('+1') === "'+1" && D.csvCell('@x') === "'@x" && D.csvCell('-x') === "'-x");
t('plain and negative numbers stay numbers', D.csvCell('120000') === '120000' && D.csvCell('-5') === '-5' && D.csvCell('2.5') === '2.5');
t('a Markdown table escapes pipes and line breaks', D.toMdTable(['A', 'B'], [['x|y', 'p\nq']]) === '| A | B |\n| --- | --- |\n| x\\|y | p q |\n');
t('CSV rows end with CRLF', D.toCsv(['a'], [['1']]) === 'a\r\n1\r\n');

console.log('--- every course (article) has both downloads ---');
const courses = Object.keys(O);
t('28 courses in the content modules', courses.length === 28, courses.length);
t('the search list covers the same 28 courses', JSON.stringify(D.courseIds().slice().sort()) === JSON.stringify(courses.slice().sort()));
const bad = [];
for (const cid of courses) {
  const d = D.courseDownloads(cid, O[cid]);
  if (!d) { bad.push(cid + ' none'); continue; }
  if (!goodPrompt(d.prompt)) bad.push(cid + ' prompt');
  if (!goodTool(d.tool)) bad.push(cid + ' tool');
  const area = cid.split('-')[0], tpl = O[cid].template;
  const want = tpl && tpl.fields ? (/score|sheet/i.test(tpl.title) ? 'csv' : 'md') : D.formatOf(D.AREA_TOOL[area].kind);
  if (d.tool.fmt !== want) bad.push(cid + ' format ' + d.tool.fmt);
  if (!d.prompt.body.includes(D.courseTitle(cid))) bad.push(cid + ' not grounded in its title');
  const first = String(O[cid].lessons[0].title).replace(/^Lesson \d+:\s*/, '');
  if (!d.prompt.body.includes(first)) bad.push(cid + ' not grounded in its lessons');
  if ((O[cid].recap || []).length && !d.prompt.body.includes(O[cid].recap[0])) bad.push(cid + ' not grounded in its recap');
  if (DASH.test(d.t + d.tool.title)) bad.push(cid + ' dash in a label');
  if (!S.pack(D.saveData(d))) bad.push(cid + ' cannot be saved');
}
t('each course: a valid AI prompt (.md) and a tool template in the right format, grounded in the course', !bad.length, bad.join('; '));
t('a course with its own worksheet uses those fields', D.courseDownloads('strategy-novice', O['strategy-novice']).tool.body.includes('Theme name'));
t('a score sheet course gets a CSV with its fields as columns', (() => { const x = D.courseDownloads('prioritization-novice', O['prioritization-novice']).tool; return x.fmt === 'csv' && x.cols.length === O['prioritization-novice'].template.fields.length + 1; })());
t('AI readiness rows come from the course recap', (() => { const x = D.courseDownloads('aiOrg-moderate', O['aiOrg-moderate']).tool; return x.fmt === 'csv' && x.rows.length === O['aiOrg-moderate'].recap.length; })());
t('a course with no content gives nothing', D.courseDownloads('strategy-novice', null) === null && D.courseDownloads('cooking-novice', {}) === null);

console.log('--- the curated catalog ---');
const want = {
  strategy: ['Portfolio Health Check', 'Initiative ROI Scorecard', 'Opportunity Solution Tree', 'When Agile Stops Being Agile'],
  discovery: ['AI User Flow and Human Oversight Map', 'Prompt and Eval Sheet', 'Turning AI Doubt into AI Strategy', 'Uniting People and AI in Healthcare'],
  growth: ['AI Driven Growth Loops Canvas', 'Product Growth Metrics Cheat Sheet'],
  careers: ['Executive Product Interview Prep Kit', 'First 90 Days Plan'] };
for (const col of Object.keys(want)) {
  const got = D.forColumn(col).filter((x) => x.kind !== 'pack' && x.kind !== 'kit').map((x) => x.t);
  t('column ' + col + ' has exactly the asked for entries', JSON.stringify(got) === JSON.stringify(want[col]), got.join(', '));
}
t('every catalog column is a Topic Matrix column', D.catalog().every((x) => T.COLUMNS.some((c) => c.id === x.col)));
t('every catalog area is an assessment area', D.catalog().every((x) => x.areas.length && x.areas.every((a) => T.AREA[a])));
const fmts = { portfolio_health: 'csv', initiative_roi: 'csv', opportunity_tree: 'md', agile_stops: 'md', ai_oversight_map: 'md', prompt_eval_sheet: 'csv',
  ai_doubt_strategy: 'md', people_ai_healthcare: 'md', growth_loops: 'md', growth_metrics: 'csv', exec_interview_prep: 'md', first_90_days: 'md' };
t('each template and playbook: the right tool format', Object.keys(fmts).every((id) => D.find(id).tool.fmt === fmts[id]), Object.keys(fmts).filter((id) => D.find(id).tool.fmt !== fmts[id]).join(','));
t('each template and playbook: a valid prompt and tool', Object.keys(fmts).every((id) => goodPrompt(D.find(id).prompt) && goodTool(D.find(id).tool)));
t('ids are unique', new Set(D.catalog().map((x) => x.id)).size === D.catalog().length);
t('the healthcare guide keeps patient data out', /never be pasted|Never include real patient/.test(D.find('people_ai_healthcare').prompt.body));
t('examples are marked as examples', ['portfolio_health', 'initiative_roi'].every((id) => D.find(id).tool.rows[0][0].startsWith('Example:')));

console.log('--- AI Plugin Packs ---');
const packs = D.catalog().filter((x) => x.kind === 'pack');
t('three packs', JSON.stringify(packs.map((p) => p.t)) === JSON.stringify(['Clinical and Customer Feedback Intelligence', 'AI PRD and Guardrail Builder', 'Executive Portfolio Health and ROI Pack']));
t('each pack downloads as Markdown with its commands and setup prompt', packs.every((p) => p.prompt.fmt === 'md' && p.prompt.kind === 'pack' && p.commands.every((c) => p.prompt.body.includes(c[0])) && p.prompt.body.includes('## Setup prompt')));
t('each pack has a Try in Compass line under 400 characters', packs.every((p) => p.prompt.run.length > 40 && p.prompt.run.length <= 400));
t('each pack notes Teams MCP for organizations', packs.every((p) => /MCP server/.test(p.prompt.body)));
const fb = D.find('pack_feedback_intel');
t('the feedback pack covers briefings, risk alerts and launch audits', ['/weekly_briefing', '/risk_alert', '/launch_audit'].every((c) => fb.commands.some((x) => x[0] === c)));
t('the feedback pack notes client side HIPAA and PCI masking', /client side HIPAA and PCI masking/.test(fb.note));
t('the PRD pack drafts PRDs with risks, evals and fallbacks', ['/prd_draft', '/risk_register', '/eval_criteria', '/fallback_states'].every((c) => D.find('pack_ai_prd').commands.some((x) => x[0] === c)));
t('the portfolio pack has portfolio checks and ROI scorecards', ['/portfolio_check', '/roi_scorecard'].every((c) => D.find('pack_portfolio_roi').commands.some((x) => x[0] === c)));

console.log('--- words people see ---');
const labels = D.catalog().flatMap((x) => [x.t, x.s, D.KIND_LABEL[x.kind], x.tool ? x.tool.title : '', x.note || '', ...(x.commands || []).map((c) => c[1])])
  .concat(Object.values(D.KIND_LABEL), Object.values(D.FILE_LABEL), D.paletteRows().map((r) => r.g + ' ' + r.t), D.courseRows().map((r) => r.g + ' ' + r.t + ' ' + r.sub),
    ['csv', 'md'].flatMap((f) => D.actions({ fmt: f, kind: 'x' }).map((a) => a.label)));
t('labels, badges and buttons use no hyphens or dashes', labels.every((w) => !DASH.test(w)), labels.filter((w) => DASH.test(w)).join(' | '));
const ui = fs.readFileSync(new URL('../downloads-ui.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../templates-page.js', import.meta.url), 'utf8');
const uiWords = [...ui.matchAll(/'([A-Z][A-Za-z ,.\u2019]{3,})'/g)].map((m) => m[1]);
t('the bar and page text use no hyphens or dashes', uiWords.length > 10 && uiWords.every((w) => !DASH.test(w)), uiWords.filter((w) => DASH.test(w)).join(' | '));
const page = fs.readFileSync(new URL('../templates.html', import.meta.url), 'utf8');
const pageWords = [...page.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '').replace(/<head>[\s\S]*?<\/head>/, '').matchAll(/>([^<>]+)</g)].map((m) => m[1].trim()).filter(Boolean)
  .concat([...page.matchAll(/(?:placeholder|aria-label)="([^"]+)"/g)].map((m) => m[1]));
t('the templates page text uses no hyphens or dashes', pageWords.length > 5 && pageWords.every((w) => !DASH.test(w)), pageWords.filter((w) => DASH.test(w)).join(' | '));

console.log('--- Topics filtering ---');
t('a word finds the template', D.filter('roi', '', '').map((x) => x.id).includes('initiative_roi'));
t('every word must match', D.filter('roi interview', '', '').length === 0);
t('an area narrows to what covers it', D.filter('', 'aiIndividual', '').every((x) => x.areas.includes('aiIndividual')) && D.filter('', 'aiIndividual', '').length >= 3);
t('a column narrows to that column', D.filter('', '', 'careers').map((x) => x.id).join() === 'exec_interview_prep,first_90_days');
t('the tool title is searchable too', D.filter('matrix', '', '').map((x) => x.id).includes('portfolio_health'));
const tp = fs.readFileSync(new URL('../topics-page.js', import.meta.url), 'utf8');
t('Topics shows each column\u2019s templates, unless downloads are switched off', /templates\(c\.id\)/.test(tp) && /aiDownloads === false\)\) return ''/.test(tp));

console.log('--- search palette (Ctrl K) ---');
const rows = D.paletteRows();
t('every pack, template and playbook is a palette row', rows.length === D.catalog().length && rows.every((r) => /^\/templates#[a-z0-9_]+$/.test(r.u)));
t('packs and templates are grouped', rows.filter((r) => r.g === 'AI Plugin Packs').length === 4 && rows.filter((r) => r.g === 'Templates and playbooks').length === 12);
t('every course AI prompt is a palette row that opens its bar', D.courseRows().length === 28 && D.courseRows().every((r) => /^\/lesson\?course=[A-Za-z]+-[a-z]+&lesson=1#aiCompanion$/.test(r.u)));
const sh = fs.readFileSync(new URL('../pa-shell.js', import.meta.url), 'utf8');
t('the palette loads the catalog and searches it', /addScript\("downloads-core\.js", "DownloadsCore"\)/.test(sh) && /DL\.paletteRows\(\)\.concat\(DL\.courseRows\(\)\)/.test(sh));
t('the palette leaves them out when downloads are switched off', /features\(\)\.aiDownloads !== false/.test(sh));
t('Go to lists the templates page', /t: "Templates and AI Plugin Packs", i: "✦", u: "\/templates"/.test(sh));

console.log('--- Saved Library ---');
t('templates are a saved type', S.TYPES.includes('template') && S.LABEL.template === 'Templates and AI' && !DASH.test(S.EMPTY_TYPE.template || ''));
t('every pack and template can be saved', D.catalog().every((x) => { const p = S.pack(D.saveData(x)); return p && p.id === 'template_' + x.id && p.data.url === '/templates#' + x.id; }));
const rules = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
t('the rules allow the template type', /d\.type in \['guide', 'toolkit', 'framework', 'template', 'compass'\]/.test(rules));
t('the rules allow the aiDownloads switch', /hasOnly\(\[[^\]]*'aiDownloads'[^\]]*'updatedAt'\]\)/.test(rules) && /get\('aiDownloads', true\) is bool/.test(rules));

console.log('--- What\u2019s new ---');
const news = W.list(globalThis.PA_WHATS_NEW, Date.parse('2026-12-31T00:00:00Z'));
t('What\u2019s new announces the packs, course downloads and templates', ['2026-12-27-ai-plugin-packs', '2026-12-27-course-ai-downloads', '2026-12-27-templates-playbooks'].every((id) => news.some((n) => n.id === id)));

console.log('--- Compass: Try in Compass ---');
t('Try in Compass opens /compass with the id', D.compassUrl('pack_ai_prd') === '/compass?prompt=pack_ai_prd');
const g = H.gateLinks('/compass', 'prompt=pack_ai_prd');
t('signed out, Sign in comes back to the same prompt', g.signIn === '/lms-dashboard?next=' + encodeURIComponent('/compass?prompt=pack_ai_prd'));
const dash = fs.readFileSync(new URL('../lms-dashboard.html', import.meta.url), 'utf8');
const m = dash.match(/return (\/\^.*\$\/)\.test\(n\) \? n : ''/);
t('the dashboard follows that link back', !!m && (0, eval)(m[1]).test('/compass?prompt=course_aiindividual_novice'));
const cui = fs.readFileSync(new URL('../compass-ui.js', import.meta.url), 'utf8');
t('signed out the prompt is not loaded; the sign in prompt shows', /\} else if \(signedOut\(\)\) gate\(false\);/.test(cui) && /if \(signedIn\(\)\) \{\n      var run = promptRun\(wantPrompt\)/.test(cui));
t('signed in the prompt waits in the box, it is not sent', /input\.value = run; fit\(\); input\.focus\(\);/.test(cui) && !/applyPrompt[\s\S]{0,600}ask\(run\)/.test(cui));
t('only a plain id is accepted', /\/\^\[a-z0-9_\]\{1,64\}\$\/\.test\(wantPrompt\)/.test(cui));
t('each catalog id passes that check', D.catalog().every((x) => /^[a-z0-9_]{1,64}$/.test(x.id)) && courses.every((c) => /^[a-z0-9_]{1,64}$/.test(D.courseDownloads(c, O[c]).id)));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
