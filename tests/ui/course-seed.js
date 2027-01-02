// Classic script: one scenario for course.html (the Complete Course) before its modules run.
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'new';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  window.PA_TOOL_PAGE_BASE = 'http://127.0.0.1:8799/faketool-';
  window.PA_TOOL_CORE_BASE = './fakecore-';
  const user = (uid, email, name) => ({ uid: uid, email: email, displayName: name, getIdToken: async function(){ return 'tok'; } });
  window.__fakeUser = scn === 'signedout' ? null : user('uC', 'cara@example.com', 'Cara Course');
  try { Object.keys(localStorage).filter(k => /^pa_course/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  // done in this browser before signing in
  if (scn === 'merge') localStorage.setItem('pa_course', JSON.stringify({ done: { pm110: { at: '2027-01-01T09:00:00.000Z' }, pm210: { at: '2027-01-01T10:00:00.000Z' } }, last: 'pm210' }));
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  window.__art = { good: b64({ kit: 'moscow', title: 'Fake scope for August', scores: [2, 2, 1, 2], checks: ['Fake check: nothing in Won\'t have.'] }),
    weak: b64({ kit: 'moscow', title: 'Fake thin scope', scores: [1, 1, 0, 1] }), rice: b64({ kit: 'rice', title: 'Fake RICE sheet', scores: [2, 2, 2, 2] }) };
  const ts = (ms) => ({ toMillis: () => ms, toDate: () => new Date(ms) });
  const sub = (over) => Object.assign({ uid: 'uC', orgId: 'orgA', moduleId: 'pm320', kit: 'moscow', mode: 'manual', status: 'submitted',
    quiz: { answers: [1, 1, 1], score: 3, total: 3 }, artifact: { data: window.__art.good, title: 'Fake scope for August', summary: '' },
    auto: { scores: [2, 2, 1, 2], total: 7 }, suggest: null, grade: null, reviewed: false, reviewerUid: '', submittedAt: ts(Date.parse('2027-01-02T09:00:00Z')), updatedAt: ts(0) }, over);
  window.__seed = function(store){
    if (scn === 'signedout') return;
    const p = { acceptedAgreementVersion: window.PAAgreement ? window.PAAgreement.AGREEMENT_VERSION : 'Version 5' };
    if (scn === 'merge') p.course = { done: { pm120: { at: '2027-01-02T09:30:00.000Z' } }, last: 'pm120' };
    if (scn === 'deeplink') p.course = { done: { pm110: { at: '2027-01-02T09:30:00.000Z' } }, last: 'pm110' };
    store['progress/uC'] = p;
    store['savedTools/t1'] = { uid: 'uC', tool: 'moscow', title: 'Fake scope for August', summary: '', data: window.__art.good, updatedAt: ts(2000) };
    store['savedTools/t2'] = { uid: 'uC', tool: 'moscow', title: 'Fake thin scope', summary: '', data: window.__art.weak, updatedAt: ts(1000) };
    store['savedTools/t3'] = { uid: 'uC', tool: 'rice', title: 'Fake RICE sheet', summary: '', data: window.__art.rice, updatedAt: ts(3000) };
    store['savedTools/tx'] = { uid: 'uOther', tool: 'moscow', title: 'Not theirs', summary: '', data: window.__art.good, updatedAt: ts(4000) };
    if (/^org|^inreview|^reviewed/.test(scn)){
      store['memberships/uC'] = { orgId: 'orgA', orgName: 'Fake Co', role: 'member', status: 'active', email: 'cara@example.com', displayName: 'Cara Course' };
      store['orgCourse/orgA'] = { grading: scn === 'orgsemi' ? 'semi' : scn === 'orgauto' ? 'auto' : 'manual' };
    }
    if (scn === 'inreview') store['courseSubmissions/uC_pm320'] = sub({ status: 'in_review', reviewerUid: 'uR' });
    if (scn === 'reviewed') {
      store['courseSubmissions/uC_pm320'] = sub({ status: 'graded', reviewed: true, reviewerUid: 'uR', grade: { scores: [1, 1, 0, 1], total: 3, level: 'Draft', passed: false, by: 'reviewer', feedback: 'Fake reviewer feedback.' } });
      store['courseSubmissions/uC_pm330'] = sub({ moduleId: 'pm330', status: 'graded', reviewed: true, reviewerUid: 'uR', grade: { scores: [2, 2, 1, 2], total: 7, level: 'Strong', passed: true, by: 'reviewer', feedback: '' } });
    }
  };
})();
