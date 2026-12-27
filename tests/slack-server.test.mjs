// Tests for section 21 of apps-script/Code.gs (Slack notifications) with apps-script/notify.gs (slack-core.js).
// Both run in a sandbox with stand-ins for Google's services, a small in-memory Firestore and a fake Slack.
// Run:  node tests/slack-server.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
function t(label, ok, extra){
  if (ok){ pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); }
}
const DAY = 86400000, HOUR = 3600000;
const MON = Date.parse('2026-11-30T10:00:00Z');   // a Monday, 10am in the script's time zone (UTC here)
const TS = (iso) => ({ __ts: iso });
const all = (n) => Array.from({ length: n }, (_, i) => i + 1);

/* ------------------------------------------------ a fake Slack */
let posts, slackCalls, slackPeople, oauthReply;
function slack(method, opts){
  slackCalls.push(method);
  const res = (body) => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(body) });
  const body = typeof opts.payload === 'string' ? JSON.parse(opts.payload) : (opts.payload || {});
  const tok = String((opts.headers || {}).Authorization || '').replace('Bearer ', '');
  if (method === 'oauth.v2.access') return res(body.code === 'good-code-1234' && body.client_secret === 'sec' ? oauthReply : { ok: false, error: 'invalid_code' });
  if (!/^xoxb-/.test(tok)) return res({ ok: false, error: 'not_authed' });
  if (method === 'users.lookupByEmail') { const id = slackPeople[tok + ':' + body.email]; return res(id ? { ok: true, user: { id } } : { ok: false, error: 'users_not_found' }); }
  if (method === 'chat.postMessage') { posts.push({ tok, channel: body.channel, text: body.text, blocks: body.blocks }); return res({ ok: true, ts: String(1796400000 + posts.length) + '.000100' }); }
  if (method === 'conversations.list') return res({ ok: true, channels: [{ id: 'C0BBBBBB', name: 'general' }, { id: 'C0AAAAAA', name: 'announcements' }] });
  return res({ ok: false, error: 'unknown_method' });
}

function reset(){
  props = { FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: 'KEY' }),
    SLACK_CLIENT_ID: '111.222', SLACK_CLIENT_SECRET: 'sec', SLACK_TOKEN_ORG_org1: 'xoxb-org1', SLACK_TOKEN_ME_solo0001: 'xoxb-solo', NOTIFY_SECRET: 'secret' };
  sheets = { Responses: [['Timestamp']] };
  sentMail = []; quota = 1400; fetchLog = []; tokenFetches = 0; failPaths = []; mailFails = 0; scriptId = 'copy-A';
  posts = []; slackCalls = [];
  slackPeople = { 'xoxb-org1:jane@acme.com': 'U0JANE', 'xoxb-org1:pat@acme.com': 'U0PAT' };
  oauthReply = { ok: true, access_token: 'xoxb-new', team: { id: 'T9', name: 'Acme HQ' }, authed_user: { id: 'U0PAT' } };
  const old = String(MON - 90 * DAY);
  users = [
    { localId: 'learner1', email: 'jane@acme.com', displayName: 'Jane Doe', emailVerified: true, createdAt: old },
    { localId: 'admin001', email: 'pat@acme.com', displayName: 'Pat Admin', emailVerified: true, createdAt: old },
    { localId: 'ghost001', email: 'ghost@acme.com', displayName: 'Gus Ghost', emailVerified: true, createdAt: old },
    { localId: 'solo0001', email: 'sol@solo.com', displayName: 'Sol Solo', emailVerified: true, createdAt: old },
    { localId: 'other001', email: 'o@other.com', emailVerified: true, createdAt: old }
  ];
  const joined = TS(new Date(MON - 60 * DAY).toISOString());
  store = {
    'progress/learner1': { courses: { 'discovery-novice': { completed: all(5) } }, lessonLog: { '2026-11-29': 1 } },
    'progress/admin001': { courses: {} },
    'progress/ghost001': { courses: {} },
    'progress/solo0001': { courses: {} },
    'progress/other001': { courses: { 'discovery-novice': { completed: all(5) } } },
    'memberships/learner1': { orgId: 'org1', role: 'member', status: 'active', joinedAt: joined },
    'memberships/admin001': { orgId: 'org1', role: 'admin', status: 'active', joinedAt: joined },
    'memberships/ghost001': { orgId: 'org1', role: 'member', status: 'active', joinedAt: joined },
    'memberships/other001': { orgId: 'org2', role: 'member', status: 'active', joinedAt: joined },
    'orgs/org1': { name: 'Acme', plan: 'seat', seatLimit: 10, status: 'active' },
    'orgs/org1/members/learner1': { identity: { name: 'Jane Doe', email: 'jane@acme.com' }, courses: {} },
    'orgSlack/org1': { teamId: 'T1', teamName: 'Acme', channelId: 'C0CHAN1', channelName: 'learning', dms: true, events: { celebrate: true, status: true, digest: true } },
    'slackUsers/solo0001': { teamId: 'T2', teamName: 'Solo', slackUserId: 'U0SOLO' }
  };
}
/* ------------------------------------------------ an in-memory Firestore */
let store, users, sheets, props, sentMail, quota, fetchLog, tokenFetches, failPaths;
let mailFails = 0, scriptId = 'copy-A';
function enc(v){
  if (v === null || v === undefined) return { nullValue: null };
  if (v.__ts) return { timestampValue: v.__ts };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  const f = {}; Object.keys(v).forEach(k => { f[k] = enc(v[k]); }); return { mapValue: { fields: f } };
}
const docOut = (p) => ({ name: 'projects/product-advisory-lms/databases/(default)/documents/' + p, fields: enc(store[p]).mapValue.fields });
const children = (col) => Object.keys(store).filter(p => p.indexOf(col + '/') === 0 && p.slice(col.length + 1).indexOf('/') === -1);

function firestore(url, opts){
  const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
  if (opts.headers.Authorization !== 'Bearer sa-token' && !(/-token$/.test(opts.headers.Authorization) && (opts.method || 'get') === 'get')) return res(401, {});
  const base = 'https://firestore.googleapis.com/v1/projects/product-advisory-lms/databases/(default)/documents';
  const [pathPart, qs] = url.slice(base.length).split('?');
  const method = (opts.method || 'get').toLowerCase();
  if (pathPart === ':runQuery'){
    const sq = JSON.parse(opts.payload).structuredQuery;
    const col = sq.from[0].collectionId, f = sq.where.fieldFilter;
    return res(200, children(col).filter(p => store[p][f.field.fieldPath] === f.value.stringValue).map(p => ({ document: docOut(p) })).concat([{ readTime: 'x' }]));
  }
  if (pathPart === ':batchGet'){
    return res(200, JSON.parse(opts.payload).documents.map(n => { const p = n.split('/documents/')[1]; return store[p] ? { found: docOut(p) } : { missing: n }; }));
  }
  const p = decodeURIComponent(pathPart.slice(1));
  if (failPaths.some(f => p.indexOf(f) === 0)) return res(500, {});
  if (method === 'patch'){
    const f = JSON.parse(opts.payload).fields, dec = (v) => v.stringValue !== undefined ? v.stringValue : v.booleanValue !== undefined ? v.booleanValue : v.integerValue !== undefined ? Number(v.integerValue) : v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : v.arrayValue ? (v.arrayValue.values || []).map(dec) : null;
    if (/currentDocument\.exists=true/.test(qs || '') && !store[p]) return res(404, {});
    store[p] = Object.assign({}, store[p] || {});
    if (f.notify) store[p].notify = Object.assign({}, store[p].notify, dec(f.notify)); 
    Object.keys(f).filter(k => k !== 'notify').forEach(k => { store[p][k] = dec(f[k]); });
    return res(200, docOut(p));
  }
  if (method === 'post' && /(^|&)documentId=/.test(qs || '')){
    // create only: fails when the document is already there
    const dp = p + '/' + decodeURIComponent(/documentId=([^&]+)/.exec(qs)[1]);
    if (store[dp]) return res(409, {});
    const f = JSON.parse(opts.payload).fields, plain = {};
    Object.keys(f).forEach(k => { plain[k] = f[k].stringValue !== undefined ? f[k].stringValue : f[k].timestampValue; });
    store[dp] = plain;
    return res(200, docOut(dp));
  }
  if (method === 'delete'){ delete store[p]; return res(200, {}); }
  if (p.split('/').length % 2 === 1) return res(200, { documents: children(p).map(docOut) });
  return store[p] ? res(200, docOut(p)) : res(404, {});
}

const mkSheet = (name) => {
  const rows = sheets[name];
  return {
    appendRow: (r) => { rows.push(r); }, getLastRow: () => rows.length, setFrozenRows(){},
    getDataRange: () => ({ getValues: () => rows }),
    getRange: (row, col, n, w) => ({
      getValues: () => rows.slice(row - 1, row - 1 + n).map(r => [r[col - 1]]),
      setValues: (vals) => { vals.forEach((v, i) => { rows[row - 1 + i] = v.slice(); }); } }),
    deleteRow: (i) => { rows.splice(i - 1, 1); }
  };
};

const sandbox = {
  console, Date, Math, JSON, Object, Array, String, Number, isFinite, parseInt, encodeURIComponent, decodeURIComponent, RegExp, Set, Error,
  Logger: { log(m){ sandbox.__log.push(String(m)); } }, __log: [],
  Session: { getScriptTimeZone: () => 'UTC', getEffectiveUser: () => ({ getEmail: () => 'pat@acme.com' }) },
  Utilities: {
    formatDate: (d, tz, f) => (f === 'Z' ? '+0000' : new Date(d).toISOString().slice(0, 10)),
    base64EncodeWebSafe: (x) => Buffer.from(typeof x === 'string' ? x : Uint8Array.from(x)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    computeRsaSha256Signature: (input, key) => Array.from(crypto.createHash('sha256').update(key + input).digest()),
    computeHmacSha256Signature: (input, key) => Array.from(crypto.createHmac('sha256', key).update(input).digest()),
    getUuid: () => crypto.randomUUID(), sleep(){},
    base64DecodeWebSafe: (s) => Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
    newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(Uint8Array.from(bytes)).toString('utf8') })
  },
  ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: (x) => ({ text: x, setMimeType() { return this; } }) },
  PropertiesService: { getScriptProperties: () => ({
    getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); },
    deleteProperty: (k) => { delete props[k]; }, getKeys: () => Object.keys(props) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {}, waitLock() {} }) },
  MailApp: { getRemainingDailyQuota: () => quota, sendEmail: (m) => { if (mailFails > 0) { mailFails--; throw new Error('mail down'); } sentMail.push(m); quota--; } },
  GmailApp: { getAliases: () => [], sendEmail(){} },
  ScriptApp: { getScriptId: () => scriptId, getProjectTriggers: () => [], newTrigger(){ return { timeBased(){ return { everyHours(){ return { create(){} }; } }; } }; }, deleteTrigger(){} },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({
    getSheetByName: (n) => (sheets[n] ? mkSheet(n) : null),
    insertSheet: (n) => { sheets[n] = []; return mkSheet(n); } }) },
  UrlFetchApp: { fetch: (url, opts) => {
    opts = opts || {};
    fetchLog.push({ url, opts });
    const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
    if (url === 'https://oauth2.googleapis.com/token'){
      tokenFetches++;
      const parts = String(opts.payload.assertion).split('.');
      const claim = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
      sandbox.__lastClaim = claim;
      return parts.length === 3 && opts.payload.grant_type === 'urn:ietf:params:oauth:grant-type:jwt-bearer' ? res(200, { access_token: 'sa-token' }) : res(400, {});
    }
    if (url.indexOf('/accounts:batchGet') > -1){
      if (opts.headers.Authorization !== 'Bearer sa-token') return res(401, {});
      return res(200, { users: users });
    }
    if (url.indexOf('accounts:lookup') > -1){
      const tok = JSON.parse(opts.payload).idToken;
      const u = users.filter(x => tok === x.localId + '-token')[0];
      return u ? res(200, { users: [u] }) : res(400, {});
    }
    if (url.indexOf('firestore.googleapis.com') > -1) return firestore(url, opts);
    if (url.indexOf('https://slack.com/api/') === 0) return slack(url.slice(22), opts);
    throw new Error('unexpected url ' + url);
  } }
};
const ctx = vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(here, '..', 'apps-script', 'notify.gs'), 'utf8'), ctx, { filename: 'notify.gs' });
vm.runInContext(fs.readFileSync(path.join(here, '..', 'apps-script', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
const G = (name) => ctx[name];
const run = (ms, o) => G('slackRun_')(ms, o);
const dmsTo = (ch) => posts.filter(p => p.channel === ch);
const state = (id) => JSON.parse(store['slackState/' + id].s);

console.log('--- the hourly run ---');
reset();
{
  const r = run(MON);
  t('the first run sends no direct messages: it records where everyone is', posts.filter(p => /^U0/.test(p.channel)).length === 0 && !!store['slackState/learner1'] && state('learner1').courses.join() === 'discovery-novice', JSON.stringify(r));
  t('it is Monday, so the channel gets the weekly digest', posts.length === 2 && posts[0].channel === 'C0CHAN1' && posts[0].blocks[0].type === 'header' && posts[0].tok === 'xoxb-org1');
  const prompt = posts[1], week = ctx.CommunityCore.promptFor(MON);
  t('and the weekly community prompt, with a button back to Learning', prompt.channel === 'C0CHAN1' && prompt.text === 'This week\u2019s product prompt: ' + week.t && prompt.blocks[2].elements[0].url === 'https://assessment.productadvisory.co/topics#communityPrompt' && prompt.blocks[2].elements[0].text.text === 'Open Topics in Learning');
  t('the prompt thread is saved for the Learning card', /^[0-9]{10}\.[0-9]{6}$/.test(store['orgSlack/org1'].promptThread) && store['orgSlack/org1'].promptWeek === week.week && store['orgSlack/org1'].channelId === 'C0CHAN1', JSON.stringify(store['orgSlack/org1']));
  t('the prompt is logged', (sheets.Slack || []).some(r => r[1] === '#learning' && r[3] === 'weekly prompt'));
  t('people in companies without Slack are left alone', !store['slackState/other001']);
  t('the run is logged', (sheets.Slack || []).some(r => r[1] === '#learning' && r[3] === 'weekly digest'));

  posts = [];
  store['progress/learner1'].courses['strategy-novice'] = { completed: all(5) };
  store['progress/solo0001'].assessmentResult = { submittedAt: '2026-11-30T10:30:00Z', tier: 'Moderate Experience', overallPct: 55 };
  run(MON + HOUR);
  const jane = dmsTo('U0JANE');
  t('a finished course: one direct message, found by email', jane.length === 1 && /finished/.test(jane[0].text) && slackCalls.includes('users.lookupByEmail'), JSON.stringify(posts.map(p => p.channel)));
  t('the channel celebrates a teammate who shares progress', posts.some(p => p.channel === 'C0CHAN1' && /Jane Doe finished/.test(p.blocks[0].text.text)));
  t('no second digest on the same Monday', posts.filter(p => p.channel === 'C0CHAN1').length === 1);
  t('a person with their own Slack gets theirs there', dmsTo('U0SOLO').length === 1 && dmsTo('U0SOLO')[0].tok === 'xoxb-solo' && /skill check/.test(dmsTo('U0SOLO')[0].text));
  t('their Slack id is remembered', state('learner1').ids.T1.id === 'U0JANE');

  posts = []; slackCalls = [];
  run(MON + 2 * HOUR);
  t('nothing new, nothing sent', posts.length === 0);
  t('no lookups once the id is known', !slackCalls.includes('users.lookupByEmail'));

  store['progress/ghost001'].courses['strategy-novice'] = { completed: all(5) };
  run(MON + 3 * HOUR);
  t('someone not in the Slack workspace gets nothing, and it is not retried every hour', dmsTo('U0GHOST').length === 0 && state('ghost001').ids.T1.id === '' && state('ghost001').courses.includes('strategy-novice'));
}

console.log('--- the weekly community prompt ---');
reset();
{
  run(MON);
  t('one prompt on Monday', posts.filter(p => /product prompt/.test(p.text || '')).length === 1);
  posts = [];
  run(MON + HOUR); run(MON + 24 * HOUR + HOUR);
  t('not again the same week, even on Tuesday', posts.filter(p => /product prompt/.test(p.text || '')).length === 0);
  run(MON + 7 * 24 * HOUR);
  const next = ctx.CommunityCore.promptFor(MON + 7 * 24 * HOUR);
  t('the next Monday brings the next prompt', posts.filter(p => /product prompt/.test(p.text || '')).length === 1 && posts.some(p => p.text === 'This week\u2019s product prompt: ' + next.t) && store['orgSlack/org1'].promptWeek === next.week);
}
reset();
{
  store['orgFeatures/org1'] = { slackPrompts: false };
  run(MON);
  t('the owner\u2019s slackPrompts switch keeps it out of the channel', !posts.some(p => /product prompt/.test(p.text || '')) && posts.length === 1 && !store['orgSlack/org1'].promptThread);
  delete store['orgFeatures/org1'];
  run(MON + HOUR);
  t('and it is not saved up for later that week', !posts.some(p => /product prompt/.test(p.text || '')));
}
reset();
{
  store['orgSlack/org1'].channelId = '';
  run(MON);
  t('no channel picked: no prompt', !posts.some(p => /product prompt/.test(p.text || '')));
}

console.log('--- settings and limits ---');
reset();
{
  run(MON);
  posts = [];
  store['progress/learner1'].notify = { slack: 'important' };
  store['progress/learner1'].courses['strategy-novice'] = { completed: all(5) };
  run(MON + HOUR);
  t('important only: no message for a finished course', dmsTo('U0JANE').length === 0);
  store['progress/learner1'].notify = { slack: 'all' };
  run(MON + 2 * HOUR);
  t('and it is not saved up for later', dmsTo('U0JANE').length === 0);

  store['orgAssignments/org1'] = { items: [{ id: 'a1', course: 'execution-novice', due: '2026-12-03', note: '' }] };
  store['progress/learner1'].notify = { slack: 'important' };
  run(MON + 3 * HOUR);
  const m = dmsTo('U0JANE');
  t('important only: an assignment and its due date still come, in one message', m.length === 1 && /assigned/.test(m[0].text) && /due in 3 days/.test(m[0].text), m.map(x => x.text).join('|'));
  t('the button opens the assigned course', m[0].blocks[1].elements[0].url.includes('lesson?course=execution-novice'));
  t('the channel gets the assignment status 3 days out', posts.some(p => p.channel === 'C0CHAN1' && /0 of 3 have finished/.test(p.blocks[0].text.text)));

  store['progress/learner1'].notify = { slack: 'off' };
  store['orgAssignments/org1'].items.push({ id: 'a2', course: 'strategy-moderate', due: '', note: '' });
  posts = [];
  run(MON + 4 * HOUR);
  t('off means off, even for assignments', dmsTo('U0JANE').length === 0);

  store['orgSlack/org1'].dms = false;
  store['progress/learner1'].notify = { slack: 'all' };
  store['orgAssignments/org1'].items.push({ id: 'a3', course: 'aiOrg-novice', due: '', note: '' });
  run(MON + 5 * HOUR);
  t('a company can turn direct messages off', dmsTo('U0JANE').length === 0);

  posts = [];
  const late = run(MON + 9 * HOUR);
  t('nothing goes out after 6pm', late.stopped === 'outside_hours' && posts.length === 0);
}

console.log('--- daily limits and duplicates ---');
reset();
{
  run(MON);
  const ids = ['discovery-moderate', 'strategy-moderate', 'execution-novice'];
  ids.forEach((c, i) => { store['progress/learner1'].courses[c] = { completed: all(6) }; run(MON + (i + 1) * HOUR); });
  t('at most 2 ordinary messages a day to one person', dmsTo('U0JANE').length === 2, dmsTo('U0JANE').map(x=>x.text).join(' / '));
  run(MON + 7 * HOUR);
  t('the held one waits, even later the same day', dmsTo('U0JANE').length === 2);
  run(MON + DAY);
  t('and goes then', dmsTo('U0JANE').length === 3 && /Execution/.test(dmsTo('U0JANE')[2].text));
  // a second copy of the script (a fresh state, but the same Firestore claims) sends nothing twice
  posts = [];
  store['progress/learner1'].courses['aiOrg-novice'] = { completed: all(5) };
  const saved = store['slackState/learner1'];
  run(MON + DAY + HOUR);
  store['slackState/learner1'] = saved;
  run(MON + DAY + 2 * HOUR);
  t('a message already claimed is not sent again', dmsTo('U0JANE').length === 1);
}

console.log('--- dry run ---');
reset();
{
  props.SLACK_DRY_RUN = 'true';
  run(MON);
  store['progress/learner1'].courses['strategy-novice'] = { completed: all(5) };
  run(MON + HOUR);
  t('with SLACK_DRY_RUN, nothing reaches Slack', !slackCalls.includes('chat.postMessage'));
  t('the messages are written to the dry-run tab instead', (sheets['Slack (dry run)'] || []).length >= 3 && sheets['Slack (dry run)'].some(r => r[1] === 'jane@acme.com'));
  delete props.SLACK_DRY_RUN;
  sandbox.__log.length = 0; G('checkSlackSetup')();
  t('the setup check reports who can get messages, and sends nothing', /people can get Slack messages/.test(sandbox.__log.join(' ')) && !slackCalls.includes('chat.postMessage'));
}

console.log('--- connecting ---');
reset();
{
  const jp = (s) => s;
  const st = G('slackStartEndpoint_')('admin001-token', 'org', 'org1');
  t('an admin gets the Add to Slack address', st.ok && st.url.startsWith('https://slack.com/oauth/v2/authorize?client_id=111.222') && st.url.includes(encodeURIComponent('https://assessment.productadvisory.co/slack-connected')));
  t('a member cannot connect the company', G('slackStartEndpoint_')('learner1-token', 'org', 'org1').error === 'not_admin');
  t('an admin of another company cannot either', G('slackStartEndpoint_')('admin001-token', 'org', 'org2').error === 'not_admin');
  t('nobody signed in: no', G('slackStartEndpoint_')('nope', 'me', '').error === 'not_verified');
  const state = decodeURIComponent(/state=([^&]+)/.exec(st.url)[1]);
  delete store['orgSlack/org1']; delete props.SLACK_TOKEN_ORG_org1;
  t('someone else cannot finish an admin\'s install', G('slackFinishEndpoint_')('learner1-token', 'good-code-1234', state).error === 'bad_state');
  t('a changed state is refused', G('slackFinishEndpoint_')('admin001-token', 'good-code-1234', state.replace(/^./, 'x')).error === 'bad_state');
  t('a bad code is refused by Slack', G('slackFinishEndpoint_')('admin001-token', 'bad-code-123', state).error === 'slack_invalid_code');
  const f = G('slackFinishEndpoint_')('admin001-token', 'good-code-1234', state);
  t('a good install keeps the token in Script Properties only', f.ok && props.SLACK_TOKEN_ORG_org1 === 'xoxb-new' && !JSON.stringify(store['orgSlack/org1']).includes('xoxb'));
  t('and records the workspace for the dashboard', store['orgSlack/org1'].teamName === 'Acme HQ' && store['orgSlack/org1'].teamId === 'T9' && store['orgSlack/org1'].connectedBy === 'admin001');
  t('the admin gets a hello in Slack', posts.some(p => p.channel === 'U0PAT' && /Pick a channel/.test(p.text)));
  const old = G('slackPackState_')({ k: 'org', u: 'admin001', o: 'org1', t: Date.now() - 20 * 60000 });
  t('a state older than 15 minutes is refused', G('slackFinishEndpoint_')('admin001-token', 'good-code-1234', old).error === 'bad_state');

  const ch = G('slackChannelsEndpoint_')('admin001-token', 'org1');
  t('the admin can list channels, sorted', ch.ok && ch.channels.map(c => c.name).join() === 'announcements,general');
  t('a member cannot', G('slackChannelsEndpoint_')('learner1-token', 'org1').error === 'not_admin');
  store['orgSlack/org1'].channelId = 'C0AAAAAA';
  t('send a test to the channel', G('slackTestEndpoint_')('admin001-token', 'org', 'org1').ok && posts.some(p => p.channel === 'C0AAAAAA'));

  const me = G('slackStartEndpoint_')('solo0001-token', 'me', '');
  const ms = decodeURIComponent(/state=([^&]+)/.exec(me.url)[1]);
  oauthReply = { ok: true, access_token: 'xoxb-mine', team: { id: 'T5', name: 'Sol Co' }, authed_user: { id: 'U0SOL2' } };
  const mf = G('slackFinishEndpoint_')('solo0001-token', 'good-code-1234', ms);
  t('a learner can connect their own Slack', mf.ok && props.SLACK_TOKEN_ME_solo0001 === 'xoxb-mine' && store['slackUsers/solo0001'].slackUserId === 'U0SOL2');
  t('and test it', G('slackTestEndpoint_')('solo0001-token', 'me', '').ok && posts.some(p => p.channel === 'U0SOL2' && /test/.test(p.text)));

  t('disconnecting forgets the token and the connection', G('slackDisconnectEndpoint_')('admin001-token', 'org', 'org1').ok && !props.SLACK_TOKEN_ORG_org1 && !store['orgSlack/org1']);
  t('a member cannot disconnect the company', (store['orgSlack/org1'] = { teamId: 'T1' }, props.SLACK_TOKEN_ORG_org1 = 'x', G('slackDisconnectEndpoint_')('learner1-token', 'org', 'org1').error === 'not_admin' && props.SLACK_TOKEN_ORG_org1 === 'x'));
  t('a learner can disconnect their own', G('slackDisconnectEndpoint_')('solo0001-token', 'me', '').ok && !props.SLACK_TOKEN_ME_solo0001 && !store['slackUsers/solo0001']);
  delete props.SLACK_CLIENT_SECRET;
  t('without the app\'s keys it says it is not set up', G('slackStartEndpoint_')('admin001-token', 'org', 'org1').error === 'not_set_up');
}

console.log('--- the settings link in each message ---');
reset();
{
  const sig = G('notifySig_')('learner1');
  const r = G('emailPrefsEndpoint_')('learner1', sig, '', '');
  t('the settings link shows Slack choices when their company has Slack', r.ok && r.slackOn === true && r.slack === 'all' && r.slackNudge === 'weekly');
  const c = G('emailPrefsEndpoint_')('learner1', sig, 'slack', 'important');
  t('and can change them', c.ok && c.slack === 'important' && store['progress/learner1'].notify.slack === 'important');
  t('only known choices', G('emailPrefsEndpoint_')('learner1', sig, 'slack', 'loud').error === 'bad_choice' && G('emailPrefsEndpoint_')('learner1', sig, 'slackNudge', 'daily').error === 'bad_choice');
  t('people without Slack do not see it', G('emailPrefsEndpoint_')('other001', G('notifySig_')('other001'), '', '').slackOn === false);
  t('someone with their own Slack does', G('emailPrefsEndpoint_')('solo0001', G('notifySig_')('solo0001'), '', '').slackOn === true);
  store['orgSlack/org1'].dms = false;
  t('a company that turned direct messages off: not shown', G('emailPrefsEndpoint_')('learner1', sig, '', '').slackOn === false);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
