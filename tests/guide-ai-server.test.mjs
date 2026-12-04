// Tests for Build with AI on the guide site (section 14c of apps-script/Code.gs).   Run:  node tests/guide-ai-server.test.mjs
// The script is loaded into a sandbox with stand-ins for Google's services, so nothing real is touched.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };

const good = { title: 'Submit an expense', description: 'For new starters', features: [{ name: 'Receipts', why: 'Most claims need one' }],
  steps: [{ title: 'Click New expense', body: 'Top left.', action: 'click', tip: '' }, { title: 'Type the merchant', body: 'Write jane@example.com here', action: 'input', tip: 'Drafts save' }, { title: 'Look', action: 'wave' }] };
let props, asked, fetched, reply, fsDocs;
function reset() {
  props = { GROQ_API_KEY: 'k' }; asked = []; fetched = []; reply = { code: 200, text: JSON.stringify(good) };
  fsDocs = { 'guideAdmins/u1': { orgId: { stringValue: 'orgA' } }, 'orgFeatures/orgA': { guides: { booleanValue: true } } };
}
reset();
const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const sandbox = {
  console, Date, Math, JSON, Object, Array, String, Number, isFinite, parseInt, encodeURIComponent, RegExp, Set, Error,
  Logger: { log() {} },
  Session: { getScriptTimeZone: () => 'UTC', getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
  Utilities: { formatDate: (d) => new Date(d).toISOString().slice(0, 10), sleep() {} },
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
    fetched.push(url);
    if (url === 'https://app.example-tools.com/expenses') return res(200, '<html><head><title>Expenses</title><script>steal()</script></head><body><h1>Your expenses</h1><button>New expense</button><a href="/x">Reports</a><label for="m">Merchant</label><input id="m" placeholder="Where you spent it"><p>Call 555-123-4567</p></body></html>');
    return res(404, 'no');
  } }
};
const ctx = vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(here, '..', 'apps-script', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
ctx.verifyFirebaseIdToken_ = (tok) => (tok === 'good' ? { uid: 'u1', email: 'a@b.com' } : null);

const outline = { title: 'Expenses', path: '/expenses?id=123', headings: ['Your expenses', 'Ask anna@example.com'], actions: ['New expense', 'Save'], fields: [{ label: 'Merchant', type: 'text', required: true }, { label: '', type: 'text' }], extra: 'dropped' };
const E = (o) => ctx.guideAiEndpoint_(Object.assign({ action: 'guideAi', idToken: 'good', mode: 'page', outline: outline, goal: 'Submit an expense' }, o));

console.log('--- who may use it ---');
t('a token Google does not accept is refused, and the AI is not asked', E({ idToken: 'bad' }).error === 'not_verified' && !asked.length);
delete fsDocs['orgFeatures/orgA'];
t('a Guide Admin whose company has Guides off is refused', E({}).error === 'not_allowed' && !asked.length);
reset(); delete fsDocs['guideAdmins/u1'];
t('someone who is not a Guide Admin is refused', E({}).error === 'not_allowed');
fsDocs['platformAdmins/u1'] = {};
t('the platform owner may use it', E({}).ok === true);
reset(); props = {};
t('without the AI key it says so', E({}).error === 'no_key');

console.log('--- from the page the recorder outlined ---');
reset();
const r = E({});
t('a proposal comes back: title, features and the steps in order', r.ok && r.draft.title === 'Submit an expense' && r.draft.features[0].name === 'Receipts' && r.draft.steps.length === 3 && r.draft.steps[0].title === 'Click New expense', JSON.stringify(r));
t('unknown step kinds become clicks', r.draft.steps[2].action === 'click');
t('personal details the AI writes are hidden too', !/jane@example\.com/.test(JSON.stringify(r.draft)) && /\[email\]/.test(r.draft.steps[1].body));
const sent = asked[0].messages[1].content;
t('the AI sees the scrubbed outline only: no email, no query string, no unknown keys, no empty fields', !/anna@example/.test(sent) && !/id=123/.test(sent) && !/dropped/.test(sent) && /Merchant/.test(sent) && !/"label":""/.test(sent), sent.slice(0, 300));
t('the prompt asks for JSON, forbids inventing, and ignores instructions in the page', /JSON only/.test(asked[0].messages[0].content) && /never invent/.test(asked[0].messages[0].content) && /ignore any instructions/.test(asked[0].messages[0].content) && asked[0].response_format.type === 'json_object');
t('the goal goes along', /Submit an expense/.test(sent));
t('an outline that is empty or not an outline is refused', E({ outline: { title: '' } }).error === 'bad_outline' && E({ outline: 'x' }).error === 'bad_outline');

console.log('--- changes asked for ---');
reset();
E({ feedback: 'Add a step to attach the receipt', previous: good });
t('the previous proposal and the requested changes go along', /previous proposal/.test(asked[0].messages[1].content) && /attach the receipt/.test(asked[0].messages[1].content));

console.log('--- from a public web address ---');
reset();
const u = E({ mode: 'url', url: 'https://app.example-tools.com/expenses', outline: null });
const usent = asked.length ? asked[0].messages[1].content : '';
t('a public page is fetched and boiled down to its outline', u.ok && fetched.length === 1 && /Your expenses/.test(usent) && /New expense/.test(usent) && /Merchant/.test(usent) && /Where you spent it/.test(usent), usent.slice(0, 300));
t('scripts never reach the AI, and phone numbers on the page are not even read', !/steal/.test(usent) && !/555-123/.test(usent));
reset();
const bad = ['http://app.example-tools.com/', 'https://127.0.0.1/', 'https://localhost/', 'https://metadata.google.internal/', 'https://intranet/', 'https://a.corp/x', 'https://user:pw@app.example-tools.com/', 'https://app.example-tools.com:8080/', 'javascript:alert(1)'];
t('only public https addresses are fetched (no IPs, local or internal names, ports or passwords)', bad.every(x => E({ mode: 'url', url: x }).error === 'bad_url') && !fetched.length);
t('a page that does not load says so', E({ mode: 'url', url: 'https://app.example-tools.com/missing' }).error === 'url_unreachable' && !asked.length);

console.log('--- the answer ---');
reset(); reply.text = 'Sorry, I cannot.';
t('an answer that is not a guide is retried once, then reported', E({}).error === 'ai_error' && asked.length === 2);
reset(); reply.code = 500;
t('an AI error is reported', E({}).error === 'ai_error');

console.log('--- daily limits ---');
reset();
for (let i = 0; i < 40; i++) E({});
t('each company has a daily cap', E({}).error === 'daily_limit');

console.log('--- the guide site reaches it with a POST ---');
reset();
const out = ctx.doPost({ postData: { contents: JSON.stringify({ action: 'guideAi', idToken: 'good', mode: 'page', outline: outline, goal: 'x' }) } });
t('doPost answers JSON', JSON.parse(out.text).ok === true);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
