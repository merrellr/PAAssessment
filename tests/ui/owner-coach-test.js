// Drives the real owner-coach.html (Compass Pro access) against the fake Firebase.
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
function done(){
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  const all = out.join(' || ');
  document.title = all;
  document.body.setAttribute('data-results', all);
}
(async function(){
  try {
    for (let i = 0; i < 60 && !$('selfGrant'); i++) await sleep(50);
    t('the owner can give their own account Pro in one click', $('selfGrant') && /Give myself access/.test($('selfGrant').textContent) && /Compass Pro access/.test(document.querySelector('#page h1').textContent));
    $('selfGrant').click();
    for (let i = 0; i < 60 && !window.__store['coachAccess/owner1']; i++) await sleep(50);
    const g = window.__store['coachAccess/owner1'];
    t('it saves Pro for their own account', g && g.plan === 'pro' && g.email === 'owner@example.com' && g.note === 'Owner, for testing', JSON.stringify(g || {}));
    await sleep(200);
    t('then it says so, and they are in the list', !$('selfGrant') && /Your own account has Pro/.test($('selfBox').textContent) && /owner@example\.com/.test($('grantList').textContent));
  } catch (e) {
    out.push('FAIL [' + scn + '] test script crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e));
  }
  done();
})();
