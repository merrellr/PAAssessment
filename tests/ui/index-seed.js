// Classic script: sets up one scenario for index.html (the free assessment) before its scripts run.
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'high';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  window.__fakeUser = null;                 // nobody signed in: the free assessment
  // retake: a signed-in learner with an earlier result (an older account: no history list yet)
  if (scn === 'retake') {
    window.__fakeUser = { uid: 'uR', email: 'r@x.com', displayName: 'Re Taker', providerData: [], getIdToken: async function(){ return 'tok'; } };
    window.__seed = function(store){
      store['progress/uR'] = { courses: {}, assessmentResult: { tier: 'Moderate Experience', overallPct: 60, categoryPct: { discovery: 60 }, assessmentId: 'a2', answers: [{ n: 1 }],
        submittedAt: '2026-05-01T00:00:00.000Z', firstSubmittedAt: '2026-01-01T00:00:00.000Z', firstOverallPct: 40, firstTier: 'Limited Experience' } };
    };
  }
  // signedin: a learner with a result from the earlier question set (no questionSetVersion) takes the new one
  if (scn === 'signedin') {
    window.__fakeUser = { uid: 'uS', email: 's@example.com', displayName: 'Sam Example', providerData: [], getIdToken: async function(){ return 'tok'; } };
    window.__seed = function(store){
      store['progress/uS'] = { courses: {}, assessmentResult: { tier: 'Moderate Experience', overallPct: 45, categoryPct: { discovery: 40, strategy: 50 }, assessmentId: 'old1', answers: [{ n: 1 }],
        submittedAt: '2026-06-01T00:00:00.000Z', firstSubmittedAt: '2026-06-01T00:00:00.000Z', firstOverallPct: 45, firstTier: 'Moderate Experience',
        followUps: { p2: { ask: 'stale', choice: 'stale' } } } };
    };
  }
  try { sessionStorage.clear(); } catch (e) { /* ignore */ }
  // edit: a half-finished attempt at the earlier question set is waiting in this tab; it must not be offered
  if (scn === 'edit') { try { sessionStorage.setItem('pa_quiz_progress', JSON.stringify({ answers: [0, 1, 2, null, null, null, null, null, null, null, null, null, null, null], current: 3 })); } catch (e) { /* ignore */ } }

  // Everything the page sends to the Apps Script (anonymous funnel events and the result row) is recorded, not sent.
  window.__posts = [];
  window.fetch = function(url, opts){
    try { window.__posts.push(JSON.parse(opts && opts.body || '{}')); } catch (e) { window.__posts.push({ unreadable: true }); }
    return Promise.resolve({ ok: true, json: async function(){ return {}; }, text: async function(){ return 'OK'; } });
  };
  // The page uses <script> tags for JSONP lookups; nothing here needs an answer.
})();
