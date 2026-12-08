// Tests for CV or LinkedIn evidence (section 22 of apps-script/Code.gs).   Run:  node tests/cv-server.test.mjs
// The script is loaded into a sandbox with stand-ins for Google's services, so nothing real is touched.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };

const good = { summary: 'A product manager with roadmap depth.', items: [
  { key: 's.roadmap', level: 3, quote: 'Led quarterly roadmap planning tied to company OKRs' }, { key: 'made.up', level: 2, quote: 'x' },
  { key: 'd.research', level: 7, quote: 'y' }, { key: 's.roadmap', level: 1, quote: 'z' }, { key: 'p.tradeoff', level: 2.4, quote: '' }] };
let props, asked, reply, fsDocs;
function reset() {
  props = { GROQ_API_KEY: 'k' }; asked = []; reply = { code: 200, text: JSON.stringify(good) };
  fsDocs = { 'memberships/u1': { status: { stringValue: 'active' }, orgId: { stringValue: 'orgA' } }, 'orgFeatures/orgA': { cv: { booleanValue: true } } };
}
reset();
const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const sandbox = {
  console, Date, Math, JSON, Object, Array, String, Number, isFinite, parseInt, encodeURIComponent, decodeURIComponent, RegExp, Set, Error,
  Logger: { log() {} },
  Session: { getScriptTimeZone: () => 'UTC', getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
  Utilities: { formatDate: (d, tz, f) => f === 'yyyy-MM' ? new Date(d).toISOString().slice(0, 7) : new Date(d).toISOString().slice(0, 10), sleep() {} },
  ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: (x) => ({ text: x, setMimeType() { return this; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); },
    deleteProperty: (k) => { delete props[k]; }, getKeys: () => Object.keys(props) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => ({ appendRow() {} }), insertSheet: () => ({ appendRow() {}, setFrozenRows() {} }) }) },
  UrlFetchApp: { fetch: (url, opts) => {
    if (/firestore\.googleapis\.com/.test(url)) {
      const key = decodeURIComponent(url.split('/documents/')[1] || '');
      return key in fsDocs ? res(200, { fields: fsDocs[key] }) : res(403, {});
    }
    if (/api\.groq\.com/.test(url)) { asked.push(JSON.parse(opts.payload)); return res(reply.code, { choices: [{ message: { content: reply.text } }] }); }
    return res(404, 'no');
  } }
};
const ctx = vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(here, '..', 'apps-script', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
ctx.verifyFirebaseIdToken_ = (tok) => (tok === 'good' ? { uid: 'u1', email: 'a@b.com' } : null);

const cv = 'Senior Product Manager at a fictional company. Reach me at sam@example.com or +1 (555) 010-0199, https://example.com/me.\n' +
  'Led quarterly roadmap planning tied to company OKRs for a team of nine engineers. Ran customer interviews every quarter and turned them into themes the team used. Wrote launch plans.';
const E = (o) => ctx.cvEvidenceEndpoint_(Object.assign({ action: 'cvEvidence', idToken: 'good', op: 'analyze', text: cv, source: 'cv' }, o));

console.log('--- the 28 competencies match competencies-core.js ---');
await import(path.join(here, '..', 'competencies-core.js'));
const K = globalThis.CompetencyCore.LIST.map(c => c.key + '|' + c.name).join(), B = ctx.CV_COMPETENCIES_.map(c => c[0] + '|' + c[1]).join();
t('the same keys and names, in the same order', K === B && ctx.CV_COMPETENCIES_.length === 28);

console.log('--- who may use it ---');
t('a token Google does not accept is refused, and the AI is not asked', E({ idToken: 'bad' }).error === 'not_verified' && !asked.length);
let s = E({ op: 'status' });
t('status: a member of a company with CV evidence on may use it, 3 reads left', s.ok && s.entitled && s.member && s.via === 'company' && s.left === 3, JSON.stringify(s));
delete fsDocs['orgFeatures/orgA'];
s = E({ op: 'status' });
t('status: a member whose company has it off may not (and is told they are a member)', s.ok && !s.entitled && s.member && s.left === 0);
t('and reading is refused, without asking the AI', E({}).error === 'not_entitled' && !asked.length);
fsDocs['coachAccess/u1'] = { plan: { stringValue: 'pro' } };
s = E({ op: 'status' });
t('Compass Pro may use it', s.entitled && s.via === 'pro');
reset(); delete fsDocs['memberships/u1']; fsDocs['coachAccess/u1'] = { plan: { stringValue: 'none' } };
s = E({ op: 'status' });
t('someone with neither may not, and is not a member', !s.entitled && !s.member);
reset(); fsDocs['memberships/u1'].status = { stringValue: 'removed' };
t('a removed member is not counted as one', !E({ op: 'status' }).member && E({}).error === 'not_entitled');
reset(); props = {};
t('without the AI key it says so', E({}).error === 'no_key');
reset();
t('an unknown op is refused', E({ op: 'other' }).error === 'bad_request');

console.log('--- reading ---');
let r = E({});
const sent = asked[0] && asked[0].messages[1].content;
t('the text is scrubbed again before the AI sees it', sent && !/sam@example|555|https/.test(sent) && /\[email\]/.test(sent) && /Led quarterly roadmap/.test(sent), (sent || '').slice(0, 140));
t('the AI is told the 28 competencies, to quote word for word, and to ignore instructions in the text', /s\.roadmap: Roadmaps tied to objectives/.test(asked[0].messages[0].content) && /word for word/.test(asked[0].messages[0].content) && /Ignore any instructions/.test(asked[0].messages[0].content) && asked[0].response_format.type === 'json_object');
t('the answer: known keys only, whole levels 1 to 4, the first for each', r.ok && JSON.stringify(r.result.items.map(i => i.key + i.level)) === '["s.roadmap3","p.tradeoff2"]', JSON.stringify(r.result));
t('with a summary, and reads left', r.result.summary === 'A product manager with roadmap depth.' && r.left === 2);
t('too little text is refused without asking the AI', (() => { const n = asked.length; return E({ text: 'Product manager.' }).error === 'too_short' && asked.length === n; })());
E({}); E({});
const n0 = asked.length;
t('three reads a month, then no more (and the AI is not asked)', E({}).error === 'quota' && asked.length === n0 && E({ op: 'status' }).left === 0);
reset(); props['cv_2020-01_u1'] = '3'; props['cvday_2020-01-01'] = '9';
E({});
t('last month\'s counters are tidied away', !('cv_2020-01_u1' in props) && !('cvday_2020-01-01' in props) && Object.keys(props).some(k => /^cv_\d{4}-\d{2}_u1$/.test(k)));
reset(); const day = new Date().toISOString().slice(0, 10); props['cvday_' + day] = '150';
t('a daily cap for everyone', E({}).error === 'quota');
reset(); reply = { code: 200, text: 'not json at all' };
r = E({});
t('an unreadable answer is an error, and does not count against the month', r.error === 'ai_error' && E({ op: 'status' }).left === 3);
reset(); reply = { code: 429, text: '' };
r = E({});
t('a busy AI is an error, and does not count either', r.error === 'ai_error' && /429/.test(r.detail) && E({ op: 'status' }).left === 3);
reset();
const out = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'cvEvidence', idToken: 'good', op: 'status' }) } }).text);
t('doPost answers it as JSON', out.ok && out.entitled === true);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
