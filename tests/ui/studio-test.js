// Drives guide-studio.html against the fake Firebase: Guide Admins and the owner see the studio; others are told how to get it.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
(async function(){
  try {
    await sleep(700);
    if (scn === 'admin'){
      t('a Guide Admin sees the studio with their company', !$('page').hidden && /Guide Admin · Acme Health/.test($('orgLine').textContent));
      t('Open the Guide Library goes to the guide site, in a new tab', $('openLibrary').getAttribute('href') === 'https://guide.productadvisory.co/guides' && $('openLibrary').target === '_blank' && /noopener/.test($('openLibrary').rel));
      t('the recorder install page is linked', $('openRecord').getAttribute('href') === 'https://guide.productadvisory.co/record');
      t('they are told to sign in there with this same account', $('meEmail').textContent === 'ga@acme.com');
      t('three steps to a first guide', document.querySelectorAll('.steps .step').length === 3);
    } else if (scn === 'off'){
      t('a Guide Admin whose company has Guides off is told so, with no studio', !$('stateNoAccess').hidden && $('page').hidden && /switched off for the company/.test($('noAccessText').textContent));
    } else if (scn === 'owner'){
      t('the owner sees it too', !$('page').hidden && /Platform owner/.test($('orgLine').textContent));
    } else if (scn === 'member'){
      t('anyone else is told it is for Guide Admins, and how to ask', !$('stateNoAccess').hidden && $('page').hidden && /Guide Admins/.test($('stateNoAccess').textContent));
    } else if (scn === 'signedout'){
      t('signed out: asked to sign in first', !$('stateSignedOut').hidden && $('page').hidden);
    }
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e)); }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  document.documentElement.setAttribute('data-results', out.join(' || '));
})();
