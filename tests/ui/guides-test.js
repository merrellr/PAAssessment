import { __store } from './fake-firebase.js';
// Drives guides.html against the fake Firebase: members see their company's published guides, step through one and mark it done.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
(async function(){
  try {
    await sleep(700);
    if (scn === 'member'){
      const cards = Array.prototype.slice.call(document.querySelectorAll('#glist .gcard'));
      const titles = cards.map(c => c.querySelector('b').textContent);
      t('a member sees their company’s published guides, not the shared drafts', !$('listView').hidden && titles.length === 2 && titles.indexOf('Draft only') === -1, titles.join());
      t('the page is titled with their company', /Acme Example/.test($('listTitle').textContent));
      t('guides not yet done come first; finished ones are marked Done', titles[0] === 'Submit an expense' && /Done/.test(cards[1].textContent) && !/Done/.test(cards[0].textContent));
      cards[0].click(); await sleep(400);
      t('opening a guide shows step 1 with its screenshot and highlight', !$('guideView').hidden && /Step 1 of 2/.test($('stepN').textContent) && $('stepTitle').textContent === 'Click New expense' && !!document.querySelector('#shot img') && !!document.querySelector('#shot .hl'));
      t('the address links straight to the guide', /[?&]g=g1/.test(location.search));
      t('Back is off on the first step', $('prevBtn').disabled);
      $('nextBtn').click(); await sleep(100);
      t('step 2 shows the practice sample and the tip; the last button marks it done', /Coffee Example/.test($('stepSample').textContent) && !$('stepCallout').hidden && $('nextBtn').textContent === 'Mark as done');
      t('a step without a screenshot says so', /No screenshot/.test($('shot').textContent));
      $('nextBtn').click(); await sleep(300);
      const saved = __store['orgGuideProgress/orgA/people/uM'];
      t('finishing writes only completion: who and when, never what they typed', saved && saved.name === 'Mia Member' && saved.guides.g1 && saved.guides.g1.doneAt && saved.guides.g2 && Object.keys(saved).sort().join() === 'guides,name,updatedAt', JSON.stringify(saved));
      t('and says it’s done', !$('doneView').hidden && /Acme Example/.test($('doneText').textContent));
      $('doneBack').click(); await sleep(100);
      t('back on the list, both are now Done', Array.prototype.slice.call(document.querySelectorAll('#glist .gcard')).every(c => /Done/.test(c.textContent)));
    } else if (scn === 'deeplink'){
      t('a link to one guide opens it straight away', !$('guideView').hidden && $('gTitle').textContent === 'Approve a request');
    } else if (scn === 'hidden'){
      t('a link to a guide that isn’t published shows the list instead', !$('listView').hidden && $('guideView').hidden);
    } else if (scn === 'empty'){
      t('no guides yet: says so', !$('listView').hidden && !$('emptyCard').hidden);
    } else if (scn === 'off'){
      t('Guides not switched on for the company: says so, shows nothing', !$('stateNoCompany').hidden && $('listView').hidden && /isn\u2019t switched on for Acme Example/.test($('noCompanyText').textContent));
    } else if (scn === 'nocompany' || scn === 'removed'){
      t('not in a company: told where guides come from', !$('stateNoCompany').hidden && $('listView').hidden);
    } else if (scn === 'signedout'){
      t('signed out: asked to sign in first', !$('stateSignedOut').hidden);
    }
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e)); }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  document.documentElement.setAttribute('data-results', out.join(' || '));
})();
