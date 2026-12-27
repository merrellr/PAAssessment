// Tests for tool-core.js (the tool roadmap's logic).
// Run:  node --experimental-default-type=module tests/tool-core.test.mjs
import '../tool-core.js';
import '../topics-core.js';
import '../downloads-core.js';

const T = globalThis.ToolCore;
let pass = 0, fail = 0;
function t(label, ok, extra){
  if (ok){ pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('--- the starting list ---');
{
  const ids = T.STARTER_TOOLS.map(x => x.id);
  t('the three already-planned tools come first and are marked planned', same(T.STARTER_TOOLS.slice(0, 3).map(x => x.status), ['planned', 'planned', 'planned']) && T.STARTER_TOOLS.slice(3, 10).every(x => x.status === 'considering'));
  t('the next ideas are planned or under consideration; the live tools are released with a link; no id repeats', T.STARTER_TOOLS.length === 34 && T.STARTER_TOOLS.slice(10).every(x => x.status === 'planned' || x.status === 'considering' || (x.status === 'released' && /^https:\/\/www\.productadvisory\.co\//.test(x.launchUrl))) && T.STARTER_TOOLS.filter(x => x.status === 'released').length === 2 && new Set(T.STARTER_TOOLS.map(x => x.id)).size === 34);
  t('every tool passes the same checks the owner form uses', T.STARTER_TOOLS.every(x => T.validateTool({ title: x.title, description: x.description, category: x.category, status: x.status, order: 0, launchUrl: x.launchUrl || '', topicLane: x.topicLane, preferredFormat: x.preferredFormat }).ok));
  t('titles fit the rules (80) and descriptions (240)', T.STARTER_TOOLS.every(x => x.title.length <= 80 && x.description.length <= 240 && x.category.length <= 40));
  t('ids are web-safe and match what the title would give', T.STARTER_TOOLS.every(x => /^[a-z0-9-]+$/.test(x.id)) && T.slugify('Customer Interview Guide') === 'customer-interview-guide');
  const cats = new Set(T.STARTER_TOOLS.map(x => x.category));
  t('the list touches every part of the framework', ['Prioritization', 'Strategy', 'AI Fluency', 'Discovery', 'Stakeholders', 'Execution'].every(c => cats.has(c)));
}

console.log('--- ordering ---');
{
  const tools = [
    { id: 'a', title: 'A', status: 'planned', voteCount: 2, order: 1 },
    { id: 'b', title: 'B', status: 'considering', voteCount: 9, order: 2 },
    { id: 'c', title: 'C', status: 'released', voteCount: 50, order: 3 },
    { id: 'd', title: 'D', status: 'planned', voteCount: 2, order: 0 },
    { id: 'e', title: 'E', status: 'in_progress', voteCount: 0, order: 4 }
  ];
  t('most votes first, ties by the owner\'s order, released tools last', same(T.sortTools(tools).map(x => x.id), ['b', 'd', 'a', 'e', 'c']), T.sortTools(tools).map(x => x.id).join());
  t('sorting does not change the original list', tools[0].id === 'a');
  t('voting blind: the owner\'s order only, released tools still last, so the order gives no totals away', same(T.sortTools(tools, { blind: true }).map(x => x.id), ['d', 'a', 'b', 'e', 'c']), T.sortTools(tools, { blind: true }).map(x => x.id).join());
}

console.log('--- who can vote ---');
{
  const open = { id: 'x', status: 'planned' };
  t('up to three votes in total', T.MAX_VOTES === 3 && T.votesLeft([]) === 3 && T.votesLeft(['a']) === 2 && T.votesLeft(['a', 'b', 'c']) === 0 && T.votesLeft(['a', 'b', 'c', 'd']) === 0);
  t('an open tool can be voted for', T.voteBlocker(open, [], true) === null);
  t('an unverified email cannot vote yet', T.voteBlocker(open, [], false) === 'verify');
  t('one vote per tool', T.voteBlocker(open, ['x'], true) === 'voted');
  t('a released tool is closed', T.voteBlocker({ id: 'x', status: 'released' }, [], true) === 'closed');
  t('the fourth vote is blocked until one is withdrawn', T.voteBlocker(open, ['a', 'b', 'c'], true) === 'full');
  t('all three open statuses accept votes', ['considering', 'planned', 'in_progress'].every(s => T.voteBlocker({ id: 'x', status: s }, [], true) === null));
  const v = T.buildVote({ uid: 'u1', email: 'Pat@Example.com' }, 'tool-1', 1);
  t('a vote carries uid, tool, lower-cased email and the launch-email choice', same(v, { uid: 'u1', toolId: 'tool-1', email: 'pat@example.com', notify: true }));
  t('the vote id is the person and the tool', T.voteId('u1', 'tool-1') === 'u1_tool-1');
}

console.log('--- suggestions ---');
{
  t('too short is refused', !T.validateSuggestion('hi').ok);
  t('empty is refused', !T.validateSuggestion('   ').ok);
  t('too long is refused', !T.validateSuggestion('x'.repeat(301)).ok);
  t('a normal suggestion is accepted and trimmed', T.validateSuggestion('  A pricing worksheet  ').ok && T.validateSuggestion('  A pricing worksheet  ').text === 'A pricing worksheet');
}

console.log('--- the owner\'s tool form ---');
{
  t('a good form passes', T.validateTool({ title: 'Stakeholder Map', description: 'd', category: 'Stakeholders', status: 'planned', order: '2', launchUrl: '' }).ok);
  t('a name is required', T.validateTool({ title: ' ', status: 'planned', order: 0 }).errors.title !== undefined);
  t('a status is required', T.validateTool({ title: 'X', status: 'nope', order: 0 }).errors.status !== undefined);
  t('a released tool needs its link so voters can find it', T.validateTool({ title: 'X', status: 'released', order: 0, launchUrl: '' }).errors.launchUrl !== undefined);
  t('links must be https', T.validateTool({ title: 'X', status: 'released', order: 0, launchUrl: 'http://a.com' }).errors.launchUrl !== undefined && T.validateTool({ title: 'X', status: 'released', order: 0, launchUrl: 'https://a.com/x' }).ok);
  t('order must be a whole number', T.validateTool({ title: 'X', status: 'planned', order: '1.5' }).errors.order !== undefined && T.validateTool({ title: 'X', status: 'planned', order: '' }).ok);
  const fields = T.buildToolFields({ title: ' Hi ', description: ' d ', category: ' c ', status: 'planned', order: '', launchUrl: '' });
  t('building the fields trims, defaults order to 0 and leaves out an empty link', same(fields, { title: 'Hi', description: 'd', category: 'c', status: 'planned', order: 0 }));
}

console.log('--- the launch-email list ---');
{
  const tools = [{ id: 'a', title: 'Tool A', status: 'released' }, { id: 'b', title: 'Tool, B', status: 'planned' }];
  const votes = [
    { toolId: 'a', email: 'z@x.com', notify: true }, { toolId: 'a', email: 'a@x.com', notify: true }, { toolId: 'a', email: 'a@x.com', notify: true },
    { toolId: 'a', email: 'no@x.com', notify: false }, { toolId: 'b', email: 'b@x.com', notify: true }, { toolId: 'a', email: '', notify: true }
  ];
  t('only people who asked, each once, sorted', same(T.notifyList(votes, 'a'), ['a@x.com', 'z@x.com']));
  const csv = T.buildNotifyCsv(tools, votes);
  t('the CSV lists tool, status and email', csv.split('\r\n').length === 4 && csv.split('\r\n')[0] === 'Tool,Status,Email' && /Tool A,Released,a@x\.com/.test(csv) && /"Tool, B",Planned,b@x\.com/.test(csv), csv);
  t('a formula in a tool name cannot run when opened', T.buildNotifyCsv([{ id: 'a', title: '=HYPERLINK("x")', status: 'planned' }], [{ toolId: 'a', email: 'a@x.com', notify: true }]).indexOf("'=HYPERLINK") > -1);
  t('the real count behind each tool', same(T.countVotes(votes), { a: 5, b: 1 }));
}

console.log('--- December 2026 backlog: no duplicates, lanes and formats ---');
{
  const DASH = /[-\u2010-\u2015\u2212]/;
  const NEW = ['ai-pack-feedback-intelligence', 'ai-pack-prd-guardrails', 'ai-pack-portfolio-roi', 'ai-product-strategy-canvas', 'product-vision-board',
    'opportunity-solution-tree', 'ai-user-flow-oversight-map', 'growth-metrics-cheat-sheet', 'ai-eval-prompt-test-sheet', 'exec-interview-prep-90-days',
    'study-guide-builder', 'product-discovery-workspace'];
  const byId = id => T.STARTER_TOOLS.filter(x => x.id === id)[0];
  t('all twelve new entries are on the list, under consideration and open for votes', NEW.every(id => byId(id) && byId(id).status === 'considering' && T.VOTABLE.indexOf(byId(id).status) > -1));
  const keys = T.STARTER_TOOLS.map(x => T.titleKey(x.title));
  t('no two roadmap entries share a title (case, "&" and punctuation ignored)', new Set(keys).size === keys.length);
  const live = T.LIVE_AND_QUEUED.map(T.titleKey);
  const released = ['build-buy-partner-decision-matrix', 'organizational-impact-score'];
  const queuedOnWww = ['feature-prioritization-scorecard', 'product-strategy-one-pager', 'ai-use-case-prioritization', 'customer-interview-guide',
    'competitive-analysis-matrix', 'stakeholder-map', 'go-to-market-launch-checklist', 'product-metrics-tree', 'ai-readiness-checklist'];
  const clash = T.STARTER_TOOLS.filter(x => released.indexOf(x.id) === -1 && queuedOnWww.indexOf(x.id) === -1 && live.indexOf(T.titleKey(x.title)) > -1);
  t('nothing else repeats a tool live or coming soon on www.productadvisory.co/toolkits', clash.length === 0, clash.map(x => x.id).join(', '));
  t('the entries www already lists are the same entries, not copies', queuedOnWww.concat(released).every(id => byId(id) && live.indexOf(T.titleKey(byId(id).title)) > -1));
  t('none of the new entries repeats a live or queued title', NEW.every(id => live.indexOf(T.titleKey(byId(id).title)) === -1));
  t('"Go-to-Market" and "Go to Market" count as the same title', T.titleKey('Go-to-Market Launch Checklist') === T.titleKey('Go to Market Launch Checklist') && T.titleKey('Pricing & Packaging') === T.titleKey('Pricing and Packaging'));
  t('the Pricing and Packaging Canvas reuses the worksheet entry (one card, votes kept)', byId('pricing-packaging-worksheet').title === 'Pricing and Packaging Canvas' && !T.STARTER_TOOLS.some(x => x.id !== 'pricing-packaging-worksheet' && /pricing/i.test(x.title)));
  t('every entry has a topic lane and a preferred format', T.STARTER_TOOLS.every(x => T.LANES.indexOf(x.topicLane) > -1 && T.FORMATS.indexOf(x.preferredFormat) > -1));
  t('the lanes are the Topic Matrix columns, with the same names', same(T.LANES, globalThis.TopicsCore.COLUMNS.map(c => c.id)) && globalThis.TopicsCore.COLUMNS.every(c => T.LANE_LABELS[c.id] === c.t));
  const fmt = { 'ai-product-strategy-canvas': 'md', 'product-vision-board': 'md', 'opportunity-solution-tree': 'md', 'pricing-packaging-worksheet': 'md',
    'ai-user-flow-oversight-map': 'md', 'growth-metrics-cheat-sheet': 'csvPrimary', 'ai-eval-prompt-test-sheet': 'csvPrimary', 'exec-interview-prep-90-days': 'md',
    'study-guide-builder': 'md', 'ai-pack-feedback-intelligence': 'md', 'ai-pack-prd-guardrails': 'md', 'ai-pack-portfolio-roi': 'md' };
  const wrong = Object.keys(fmt).filter(id => byId(id).preferredFormat !== fmt[id]);
  t('each new entry has the format asked for', wrong.length === 0, wrong.join(', '));
  t('the three AI Plugin Packs sit in the right lanes', byId('ai-pack-feedback-intelligence').topicLane === 'discovery' && byId('ai-pack-prd-guardrails').topicLane === 'discovery' && byId('ai-pack-portfolio-roi').topicLane === 'strategy' && NEW.slice(0, 3).every(id => byId(id).category === 'AI Plugin Pack'));
  t('the Feedback Intelligence pack mentions masking HIPAA and PCI data in the browser', /HIPAA and PCI/.test(byId('ai-pack-feedback-intelligence').description) && /browser/.test(byId('ai-pack-feedback-intelligence').description));
  const dashy = T.STARTER_TOOLS.filter(x => DASH.test(x.title + ' ' + x.description + ' ' + x.category));
  t('no title, description or category has a hyphen or dash', dashy.length === 0, dashy.map(x => x.id).join(', '));
  t('lane and format labels have no hyphen or dash', Object.values(T.LANE_LABELS).concat(Object.values(T.FORMAT_LABELS)).every(l => !DASH.test(l)));
  t('the owner form refuses a hyphen or dash in a name or description', !T.validateTool({ title: 'One-Page PRD', status: 'planned', order: 0 }).ok && !T.validateTool({ title: 'PRD', description: 'A long—winded one', status: 'planned', order: 0 }).ok);
  t('and refuses an unknown lane or format', T.validateTool({ title: 'X', status: 'planned', order: 0, topicLane: 'marketing' }).errors.topicLane && T.validateTool({ title: 'X', status: 'planned', order: 0, preferredFormat: 'xlsx' }).errors.preferredFormat);
  const built = T.buildToolFields({ title: 'X', status: 'planned', order: '', topicLane: 'growth', preferredFormat: 'csvPrimary' });
  t('the lane and format are saved with the tool', built.topicLane === 'growth' && built.preferredFormat === 'csvPrimary' && !('topicLane' in T.buildToolFields({ title: 'X', status: 'planned', order: '', topicLane: '' })));
  const DL = globalThis.DownloadsCore;
  const links = T.STARTER_TOOLS.filter(x => T.learningUrl(x));
  t('every Learning link points at a real template or pack', links.length === 8 && links.every(x => DL.find(T.learningUrl(x).split('#')[1])));
  t('and the Learning version has the same title (or both halves of it)', links.every(x => { const it = DL.find(T.learningUrl(x).split('#')[1]); return T.titleKey(x.title).indexOf(T.titleKey(it.t)) > -1 || T.titleKey(it.t).indexOf(T.titleKey(x.title).split(' ')[1]) > -1; }));
}

console.log('--- Saved Library and Ctrl K stay consistent ---');
{
  await import('../saved-core.js');
  const S = globalThis.SavedCore;
  const tool = T.STARTER_TOOLS.filter(x => x.id === 'growth-metrics-cheat-sheet')[0];
  const item = T.saveItem(tool);
  const packed = S.pack(item);
  t('a roadmap entry saves as a toolkit, with a link back to its card', packed && packed.data.type === 'toolkit' && packed.data.url === '/tool-requests?tool=growth-metrics-cheat-sheet' && packed.id === 'toolkit_roadmap_growth_metrics_cheat_sheet', JSON.stringify(packed));
  t('the saved note names the lane and the format', packed.data.note === 'Tool Roadmap, Growth and Markets, CSV with Copy as Markdown');
  t('every entry can be saved, and no two share a saved id', (() => { const ids = T.STARTER_TOOLS.map(x => S.pack(T.saveItem(x))); return ids.every(Boolean) && new Set(ids.map(p => p.id)).size === ids.length; })());
  const rows = T.paletteRows();
  t('Ctrl K lists the open roadmap entries under Tool Roadmap', rows.length > 0 && rows.every(r => r.g === 'Tool Roadmap' && /^\/tool-requests\?tool=[a-z0-9-]+$/.test(r.u)));
  t('released tools and entries with a Learning template stay out of it', !rows.some(r => /Build, Buy|Organizational Impact|Opportunity Solution Tree|Plugin|Growth Metrics/.test(r.t)) && rows.some(r => r.t === 'Product Vision Board'));
  t('a row shows the status and the lane', rows.filter(r => r.t === 'Product Vision Board')[0].sub === 'Under consideration, Strategy and Delivery');
  const allTitles = rows.map(r => T.titleKey(r.t)).concat(globalThis.DownloadsCore.paletteRows().map(r => T.titleKey(r.t)));
  t('no title appears twice across the roadmap and template rows', new Set(allTitles).size === allTitles.length);
}

console.log('--- the owner\'s one click update ---');
{
  const live = [
    { id: 'go-to-market-launch-checklist', title: 'Go-to-Market Launch Checklist', description: 'A readiness checklist', status: 'considering' },
    { id: 'pricing-packaging-worksheet', title: 'Pricing & Packaging Worksheet', description: 'Work out tiers', status: 'considering' },
    { id: 'okr-builder', title: 'My own OKR name', description: 'My own words', status: 'considering', topicLane: 'strategy', preferredFormat: 'md' },
    { id: 'owner-made-tool', title: 'Something-else', status: 'planned' }
  ];
  const u = T.catalogUpdates(live);
  const of = id => (u.filter(x => x.id === id)[0] || {}).fields;
  t('a dashed title takes the catalog wording and gets its lane and format', of('go-to-market-launch-checklist').title === 'Go to Market Launch Checklist' && of('go-to-market-launch-checklist').topicLane === 'growth' && !('description' in of('go-to-market-launch-checklist')));
  t('the Opportunity Solution Tree sits in Discovery, Design and AI', T.STARTER_TOOLS.find(x => x.id === 'opportunity-solution-tree').topicLane === 'discovery' && T.STARTER_TOOLS.find(x => x.id === 'opportunity-solution-tree').preferredFormat === 'md');
  const ost = (lane) => T.catalogUpdates([Object.assign({}, T.STARTER_TOOLS.find(x => x.id === 'opportunity-solution-tree'), { topicLane: lane })]);
  t('a stored entry still in Strategy moves to Discovery', ost('strategy').length === 1 && ost('strategy')[0].fields.topicLane === 'discovery' && Object.keys(ost('strategy')[0].fields).length === 1);
  t('one the owner put in another lane by hand stays there', ost('growth').length === 0 && ost('discovery').length === 0);
  t('the worksheet is renamed to the canvas', of('pricing-packaging-worksheet').title === 'Pricing and Packaging Canvas' && /willingness to pay/.test(of('pricing-packaging-worksheet').description));
  t('the owner\'s own wording stays, and a tool not in the catalog is left alone', !of('okr-builder') && !of('owner-made-tool'));
  t('nothing is changed twice', T.catalogUpdates(live.map(x => Object.assign({}, x, of(x.id) || {}))).length === 0);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
