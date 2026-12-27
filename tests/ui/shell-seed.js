// Classic script: one scenario for the shared header, Help and Compass (pa-shell.js, compass-ui.js) on topics.html.
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'signedin';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  window.__fakeUser = scn === 'signedout' ? null : { uid: 'uSh', email: 'sam@example.com', displayName: 'Sam Example', emailVerified: true, getIdToken: async function(){ return 'tok'; } };
  try { localStorage.setItem('pa_whats_new_v1', JSON.stringify({ seen: [] })); sessionStorage.clear(); } catch (e) { /* storage off */ }
  window.__seed = function(){};
})();
