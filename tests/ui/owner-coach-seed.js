// Classic script: seeds the fake database before owner-coach.html's modules run.
(function(){
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  window.__scn = 'main';
  window.__fakeUser = { uid: 'owner1', email: 'Owner@Example.com', getIdToken: async function(){ return 'tok'; } };
  window.__seed = function(store, Timestamp){
    store['platformAdmins/owner1'] = { note: 'owner' };
    store['coachAccess/uPro'] = { plan: 'pro', email: 'pro@example.com', grantedAt: Timestamp.now(), note: '' };
  };
})();
