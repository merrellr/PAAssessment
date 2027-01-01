import { __store } from './fake-firebase.js';
// Drives builder.html against the fake Firebase: pick a route, read a lesson, mark it applied, and the company lock.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const rec = () => (__store['progress/uB'] || {}).builder;
const cards = () => Array.prototype.slice.call(document.querySelectorAll('#levels .scard'));
const card = (id) => document.querySelector('#levels .scard[data-step="' + id + '"]');
(async function(){
  try {
    await sleep(800);
    if (scn === 'new'){
      t('someone new picks any of the three routes first', !$('pathView').hidden && !$('routePick').hidden && $('routeView').hidden && [...document.querySelectorAll('#pickList input[type=checkbox]')].map(i => i.value).join() === 'product,design,engineering' && $('pickCancel').hidden);
      $('pickGo').click(); await sleep(100);
      t('with nothing picked, it asks for at least one', /at least one/.test($('pickErr').textContent) && !$('routePick').hidden);
      document.querySelector('#pickList input[value="design"]').click(); $('pickGo').click(); await sleep(300);
      t('picking Design shows its three levels and saves the choice', !$('routeView').hidden && document.querySelectorAll('#levels .level').length === 3 && rec() && rec().route === 'design' && rec().routes.join() === 'design');
      t('only the chosen route has a tab, with a way to change routes', [...document.querySelectorAll('#routeTabs [data-route]')].map(b => b.dataset.route).join() === 'design' && document.querySelector('[data-route="design"]').getAttribute('aria-pressed') === 'true' && !$('pickOpen').hidden);
      t('every card has a role tag, a title, a blurb and its minutes', cards().length === 10 && cards().every(c => c.querySelector('.tag').textContent && c.querySelector('b').textContent && /min/.test(c.textContent)));
      t('on their own, no level is locked', !document.querySelector('.lock') && cards().every(c => c.getAttribute('aria-disabled') !== 'true') && $('lockNote').hidden);
      t('tonight is Level 2, as the assessment suggests, and says so', /Level 2/.test($('tonightTitle').textContent) && !$('tonightNote').hidden && /Level 2/.test($('tonightNote').textContent) && /Prototype in an afternoon/.test($('tonightGo').textContent));
      card('dfail').click(); await sleep(300);
      t('opening a card shows the lesson, its watch outs and the task', !$('stepView').hidden && $('sTitle').textContent === 'AI features fail differently' && document.querySelectorAll('#sBody h3').length === 3 && document.querySelectorAll('#sWatch li').length === 3 && document.querySelectorAll('#aSteps li').length === 4);
      t('the address names the route and the lesson', /route=design/.test(location.search) && /step=dfail/.test(location.search));
      t('the tool link goes to the Learning tool', $('aTool').getAttribute('href') === '/ai-user-flow-and-human-oversight-map');
      t('the note is optional on your own', /optional/.test($('aNoteLabel').textContent) && !$('aForm').hidden && $('aSignIn').hidden);
      $('aMark').click(); await sleep(300);
      t('I applied it saves the lesson with no note needed', rec().done.dfail && rec().done.dfail.at && rec().done.dfail.note === '' && !$('aDone').hidden && /Applied/.test($('aDoneText').textContent));
      t('and offers the next lesson', /Prompts are a design material/.test($('aNext').textContent));
      $('aUndo').click(); await sleep(300);
      t('Mark as not done takes it back off the record', !rec().done.dfail && !$('aForm').hidden);
      $('aNote').value = 'Mapped the wrong answer state for search'; $('aMark').click(); await sleep(300);
      t('a note is kept when they write one', rec().done.dfail.note === 'Mapped the wrong answer state for search' && /Your note/.test($('aDoneNote').textContent));
      $('aNext').click(); await sleep(300);
      t('next opens the following lesson', $('sTitle').textContent === 'Prompts are a design material');
      $('backBtn').click(); await sleep(300);
      t('back on the path, the first card is marked Applied', /Applied/.test(card('dfail').textContent) && !/Applied/.test(card('dprompt').textContent));
      card('devals').click(); await sleep(300); $('aMark').click(); await sleep(300); $('backBtn').click(); await sleep(300);
      $('pickOpen').click(); await sleep(200);
      t('Change routes shows the choice so far, with Cancel', document.querySelector('#pickList input[value="design"]').checked && !$('pickCancel').hidden && /1 of 10 applied|2 of 10 applied/.test($('pickList').textContent));
      document.querySelector('#pickList input[value="product"]').click(); document.querySelector('#pickList input[value="engineering"]').click(); $('pickGo').click(); await sleep(300);
      t('adding Product and Engineering keeps Design on screen, with a tab for each', rec().routes.join() === 'product,design,engineering' && rec().route === 'design' && [...document.querySelectorAll('#routeTabs [data-route]')].map(b => b.dataset.route).join() === 'product,design,engineering');
      document.querySelector('[data-route="product"]').click(); await sleep(300);
      t('the Product route shows its own lessons', !!card('pspec') && !!card('pfund') && rec().route === 'product');
      t('a lesson done on Design counts on Product too', /Applied/.test(card('devals').textContent) && !/Applied/.test(card('pspec').textContent));
      document.querySelector('[data-route="engineering"]').click(); await sleep(300);
      t('switching to Engineering shows its lessons and keeps the design progress', !!card('epair') && rec().route === 'engineering' && !!rec().done.dfail);
      const keys = Object.keys(__store['progress/uB']).sort().join();
      t('the record keeps its other fields and gains only builder', /acceptedAgreementVersion/.test(keys) && /assessmentResult/.test(keys) && /builder/.test(keys), keys);
    } else if (scn === 'locked'){
      t('the company lock is explained with the company name', !$('lockNote').hidden && /Acme Example/.test($('lockNote').textContent));
      t('levels 2 and 3 are locked until level 1 is done', card('dproto').getAttribute('aria-disabled') === 'true' && card('strategy').getAttribute('aria-disabled') === 'true' && card('dfail').getAttribute('aria-disabled') !== 'true' && document.querySelectorAll('.lock').length === 2);
      t('tonight starts at Level 1, whatever the assessment says', /Level 1/.test($('tonightTitle').textContent) && $('tonightNote').hidden);
      card('dproto').click(); await sleep(200);
      t('a locked card does not open', $('stepView').hidden);
      card('dfail').click(); await sleep(300);
      t('the note is asked for by the company', /Acme Example asks for a sentence/.test($('aNoteLabel').textContent));
      $('aMark').click(); await sleep(200);
      t('marking it without a sentence is refused, and says why', !rec().done.dfail && /sentence/.test($('aStatus').textContent) && document.activeElement === $('aNote'));
      for (const id of ['dfail', 'dprompt', 'worth']){
        history.pushState(null, '', '/builder?route=design&step=' + id); dispatchEvent(new PopStateEvent('popstate')); await sleep(250);
        $('aNote').value = 'Applied it to our onboarding flow this week'; $('aMark').click(); await sleep(300);
      }
      t('with a sentence each, all of level 1 saves', ['dfail', 'dprompt', 'worth'].every(id => rec().done[id] && rec().done[id].note.length > 12));
      t('after the last level 1 lesson, next goes to level 2', /Prototype in an afternoon/.test($('aNext').textContent));
      $('backBtn').click(); await sleep(300);
      t('level 2 is open now, level 3 is still locked', card('dproto').getAttribute('aria-disabled') !== 'true' && card('strategy').getAttribute('aria-disabled') === 'true');
      history.pushState(null, '', '/builder?route=design&step=strategy'); dispatchEvent(new PopStateEvent('popstate')); await sleep(250);
      t('a link straight to a locked lesson shows the path instead', $('stepView').hidden && !$('pathView').hidden);
    } else if (scn === 'deeplink'){
      history.pushState(null, '', '/builder?step=eevals'); dispatchEvent(new PopStateEvent('popstate')); await sleep(300);
      t('a link to a lesson opens it on its own route', !$('stepView').hidden && $('sTitle').textContent === 'Evals: testing software that is not deterministic' && /Engineering route/.test($('sLevel').textContent));
      t('and that route joins their chosen ones', rec().routes.join() === 'design,engineering' && rec().route === 'engineering');
      history.pushState(null, '', '/builder?step=strategy'); dispatchEvent(new PopStateEvent('popstate')); await sleep(300);
      t('a shared lesson opens on the route they are on', /Engineering route/.test($('sLevel').textContent));
    } else if (scn === 'signedout'){
      t('signed out, the route picker shows with a note to sign in', !$('routePick').hidden && !$('signedOutNote').hidden);
      document.querySelector('#pickList input[value="engineering"]').click(); $('pickGo').click(); await sleep(300);
      card('epair').click(); await sleep(300);
      t('they can read a lesson, and are asked to sign in to keep progress', !$('stepView').hidden && !$('aSignIn').hidden && $('aForm').hidden && $('aDone').hidden);
      t('nothing is written while signed out', !__store['progress/uB']);
    }
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e)); }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  document.documentElement.setAttribute('data-results', out.join(' || '));
})();
