// Drives the real header, Help panel and Compass panel against the fake Firebase: What's new and Search live in Help,
// Ctrl K still opens search anywhere, and signed out Compass is a preview that asks the person to sign in.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (s) => document.querySelector(s);
async function until(cond, ms = 6000){ const s = Date.now(); while (Date.now() - s < ms){ if (cond()) return true; await sleep(30); } return false; }
const DASH = /[-\u2010-\u2015\u2212]/;
function done(){
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  const all = out.join(' || ');
  document.title = all;
  document.body.setAttribute('data-results', all);
}
const key = (k, o) => document.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true }, o || {})));

(async () => {
  try {
    await until(() => $('#paNav'));
    t('the header has no separate What\u2019s new link or search button', !document.querySelector('.pa-tools a[href="/whats-new"], .pa-links a[href="/whats-new"], .pa-tools [data-pa="search"]'));
    await until(() => window.WhatsNewCore && window.PA_WHATS_NEW && !$('.pa-help-btn [data-pa-newsdot]').hidden);
    t('the Help button shows a small dot for unseen updates', !$('.pa-help-btn [data-pa-newsdot]').hidden);
    t('and says how many in its label', /new update/.test($('.pa-help-btn').getAttribute('aria-label')), $('.pa-help-btn').getAttribute('aria-label'));
    $('.pa-help-btn').focus(); $('.pa-help-btn').click(); // a real click focuses the button first
    await until(() => document.querySelector('.pa-help-back.open'));
    const rows = [...document.querySelectorAll('.pa-help-row')];
    t('Help lists What\u2019s new first, with the count', rows[0] && rows[0].getAttribute('href') === '/whats-new' && /^\d+\+?$/.test(rows[0].querySelector('[data-pa-newscount]').textContent));
    t('then Search, with the shortcut', rows[1] && rows[1].getAttribute('data-pa') === 'search' && /K/.test(rows[1].querySelector('.pa-help-keys').textContent) && !!rows[1].getAttribute('aria-keyshortcuts'));
    t('focus starts on What\u2019s new', document.activeElement === rows[0]);
    const words = rows.map(r => r.textContent).concat([$('.pa-help-btn').getAttribute('aria-label')]);
    t('Help labels use no hyphens or dashes', words.every(w => !DASH.test(w)), words.join(' | '));
    rows[1].click();
    await until(() => document.querySelector('.palette-backdrop.open'));
    t('Search in Help opens the search palette', !!document.querySelector('.palette-backdrop.open') && !document.querySelector('.pa-help-back.open'));
    key('Escape'); document.querySelector('.palette input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await until(() => !document.querySelector('.palette-backdrop.open'));
    t('closing it returns focus to Help', document.activeElement === $('.pa-help-btn'), document.activeElement && document.activeElement.className);
    key('k', { ctrlKey: true });
    t('Ctrl K still opens search from anywhere', await until(() => document.querySelector('.palette-backdrop.open'), 1500));
    document.querySelector('.palette input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    key('k', { metaKey: true });
    t('and so does Command K', await until(() => document.querySelector('.palette-backdrop.open'), 1500));
    document.querySelector('.palette input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    // Compass
    await until(() => $('#paCompassFab'));
    $('#paCompassFab').click();
    await until(() => document.querySelector('.cp-starter'));
    const input = $('#cpInput');
    await until(() => (scn === 'signedout') === input.readOnly, 3000);
    if (scn === 'signedout'){
      t('signed out, Compass opens with its starters', document.querySelectorAll('.cp-starter').length === 3);
      t('and an example answer', !!$('.cp-example'));
      t('the composer is read only', input.readOnly);
      input.click();
      t('clicking the composer shows the sign in prompt', !$('.cp-gate').hidden);
      $('.cp-gate').hidden = true; $('.cp-gate').innerHTML = '';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      t('pressing Enter shows it too', !$('.cp-gate').hidden && document.activeElement === $('.cp-gate-in'));
      $('.cp-gate').hidden = true; $('.cp-gate').innerHTML = '';
      document.querySelector('.cp-starter[data-starter="bias"]').click();
      await sleep(150);
      t('a starter shows it and sends nothing', !$('.cp-gate').hidden && document.querySelectorAll('.cp-log > .cp-msg').length === 0);
      t('the composer stays empty', input.value === '');
      const a = [...document.querySelectorAll('.cp-gate a')].map(x => x.textContent + ' ' + x.getAttribute('href'));
      t('Sign in and Create account come back to this page', a[0] === 'Sign in /lms-dashboard?next=' + encodeURIComponent(location.pathname.replace(/\.html$/, '') + location.search) && a[1] === 'Create account /lms-dashboard?signup=1&next=' + encodeURIComponent(location.pathname.replace(/\.html$/, '') + location.search), a.join(' | '));
      const gw = [$('.cp-gate').textContent, input.placeholder, $('.cp-send').getAttribute('aria-label'), $('.cp-foot').textContent];
      t('the prompt uses no hyphens or dashes', gw.every(w => !DASH.test(w)), gw.join(' | '));
    } else {
      t('signed in, the composer takes questions', !input.readOnly && $('.cp-gate').hidden);
      t('no sign in prompt or example', !$('.cp-example') && !document.querySelector('.cp-foot .cp-signin'));
      document.querySelector('.cp-starter[data-starter="bias"]').click();
      t('a starter is answered', await until(() => document.querySelectorAll('.cp-log > .cp-msg.cp-a').length >= 1, 6000));
    }
  } catch (e) {
    out.push('FAIL [' + scn + '] threw: ' + (e && e.message || e));
  } finally { done(); }
})();
