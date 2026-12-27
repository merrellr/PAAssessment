// Tests for funnel-telemetry.js (PAFunnel).   Run:  node --experimental-default-type=module tests/funnel-telemetry.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const F = require('../funnel-telemetry.js');

let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };

function env() {
  const mem = {}, got = [];
  let clock = 1000;
  const e = {
    got, mem, tick: (ms) => { clock += ms; },
    analytics: () => ({ event: (n, p) => got.push([n, p]) }),
    store: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } },
    now: () => clock
  };
  return e;
}

console.log('--- downloads and copies ---');
let e = env(), f = F.make(e);
t('a download fires asset_download with the item and format', f.assetDownload('kit_regulated_ai', 'csv') && JSON.stringify(e.got[0]) === JSON.stringify(['asset_download', { item: 'kit_regulated_ai', fmt: 'csv' }]));
t('a copy fires asset_copy', f.assetCopy('pack_ai_prd', 'md') && e.got[1][0] === 'asset_copy' && e.got[1][1].fmt === 'md');
t('an item that is not a plain id is dropped, so no text rides along', !f.assetDownload('My notes about Jane Doe', 'md') && !f.assetDownload('x'.repeat(41), 'md') && e.got.length === 2);
t('a format other than md or csv is dropped', !f.assetDownload('pack_ai_prd', 'pdf') && e.got.length === 2);
t('unknown fields are never sent', JSON.stringify(F.clean('asset_copy', { item: 'a_b', fmt: 'md', email: 'fake@example.com', q: 'hello' })) === '{"item":"a_b","fmt":"md"}');

console.log('--- the sign in prompt ---');
e = env(); f = F.make(e);
t('a sign in prompt fires gate_view for Compass', f.gateView('compass') && e.got[0][0] === 'gate_view' && e.got[0][1].surface === 'compass');
t('a sign in soon after fires gate_signin once', f.signedIn() && e.got[1][0] === 'gate_signin' && e.got[1][1].surface === 'compass' && !f.signedIn() && e.got.length === 2);
e = env(); f = F.make(e);
t('signed in without a prompt first: nothing', !f.signedIn() && e.got.length === 0);
f.gateView('tool_requests'); e.tick(61 * 60 * 1000);
t('a sign in more than an hour later is not counted', !f.signedIn() && e.got.length === 1);
t('an unknown surface is dropped', !f.gateView('somewhere') && e.got.length === 1);

console.log('--- saved then booked ---');
e = env(); f = F.make(e);
t('Book a call with nothing saved: after_save 0', f.bookClick() && JSON.stringify(e.got[0][1]) === '{"after_save":0,"saves":0}');
f.bookmark('template'); f.bookmark('toolkit');
t('a bookmark fires saved_bookmark with its type', e.got[1][0] === 'saved_bookmark' && e.got[1][1].type === 'template');
f.bookClick();
t('Book a call after two saves: after_save 1, saves 2', JSON.stringify(e.got[3][1]) === '{"after_save":1,"saves":2}');
t('an unknown save type is dropped and not counted', !f.bookmark('secret') && (f.bookClick(), e.got[e.got.length - 1][1].saves === 2));
t('the booking links are recognised, other links are not', f.isBookLink('https://www.productadvisory.co/book') && f.isBookLink('/book?src=x') && !f.isBookLink('https://www.productadvisory.co/books') && !f.isBookLink('/booking'));

console.log('--- consent ---');
e = env(); e.analytics = () => null; f = F.make(e);
t('without analytics (no consent) nothing is sent and nothing breaks', f.assetDownload('pack_ai_prd', 'md') === true && e.got.length === 0);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
