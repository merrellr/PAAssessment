// Classic script: one scenario for guide-studio.html (Guide Studio, for Guide Admins) before its modules run.
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'admin';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  const user = (uid, email, name) => ({ uid: uid, email: email, displayName: name, getIdToken: async function(){ return 'tok'; } });
  window.__fakeUser = scn === 'signedout' ? null : scn === 'owner' ? user('owner1', 'owner@x.com', 'Olivia Owner') : user('uGa', 'ga@acme.com', 'Gail Admin');
  // off: a Guide Admin whose company has Guides switched off
  window.__seed = function(store){
    if (scn === 'admin' || scn === 'off') store['guideAdmins/uGa'] = { orgId: 'orgA', orgName: 'Acme Health', email: 'ga@acme.com', name: 'Gail Admin' };
    if (scn === 'admin') store['orgFeatures/orgA'] = { guides: true };
    if (scn === 'owner') store['platformAdmins/owner1'] = { since: 'x' };
  };
})();
