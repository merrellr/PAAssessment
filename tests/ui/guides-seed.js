// Classic script: one scenario for guides.html (company guides inside Learning) before its modules run.
(function(){
  const scn = new URLSearchParams(location.search).get('scn') || 'member';
  window.__scn = scn;
  window.__errs = [];
  addEventListener('error', e => window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  const user = (uid, email, name) => ({ uid: uid, email: email, displayName: name, getIdToken: async function(){ return 'tok'; } });
  window.__fakeUser = scn === 'signedout' ? null : user('uM', 'mia@example.com', 'Mia Member');
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const guide = (title, steps) => JSON.stringify({ guideId: 'x', title: title, steps: steps });
  window.__seed = function(store){
    if (scn === 'nocompany') return;
    store['memberships/uM'] = { orgId: 'orgA', orgName: 'Acme Example', role: 'member', status: scn === 'removed' ? 'removed' : 'active' };
    if (scn === 'off') return;
    store['orgFeatures/orgA'] = { guides: true };
    if (scn === 'empty') return;
    store['orgGuides/orgA/guides/g1'] = { status: 'published', title: 'Submit an expense', description: 'For new starters', steps: 2, version: 3, updatedByName: 'Gail Admin',
      doc: guide('Submit an expense', [
        { order: 1, title: 'Click New expense', body: 'Top left of the page.', action: 'click', screenshot: { storagePath: 'local:shot_one.png', width: 100, height: 100 }, highlight: { x: 10, y: 20, width: 30, height: 10 } },
        { order: 2, title: 'Type the merchant', action: 'input', syntheticSampleValue: 'Coffee Example', callout: 'Drafts save automatically' }
      ]) };
    store['orgGuides/orgA/guides/g1/shots/shot_one'] = { data: PNG };
    store['orgGuides/orgA/guides/g2'] = { status: 'published', title: 'Approve a request', steps: 1, version: 1, doc: guide('Approve a request', [{ order: 1, title: 'Click Approve', action: 'click' }]) };
    store['orgGuides/orgA/guides/g3'] = { status: 'shared', title: 'Draft only', steps: 1, version: 1, doc: guide('Draft only', [{ order: 1, title: 'Hidden', action: 'click' }]) };
    if (scn === 'member') store['orgGuideProgress/orgA/people/uM'] = { name: 'Mia Member', guides: { g2: { doneAt: '2026-12-01T10:00:00Z' } } };
  };
})();
