// Classic script: one scenario for builder.html (the Builder Path) before its modules run.
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'new';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  const user = (uid, email, name) => ({ uid: uid, email: email, displayName: name, getIdToken: async function(){ return 'tok'; } });
  window.__fakeUser = scn === 'signedout' ? null : user('uB', 'bea@example.com', 'Bea Builder');
  window.__seed = function(store){
    if (scn === 'signedout') return;
    const p = { acceptedAgreementVersion: window.PAAgreement ? window.PAAgreement.AGREEMENT_VERSION : 'Version 5', assessmentResult: { categoryPct: { aiIndividual: 60 } } };
    if (scn === 'deeplink') p.builder = { route: 'design', done: {} };
    store['progress/uB'] = p;
    if (scn === 'locked'){
      store['memberships/uB'] = { orgId: 'orgA', orgName: 'Acme Example', role: 'member', status: 'active' };
      store['orgBuilder/orgA'] = { lockLevels: true };
      p.builder = { route: 'design', done: {} };
    }
  };
})();
