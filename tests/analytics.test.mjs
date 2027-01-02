// Tests for analytics.js (Google Analytics 4) and for which pages carry it.
// Run:  node --experimental-default-type=module tests/analytics.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../analytics.js';
import { createRequire } from 'node:module';
globalThis.window = globalThis.window || globalThis;
createRequire(import.meta.url)('../downloads-core.js');
const SeoCatalog = createRequire(import.meta.url)('../seo-catalog-core.js');
const Downloads = globalThis.DownloadsCore;

const A = globalThis.PAAnalytics;
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

let pass = 0, fail = 0;
function t(label, ok, extra){
  if (ok){ pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); }
}

const loc = (url) => { const u = new URL(url); return { hostname: u.hostname, origin: u.origin, pathname: u.pathname, search: u.search, hash: u.hash }; };
function env(url, nav) {
  const appended = [];
  return { location: loc(url), navigator: nav || {}, document: { createElement: () => ({}), head: { appendChild: (s) => appended.push(s) } }, appended: appended };
}

console.log('--- the measurement id ---');
t('it is the id the owner gave', A.MEASUREMENT_ID === 'G-4XFS1QWS9H');

console.log('--- where it runs ---');
{
  ['http://localhost:8000/index.html', 'http://127.0.0.1:8777/x.html', 'http://[::1]:3000/', 'http://app.localhost/x', 'http://site.test/x'].forEach(u => {
    const e = env(u);
    t('does nothing on ' + u, A.start(e) === false && !e.dataLayer && e.appended.length === 0);
  });
  const e = env('https://assessment.productadvisory.co/index.html');
  const gScripts = (x) => x.appended.filter(a => /googletagmanager/.test(a.src || ''));
  t('runs on the real site', A.start(e) === true && gScripts(e).length === 1);
  t('it loads the Google script for this id, asynchronously', gScripts(e)[0].src === 'https://www.googletagmanager.com/gtag/js?id=G-4XFS1QWS9H' && gScripts(e)[0].async === true);
  const calls = e.dataLayer.map(a => Array.prototype.slice.call(a));
  t('advertising is off before anything is sent, analytics storage is on', JSON.stringify(calls[0]) === JSON.stringify(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' }]));
  t('until someone accepts, visitors Google places in the EEA, UK or Switzerland get no analytics cookies', calls[1][0] === 'consent' && calls[1][1] === 'default' && calls[1][2].analytics_storage === 'denied' && calls[1][2].ad_storage === 'denied' && calls[1][2].region.indexOf('DE') > -1 && calls[1][2].region.indexOf('GB') > -1 && calls[1][2].region.indexOf('CH') > -1 && calls[1][2].region.indexOf('US') === -1);
  const config = calls.filter(c => c[0] === 'config')[0];
  t('then the id is configured with Google signals and ad personalization off', !!config && config[1] === 'G-4XFS1QWS9H' && config[2].allow_google_signals === false && config[2].allow_ad_personalization_signals === false);
  t('the consent defaults come before the id is configured', calls.findIndex(c => c[0] === 'config') > 1);
  t('Do Not Track is respected', A.start(env('https://assessment.productadvisory.co/', { doNotTrack: '1' })) === false);
  t('so is "yes" from older browsers', A.start(env('https://assessment.productadvisory.co/', { doNotTrack: 'yes' })) === false);
  t('Global Privacy Control is respected', A.start(env('https://assessment.productadvisory.co/', { globalPrivacyControl: true })) === false);
  t('"do not track" set to 0 does not stop it', A.start(env('https://assessment.productadvisory.co/', { doNotTrack: '0' })) === true);
  t('the reason is reported', A.skipReason(env('http://localhost/')) === 'local' && A.skipReason(env('https://x.com/', { doNotTrack: '1' })) === 'do-not-track' && A.skipReason(env('https://x.com/', { globalPrivacyControl: true })) === 'global-privacy-control' && A.skipReason(env('https://x.com/')) === '');
}

console.log('--- what is sent about the address ---');
{
  const clean = (u) => A.cleanUrl(loc(u));
  t('a plain page is sent as it is, without the #part', clean('https://assessment.productadvisory.co/index.html#results') === 'https://assessment.productadvisory.co/index.html');
  t('which course and lesson are kept', clean('https://assessment.productadvisory.co/lesson.html?course=discovery-novice&lesson=5') === 'https://assessment.productadvisory.co/lesson.html?course=discovery-novice&lesson=5');
  t('the button on the website that sent them is kept', clean('https://assessment.productadvisory.co/request-info.html?src=toolkits&who=org&call=1') === 'https://assessment.productadvisory.co/request-info.html?src=toolkits&who=org&call=1');
  t('which tool a roadmap link pointed at is kept', clean('https://assessment.productadvisory.co/tool-requests.html?tool=ai-use-case-prioritization&src=site') === 'https://assessment.productadvisory.co/tool-requests.html?src=site&tool=ai-use-case-prioritization');
  t('an invitation token never leaves the browser', !/token|abc123/.test(clean('https://assessment.productadvisory.co/join.html?token=abc123abc123abc123')));
  t('a company id never leaves the browser', !/orgA|org=/.test(clean('https://assessment.productadvisory.co/company.html?org=orgA')));
  t('anything else is dropped, even next to allowed parameters', clean('https://assessment.productadvisory.co/lesson.html?email=a%40b.com&course=aiOrg-novice&x=1') === 'https://assessment.productadvisory.co/lesson.html?course=aiOrg-novice');
  t('an allowed parameter with odd characters is dropped', clean('https://assessment.productadvisory.co/lesson.html?course=a%40b.com') === 'https://assessment.productadvisory.co/lesson.html');
  t('and one that is far too long', clean('https://assessment.productadvisory.co/lesson.html?course=' + 'a'.repeat(60)) === 'https://assessment.productadvisory.co/lesson.html');
}

console.log('--- which pages have it ---');
{
  const catalogPages = SeoCatalog.pages(Downloads.catalog()).map((x) => x.slug);   // built by tools/build-seo-pages.mjs
  const withIt = catalogPages.concat(['index', 'framework', 'why', 'request-info', 'tool-requests', 'lms-dashboard', 'lesson', 'builder', 'course', 'course-review', 'profile', 'feedback', 'my-tools', 'practice', 'check', 'workspace', 'work-styles', 'coach', 'my-notes', 'whats-new', 'ai-guardrails-kit', 'compass', 'saved', 'topics', 'templates', 'snapshot']);
  const without = ['games', 'owner', 'owner-tools', 'owner-pilot', 'reports', 'company', 'join', 'assessment-dashboard', 'email-settings', 'team-session', 'owner-coach', 'notes-bridge', 'slack-connected', 'guide-studio', 'guides'];
  const forwards = ['my-learning', 'listen', 'badge-limited', 'badge-moderate', 'badge-lots', 'badge-advanced'];   // badge-*: LinkedIn preview cards for each level   // only forward to a page that counts the visit (listen: the retired Listen & watch page)
  const has = (p) => /<script src="analytics\.js"><\/script>/.test(fs.readFileSync(path.join(root, p + '.html'), 'utf8'));
  withIt.forEach(p => t(p + '.html has it', has(p)));
  without.forEach(p => t(p + '.html does not (private, admin or secret-link page)', !has(p)));
  forwards.forEach(p => t(p + '.html does not (it only forwards to a page that does)', !has(p)));
  const inHead = (p) => { const h = fs.readFileSync(path.join(root, p + '.html'), 'utf8'); return h.indexOf('analytics.js') > -1 && h.indexOf('analytics.js') < h.indexOf('</head>'); };
  t('on each page it is in the head, so the page view is counted early', withIt.every(inHead));
  const all = fs.readdirSync(root).filter(f => f.endsWith('.html')).map(f => f.replace(/\.html$/, ''));
  const unknown = all.filter(p => withIt.indexOf(p) === -1 && without.indexOf(p) === -1 && forwards.indexOf(p) === -1);
  t('every page in the site has been decided on (a new page must be added to one of the lists)', unknown.length === 0, unknown.join());
  t('the id appears only in analytics.js, never pasted into a page', all.every(p => fs.readFileSync(path.join(root, p + '.html'), 'utf8').indexOf('G-4XFS1QWS9H') === -1));
}

console.log('--- the visitor\'s choice ---');
{
  const store = (init, throws) => { const d = Object.assign({}, init); return { d, getItem: (k) => { if (throws) throw new Error('blocked'); return k in d ? d[k] : null; }, setItem: (k, v) => { if (throws) throw new Error('blocked'); d[k] = String(v); } }; };
  const e = (url, ls, nav) => Object.assign(env(url, nav), { localStorage: ls });
  const site = 'https://assessment.productadvisory.co/';
  t('nothing stored: nobody has been asked yet', A.readConsent(e(site, store({}))) === '');
  t('"accepted" and "declined" are understood', A.readConsent(e(site, store({ pa_cookie_consent: 'accepted' }))) === 'accepted' && A.readConsent(e(site, store({ pa_cookie_consent: 'declined' }))) === 'declined');
  t('anything else is treated as not asked, never as a yes', A.readConsent(e(site, store({ pa_cookie_consent: 'yes' }))) === '' && A.readConsent(e(site, store({ pa_cookie_consent: '1' }))) === '' && A.readConsent(e(site, store({ pa_cookie_consent: '' }))) === '');
  const ls = store({}); const ev = e(site, ls);
  A.writeConsent(ev, 'accepted');
  t('a choice is written with the time it was made', ls.d.pa_cookie_consent === 'accepted' && /^\d{4}-\d{2}-\d{2}T/.test(ls.d.pa_cookie_consent_at));
  t('blocked storage never breaks the page (the visitor is simply asked again next time)', A.readConsent(e(site, store({}, true))) === '' && (() => { try { A.writeConsent(e(site, store({}, true)), 'accepted'); return true; } catch (x) { return false; } })());
  const tz = (zone, ls, nav) => Object.assign(e(site, ls, nav), { __paTimeZone: zone });
  t('first visit from Europe: show the notice, nothing loads yet', A.decide(tz('Europe/Berlin', store({}))) === 'banner');
  t('first visit from the UK, Ireland, Iceland or Cyprus: the notice too', ['Europe/London', 'Europe/Dublin', 'Atlantic/Reykjavik', 'Asia/Nicosia', 'Atlantic/Canary'].every(z => A.decide(tz(z, store({}))) === 'banner'));
  t('first visit from the US or elsewhere: start Google, no notice', ['America/Chicago', 'America/New_York', 'Asia/Tokyo', 'Australia/Sydney', ''].every(z => A.decide(tz(z, store({}))) === 'start'));
  t('first visit from Moscow or Istanbul: no notice', A.decide(tz('Europe/Moscow', store({}))) === 'start' && A.decide(tz('Europe/Istanbul', store({}))) === 'start');
  t('a European visitor who accepted is not asked again', A.decide(tz('Europe/Paris', store({ pa_cookie_consent: 'accepted' }))) === 'start');
  t('a European visitor who declined is not asked again', A.decide(tz('Europe/Paris', store({ pa_cookie_consent: 'declined' }))) === 'none');
  t('a US visitor who declined (from Cookie settings) stays off', A.decide(tz('America/Chicago', store({ pa_cookie_consent: 'declined' }))) === 'none');
  const acc = e(site, store({ pa_cookie_consent: 'accepted' }));
  A.start(acc);
  t('after an accept, Google gets no "denied" default for any region', acc.dataLayer.map(a => Array.prototype.slice.call(a)).every(c => !(c[0] === 'consent' && c[2] && c[2].region)));
  t('accepted before: start Google, no notice', A.decide(e(site, store({ pa_cookie_consent: 'accepted' }))) === 'start');
  t('declined before: do nothing, no notice', A.decide(e(site, store({ pa_cookie_consent: 'declined' }))) === 'none');
  t('Do Not Track: nothing, even if they had accepted', A.decide(e(site, store({ pa_cookie_consent: 'accepted' }), { doNotTrack: '1' })) === 'none' && A.decide(e(site, store({}), { doNotTrack: '1' })) === 'none');
  t('Global Privacy Control: nothing, and no notice', A.decide(e(site, store({}), { globalPrivacyControl: true })) === 'none');
  t('a local test server still shows the notice (so it can be tested) but never starts Google', A.decide(Object.assign(e('http://localhost:8000/', store({})), { __paTimeZone: 'Europe/Berlin' })) === 'banner' && A.start(e('http://localhost:8000/', store({ pa_cookie_consent: 'accepted' }))) === false);
  const e2 = e(site, store({ pa_cookie_consent: 'accepted' }));
  t('Google and PostHog are each started once per page, however many times it is asked', A.start(e2) === true && A.start(e2) === false && e2.appended.filter(a => /googletagmanager/.test(a.src || '')).length === 1 && e2.appended.filter(a => /posthog/.test(a.src || '')).length === (A.POSTHOG_KEY ? 1 : 0));
  t('Google is not started on the real site unless start is called (accepting is what calls it)', (() => { const x = e(site, store({})); return !x.dataLayer && x.appended.length === 0; })());
  t('the choice key is the one the pages and tests use', A.KEY === 'pa_cookie_consent');
}

console.log('--- the notice is wired into the pages ---');
{
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  ['index', 'lesson', 'profile', 'tool-requests', 'my-tools'].forEach(p => t(p + '.html has a "Cookie settings" link in its footer', /data-cookie-settings[^>]*>Cookie settings<\/a>/.test(read(p + '.html'))));
  t('"Cookie settings" is on My Profile, under Privacy and cookies', /id="privacy"[\s\S]*?data-cookie-settings>Cookie settings<\/button>/.test(read('profile.html')));
  const menu = read('account-menu.js');
  t('signing in counts as accepting (account-menu.js calls acceptFromAccount for every signed-in person, with or without the menu)', /PAAnalytics\.acceptFromAccount\(\)/.test(menu) && menu.indexOf('acceptFromAccount') < menu.indexOf('if (!MENU) return;'));
  t('the Profile menus no longer carry it (one place: My Profile)', !/Cookie settings/.test(menu) && !/Cookie settings/.test(read('lms-dashboard.html').split('id="profileDropdown"')[1].split('</div>\n    </div>')[0]));
  const an = read('analytics.js');
  t('no Google script is added except inside start()', (an.match(/googletagmanager/g) || []).length === 1 && /function start\(env\)[\s\S]*googletagmanager/.test(an));
  t('the notice links to the Privacy Policy used elsewhere on the site', an.indexOf('https://www.productadvisory.co/agreement#data') > -1);
}

// Events: only when analytics is running, only well-formed names
{
  const sent = [];
  const saved = { started: globalThis.__paStarted, gtag: globalThis.gtag };
  globalThis.gtag = (...args) => sent.push(args);
  globalThis.__paStarted = false;
  A.event('assessment_complete', { tier: 'x' });
  t('no event before analytics has started (no consent, privacy signal, or local)', sent.length === 0);
  globalThis.__paStarted = true;
  A.event('assessment_complete', { tier: 'Moderate Experience' });
  A.event('Bad Name!');
  A.event('tool_request');
  t('events go to GA4 once it is running; a malformed name is dropped', sent.length === 2 && sent[0][0] === 'event' && sent[0][1] === 'assessment_complete' && sent[0][2].tier === 'Moderate Experience' && sent[1][1] === 'tool_request' && JSON.stringify(sent[1][2]) === '{}');
  globalThis.__paStarted = saved.started; globalThis.gtag = saved.gtag;
  const page = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  t('the assessment, a vote and a tool request each send their event', /PAAnalytics\.event\('assessment_complete'/.test(page('index.html')) && /PAAnalytics\.event\('tool_vote'/.test(page('tool-requests.html')) && /PAAnalytics\.event\('tool_request'\)/.test(page('tool-requests.html')));
  t('every way of creating an account sends sign_up (email and Google), with no personal details', ['lms-dashboard.html', 'my-tools.html', 'tool-requests.html'].every((f) => /event\('sign_up', \{ method: 'email', from: '[a-z_]+' \}\)/.test(page(f)) && /event\('sign_up', \{ method: 'google', from: '[a-z_]+' \}\)/.test(page(f))) && /event\('sign_up', \{ method: 'email', from: 'skill_check' \}\)/.test(page('index.html')));
}

console.log('--- PostHog ---');
{
  const src = fs.readFileSync(path.join(root, 'analytics.js'), 'utf8');
  t('it stays off until the project key is filled in', A.POSTHOG_KEY === '' || /^phc_[A-Za-z0-9]{20,}$/.test(A.POSTHOG_KEY));
  if (!A.POSTHOG_KEY) {
    const e = env('https://assessment.productadvisory.co/index.html');
    t('with no key, starting analytics loads Google only', A.start(e) === true && e.appended.length === 1 && !e.posthog);
  }
  // The same file with a key, in its own sandbox.
  const vm = await import('node:vm');
  const box = { URL, URLSearchParams, console, Date, Intl };
  box.globalThis = box;
  vm.createContext(box);
  vm.runInContext(src.replace(/var POSTHOG_KEY = '[^']*';/, "var POSTHOG_KEY = 'phc_testtesttesttesttesttest';"), box);
  const B = box.PAAnalytics;
  const e = env('https://assessment.productadvisory.co/lesson.html?course=discovery-novice&lesson=2');
  t('with a key, starting analytics loads Google and PostHog', B.start(e) === true && e.appended.length === 2 && e.appended[1].src === 'https://us-assets.i.posthog.com/static/array.js' && e.appended[1].async === true);
  const init = e.posthog._i[0], cfg = init[1];
  t('PostHog is set up for this project, on the US cloud', init[0] === 'phc_testtesttesttesttesttest' && cfg.api_host === 'https://us.i.posthog.com' && cfg.ui_host === 'https://us.posthog.com');
  t('profiles only for people who sign in', cfg.person_profiles === 'identified_only');
  t('replays hide everything typed, and names, emails and personal details', cfg.session_recording.maskAllInputs === true && /\.pa-acct-who/.test(cfg.session_recording.maskTextSelector) && /#detailsView/.test(cfg.session_recording.maskTextSelector) && /\[data-ph-mask\]/.test(cfg.session_recording.maskTextSelector));
  t('page errors are recorded; Do Not Track is respected by PostHog too', cfg.capture_exceptions === true && cfg.respect_dnt === true);
  const ev = cfg.before_send({ event: '$pageview', properties: { $current_url: 'https://assessment.productadvisory.co/join.html?token=abc123abc123abc123&src=site', $referrer: 'https://assessment.productadvisory.co/company.html?org=orgA#people', $pathname: '/join.html' }, $set_once: { $initial_referrer: 'https://www.google.com/search?q=rob%40example.com' } });
  t('an invitation token never reaches PostHog; harmless parameters are kept', ev.properties.$current_url === 'https://assessment.productadvisory.co/join.html?src=site');
  t('nor a company id, nor the #part', ev.properties.$referrer === 'https://assessment.productadvisory.co/company.html');
  t('another site\'s address is cut to its page (no search words)', ev.$set_once.$initial_referrer === 'https://www.google.com/search');
  t('a lesson address keeps which course and lesson', B.phCleanUrl('https://assessment.productadvisory.co/lesson.html?course=aiOrg-novice&lesson=3&email=a%40b.com') === 'https://assessment.productadvisory.co/lesson.html?course=aiOrg-novice&lesson=3');
  t('nothing on a local test server or with a privacy signal', B.start(env('http://localhost:8000/x.html')) === false && B.start(env('https://assessment.productadvisory.co/', { globalPrivacyControl: true })) === false);
  box.__paPH = true; box.posthog = []; box.posthog.capture = function () { box.posthog.push(['capture'].concat([].slice.call(arguments))); };
  box.posthog.identify = function (id) { box.posthog.push(['identify', id]); };
  box.__paStarted = false;
  B.event('lesson_complete', { course: 'x' });
  B.identify('uid_abc123');
  B.identify('not an id!');
  t('events and the account id go to PostHog once it is running (never a malformed id)', box.posthog.length === 2 && box.posthog[0][1] === 'lesson_complete' && box.posthog[1][1] === 'uid_abc123');
  t('the www and portfolio sites carry the same PostHog rules (one block, kept in step)', /var PH_MASK = /.test(src) && /function phCleanUrl\(u\)/.test(src));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
