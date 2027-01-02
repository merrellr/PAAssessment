// Classic script: one scenario for course-review.html (company admins grading Complete Course submissions).
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'admin';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  window.PA_TOOL_CORE_BASE = './fakecore-';
  const user = (uid, email, name) => ({ uid: uid, email: email, displayName: name, getIdToken: async function(){ return 'tok'; } });
  window.__fakeUser = scn === 'signedout' ? null : scn === 'member' ? user('uC', 'cara@example.com', 'Cara Course') : user('uR', 'rae@example.com', 'Rae Reviewer');
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const art = b64({ kit: 'moscow', title: 'Fake scope for August', scores: [2, 1, 0, 2], checks: ['Fake check: nothing in Won\'t have.'] });
  const ts = (ms) => ({ toMillis: () => ms, toDate: () => new Date(ms) });
  const sub = (over) => Object.assign({ uid: 'uC', orgId: 'orgA', moduleId: 'pm320', kit: 'moscow', mode: 'semi', status: 'submitted',
    quiz: { answers: [1, 1, 1], score: 3, total: 3 }, artifact: { data: art, title: 'Fake scope for August', summary: 'Fake summary' },
    auto: { scores: [2, 1, 0, 2], total: 5 }, suggest: { scores: [2, 1, 1, 2], feedback: 'Fake suggestion from Compass.' }, grade: null,
    reviewed: false, reviewerUid: '', submittedAt: ts(Date.parse('2027-01-02T09:00:00Z')), updatedAt: ts(0) }, over);
  window.__seed = function(store){
    const p = { acceptedAgreementVersion: window.PAAgreement ? window.PAAgreement.AGREEMENT_VERSION : 'Version 5' };
    store['progress/uR'] = p; store['progress/uC'] = p;
    store['memberships/uR'] = { orgId: 'orgA', orgName: 'Fake Co', role: 'admin', status: 'active', email: 'rae@example.com', displayName: 'Rae Reviewer' };
    store['memberships/uC'] = { orgId: 'orgA', orgName: 'Fake Co', role: 'member', status: 'active', email: 'cara@example.com', displayName: 'Cara Course' };
    store['orgCourse/orgA'] = { grading: 'semi' };
    store['courseSubmissions/uC_pm320'] = sub({});
    store['courseSubmissions/uC_pm110'] = sub({ moduleId: 'pm110', kit: 'jtbd', mode: 'manual', suggest: null, status: 'graded', reviewed: true, reviewerUid: 'uR',
      grade: { scores: [2, 2, 2, 1], total: 7, level: 'Strong', passed: true, by: 'reviewer', feedback: 'Fake earlier feedback.' } });
    store['courseSubmissions/uR_pm120'] = sub({ uid: 'uR', moduleId: 'pm120', kit: 'jtbd', mode: 'manual', suggest: null });
    store['courseSubmissions/uZ_pm120'] = sub({ uid: 'uZ', orgId: 'orgB', moduleId: 'pm120', kit: 'jtbd' });
  };
})();
