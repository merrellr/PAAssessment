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
    // a page long enough to scroll, scrolled part way down, so the Help scroll lock can be checked
    const tall = document.createElement('div'); tall.style.height = '3000px'; document.body.appendChild(tall);
    document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 700); await sleep(50);
    const y0 = window.scrollY;
    $('.pa-help-btn').focus(); $('.pa-help-btn').click(); // a real click focuses the button first
    await until(() => document.querySelector('.pa-help-back.open'));
    { const bs = getComputedStyle(document.body);
      t('while Help is open the page behind it cannot scroll (one scroll bar, the drawer\u2019s)', y0 > 0 && bs.position === 'fixed' && document.body.style.top === -y0 + 'px'
        && document.documentElement.classList.contains('pa-scroll-locked') && document.documentElement.scrollHeight <= window.innerHeight + 1, bs.position + ' ' + document.body.style.top + ' ' + y0); }
    const rows = [...document.querySelectorAll('.pa-help-row')];
    t('Help lists What\u2019s new first, with the count', rows[0] && rows[0].getAttribute('href') === '/whats-new' && /^\d+\+?$/.test(rows[0].querySelector('[data-pa-newscount]').textContent));
    t('then Search, with the shortcut', rows[1] && rows[1].getAttribute('data-pa') === 'search' && /K/.test(rows[1].querySelector('.pa-help-keys').textContent) && !!rows[1].getAttribute('aria-keyshortcuts'));
    t('then Ask Compass', rows[2] && rows[2].getAttribute('data-pa') === 'compass' && /Ask Compass/.test(rows[2].textContent));
    t('focus starts on What\u2019s new', document.activeElement === rows[0]);
    const words = rows.map(r => r.textContent).concat([$('.pa-help-btn').getAttribute('aria-label')]);
    t('Help labels use no hyphens or dashes', words.every(w => !DASH.test(w)), words.join(' | '));
    rows[1].click();
    await until(() => document.querySelector('.palette-backdrop.open'));
    t('Search in Help opens the search palette', !!document.querySelector('.palette-backdrop.open') && !document.querySelector('.pa-help-back.open'));
    t('closing Help gives the page its scroll back, at the same place', getComputedStyle(document.body).position !== 'fixed' && !document.documentElement.classList.contains('pa-scroll-locked') && window.scrollY === y0, window.scrollY + ' vs ' + y0);
    key('Escape'); document.querySelector('.palette input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await until(() => !document.querySelector('.palette-backdrop.open'));
    t('closing it returns focus to Help', document.activeElement === $('.pa-help-btn'), document.activeElement && document.activeElement.className);
    key('k', { ctrlKey: true });
    t('Ctrl K still opens search from anywhere', await until(() => document.querySelector('.palette-backdrop.open'), 1500));
    document.querySelector('.palette input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    key('k', { metaKey: true });
    t('and so does Command K', await until(() => document.querySelector('.palette-backdrop.open'), 1500));
    document.querySelector('.palette input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await until(() => !document.querySelector('.palette-backdrop.open'));

    // Make it yours: like Help, the page behind it holds still, so only the drawer scrolls
    { const y1 = window.scrollY;
      $('.pa-prefs-btn').focus(); $('.pa-prefs-btn').click(); await until(() => document.querySelector('.pa-panel-back.open:not(.pa-help-back)'));
      t('while Make it yours is open the page behind it cannot scroll (one scroll bar)', getComputedStyle(document.body).position === 'fixed' && document.documentElement.classList.contains('pa-scroll-locked'));
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      t('Escape closes it', await until(() => !document.querySelector('.pa-panel-back.open:not(.pa-help-back)'), 1500));
      t('closing it gives the page its scroll back, at the same place', !document.documentElement.classList.contains('pa-scroll-locked') && window.scrollY === y1, window.scrollY + ' vs ' + y1); }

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
      // the daily limit popover beside "N questions left today" (compass-limit-pop.js), for a free account
      window.PACompassTransport = async () => ({ r: { ok: true, text: 'A fake answer.', left: 7, team: false }, passages: [] });
      const li = $('.cp-local-in'); if (li && li.checked) { li.click(); await sleep(30); }   // a starter may have left Local sources only on
      await sleep(400);   // the starter's answer finishes saving first (Compass takes one question at a time)
      window.PACompass.ask('What is a fake question?');
      t('the counter shows the questions left', await until(() => /7 questions left today/.test($('.cp-foot').textContent), 6000), $('.cp-foot').textContent + ' // ' + [...document.querySelectorAll('.cp-log > .cp-msg')].map(m => m.textContent.slice(0, 60)).join(' / '));
      const lb = $('.cp-lp-btn'), lp = $('.cp-lp-pop');
      t('with Need more questions? beside it, closed', !!lb && lb.textContent === 'Need more questions?' && lp.hidden && lb.getAttribute('aria-expanded') === 'false');
      lb.click(); await sleep(20);
      const pr = lp.getBoundingClientRect();
      t('clicking it opens the popover and focuses View Enterprise options', !lp.hidden && document.activeElement === $('.cp-lp-cta') && $('.cp-lp-cta').getAttribute('href') === '/request-info?who=org&src=compass_limit');
      t('the popover sits on screen', pr.width > 120 && pr.left >= 0 && pr.right <= innerWidth && pr.top >= 0, JSON.stringify(pr));
      const lw = [lb.textContent, lp.textContent, $('.cp-lp-x').getAttribute('aria-label')];
      t('its words use no hyphens or dashes', lw.every(w => !DASH.test(w)), lw.join(' | '));
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await sleep(20);
      t('Escape closes it and returns focus to the link', $('.cp-lp-pop').hidden && document.activeElement === $('.cp-lp-btn'));
      t('and the Compass panel stays open', !$('#paCompass').hidden);
      $('.cp-lp-btn').click(); await sleep(20);
      $('.cp-log').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await sleep(20);
      t('a click outside closes it', $('.cp-lp-pop').hidden && $('.cp-lp-btn').getAttribute('aria-expanded') === 'false');
    }
  } catch (e) {
    out.push('FAIL [' + scn + '] threw: ' + (e && e.message || e));
  } finally { done(); }
})();
