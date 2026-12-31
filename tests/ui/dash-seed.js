(function(){
  window.__errs = [];
  addEventListener('error', function(e){ window.__errs.push((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno); });
  addEventListener('unhandledrejection', function(e){ window.__errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)); });
  var p = new URLSearchParams(location.search);
  var scn = p.get('scn') || 'member';
  window.__scn = scn;
  window.__fakeUser = { uid: 'uDash', email: 'Dash@Acme.com', displayName: 'Dash User', emailVerified: true, providerData: [], getIdToken: async function(){ return 'tok'; } };
  // the Library: a small lesson audio index, so the test doesn't depend on the real audio/lessons/index.json
  if (scn === 'library'){
    var realFetch = window.fetch;
    window.fetch = function(url, opts){
      if (/audio\/lessons\/index\.json/.test(String(url))) return Promise.resolve(new Response(JSON.stringify({ 'discovery-novice-3': { duration: 290 }, 'strategy-novice-1': { duration: 250 }, 'stakeholder-novice-2': { duration: 310 } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      return realFetch.apply(this, arguments);
    };
  }
  // CV evidence: the Apps Script answers (status, then the AI's reading); 'cvlocked' has no access
  if (scn === 'cv' || scn === 'cvlocked'){
    window.__cvPosts = [];
    var rf = window.fetch;
    window.fetch = function(url, opts){
      var b = null; try { b = opts && opts.body ? JSON.parse(opts.body) : null; } catch (e) {}
      if (b && b.action === 'cvEvidence'){
        window.__cvPosts.push(b);
        var out = b.op === 'status' ? { ok: true, entitled: scn === 'cv', member: true, via: 'company', left: 3 }
          : { ok: true, left: 2, result: { summary: 'A product manager with roadmap and research depth.', items: [
              { key: 's.roadmap', level: 3, quote: 'Led quarterly roadmap planning tied to company OKRs' },
              { key: 'd.research', level: 2, quote: 'Words that are not in the CV at all' }] } };
        return Promise.resolve(new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      return rf.apply(this, arguments);
    };
  }
  window.__seed = function(store, Timestamp){
    store['progress/uDash'] = {
      courses: { 'discovery-novice': { completed: [1, 2], lastLesson: 2, updatedAt: '2026-10-07T09:00:00.000Z', reflections: { l1: 'PRIVATE THOUGHTS' } } },
      profile: { phone: '555-0100', company: 'Acme' },
      assessmentResult: { tier: 'Moderate Experience', overallPct: 55, overallTotal: 23, overallMax: 42, categoryPct: { discovery: 40, strategy: 50, prioritization: 55, execution: 60, stakeholder: 65, aiIndividual: 45, aiOrg: 35 },
        assessmentId: 'dash-1', submittedAt: '2026-10-05T10:00:00.000Z', answers: [{ n: 1, cat: 'discovery', question: 'Q', answer: 'A', points: 1 }] }
    };
    if (scn === 'member' || scn === 'focus' || scn === 'focusdefault' || scn === 'assigned' || scn === 'assignedrole' || scn === 'assignedguide' || scn === 'cv' || scn === 'cvlocked') store['memberships/uDash'] = { orgId: 'orgA', orgName: 'Acme Health', role: 'member', status: 'active', inviteToken: 't', joinedAt: Timestamp.now(), endedAt: null, email: 'dash@acme.com', displayName: 'Dash User' };
    // a course counts as complete only when ALL its real lessons are done (discovery-moderate has 5)
    // a weekly goal of 2, with one lesson finished today and two last month
    if (scn === 'threelessons') { var d = new Date(), key = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      store['progress/uDash'].goals = { weeklyLessons: 2, focus: [] }; store['progress/uDash'].lessonLog = { '2026-09-01': 2 }; store['progress/uDash'].lessonLog[key] = 1; }
    // practice answers: a hard session yesterday, a good one today (Strategy moves up), and a lesson check
    if (scn === 'activity') { var N = Date.now(), Y = N - 864e5, A = function (d, ok, at, src, t) { return { d: d, id: d + at, t: t || 'scenario', ok: ok, at: at, src: src || 'practice' }; };
      store['progress/uDash'].answers = [A('strategy', false, Y - 40), A('strategy', false, Y - 30), A('strategy', false, Y - 20), A('strategy', true, Y - 10, 0, 'knowledge'),
        A('discovery', true, N - 5000, 'lesson', 'knowledge'), A('strategy', true, N - 4500), A('strategy', true, N - 4000), A('strategy', true, N - 3000), A('strategy', true, N - 2000)];
      var td = new Date(N), tk = td.getFullYear() + '-' + ('0' + (td.getMonth() + 1)).slice(-2) + '-' + ('0' + td.getDate()).slice(-2);
      store['progress/uDash'].lessonLog = {}; store['progress/uDash'].lessonLog[tk] = 1; }
    if (scn === 'threelessons') store['progress/uDash'].courses['discovery-moderate'] = { completed: [1, 2, 3], lastLesson: 3, updatedAt: '2026-10-08T09:00:00.000Z' };
    // finished long ago, with a saved reflection on its last lesson: eligible for spaced review
    if (scn === 'allfive') store['progress/uDash'].courses['discovery-moderate'] = { completed: [1, 2, 3, 4, 5], lastLesson: 5, updatedAt: '2026-10-08T09:00:00.000Z', reflections: { '5': 'My own answer to the final question' } };
    // finished only 3 days ago: too soon to review
    if (scn === 'recentdone') store['progress/uDash'].courses['discovery-moderate'] = { completed: [1, 2, 3, 4, 5], lastLesson: 5, updatedAt: new Date(Date.now() - 3 * 864e5).toISOString() };
    // a company ranking: customised for 'focus', the untouched standard order for 'focusdefault', none at all for 'member'
    if (scn === 'profilecard') store['progress/uDash'].hasSeenWelcome = true;
    if (scn === 'tourstaken' || scn === 'tourlink') store['progress/uDash'].hasSeenWelcome = true;
    if (scn === 'tourstaken') store['progress/uDash'].toursTaken = ['learning'];
    if (scn === 'focus') store['orgFocus/orgA'] = { focusAreas: ['strategy', 'aiIndividual', 'discovery'], updatedAt: Timestamp.now() };
    if (scn === 'focusdefault') store['orgFocus/orgA'] = { focusAreas: ['discovery', 'strategy', 'prioritization', 'execution', 'stakeholder', 'aiIndividual', 'aiOrg'], updatedAt: Timestamp.now() };
    if (scn === 'admin') store['memberships/uDash'] = { orgId: 'orgA', orgName: 'Acme Health', role: 'admin', status: 'active', inviteToken: 't', joinedAt: Timestamp.now(), endedAt: null, email: 'dash@acme.com', displayName: 'Dash User' };
    if (scn === 'removed') store['memberships/uDash'] = { orgId: 'orgA', orgName: 'Acme Health', role: 'member', status: 'removed', inviteToken: 't', joinedAt: Timestamp.now(), endedAt: Timestamp.now(), email: 'dash@acme.com', displayName: 'Dash User' };
    if (scn === 'removedold') store['memberships/uDash'] = { orgId: 'orgA', orgName: 'Acme Health', role: 'member', status: 'removed', inviteToken: 't', joinedAt: Timestamp.fromMillis(Date.now() - 400 * 864e5), endedAt: Timestamp.fromMillis(Date.now() - 90 * 864e5), email: 'dash@acme.com', displayName: 'Dash User' };
    if (scn === 'owner' || scn === 'demo') store['platformAdmins/uDash'] = { note: 'owner' };
    if (scn === 'assignedrole') store['orgRoles/orgA/people/uDash'] = { roleId: 'gpm', assignedAt: Timestamp ? Timestamp.now() : null, assignedBy: 'uAdmin' };
    // a result on the current Skill Check question set, with every answer and one follow-up reply
    if (scn === 'skilladvice' && window.SkillCheck) {
      const SC = window.SkillCheck, want = { s1: 3, s2: 3, p2: 0 };
      const answers = SC.QUESTIONS.map((q, i) => { const o = q.options.find(x => x.points === (q.id in want ? want[q.id] : 2) && !x.notSure); return { n: i + 1, cat: q.cat, question: q.text, answer: o.text, points: o.points }; });
      store['progress/uDash'].assessmentResult = { tier: 'Lots of Experience', overallPct: 64, overallTotal: 27, overallMax: 42, assessmentId: 'dash-v2', submittedAt: '2026-12-07T10:00:00.000Z',
        questionSetVersion: SC.QUESTION_SET_VERSION, answers: answers,
        categoryPct: { discovery: 67, strategy: 100, prioritization: 33, execution: 67, stakeholder: 67, aiIndividual: 67, aiOrg: 67 },
        profile: { role: 'Product manager', companySize: 'Under 50', toolFit: 'They fit well' },
        followUps: { p2: { ask: 'Q', choice: 'Leadership overrides it' }, e2: null, o1: null } };
    }
    // an earlier assessment, so My growth can compare (discovery grew most, stakeholder dropped a little)
    if (scn === 'growth') store['progress/uDash'].assessmentHistory = [
      { assessmentId: 'dash-0', submittedAt: '2026-06-01T10:00:00.000Z', tier: 'Limited Experience', overallPct: 38,
        categoryPct: { discovery: 15, strategy: 40, prioritization: 45, execution: 50, stakeholder: 68, aiIndividual: 30, aiOrg: 20 } }];
    // team assignments: one due tomorrow (2 of its 5 lessons done), one with no date, and a damaged entry that is ignored.
    // A removed member's company still has the list, but they must not see it.
    if (scn === 'assigned' || scn === 'removed'){
      const tomorrow = new Date(Date.now() + 864e5), pad = (n) => ('0' + n).slice(-2);
      store['orgAssignments/orgA'] = { updatedAt: Timestamp.now(), items: [
        { id: 'a1strategy', course: 'strategy-novice', due: '', note: '', assignedAt: '2026-11-01' },
        { id: 'a2discovery', course: 'discovery-novice', due: tomorrow.getFullYear() + '-' + pad(tomorrow.getMonth() + 1) + '-' + pad(tomorrow.getDate()), note: 'Before <b>planning</b>', assignedAt: '2026-11-01' },
        { id: 'a3junk', course: 'not-a-course' }] };
    }
    // assigned company guides: one to do, one already finished, one no longer published (not shown), next to a course
    if (scn === 'assignedguide'){
      const gd = (title) => JSON.stringify({ title: title, steps: [{ order: 1, title: 'Click New', action: 'click' }] });
      store['orgGuides/orgA/guides/gExp'] = { status: 'published', title: 'Submit an expense', doc: gd('Submit an expense'), version: 1 };
      store['orgGuides/orgA/guides/gLeave'] = { status: 'published', title: 'Book leave', doc: gd('Book leave'), version: 1 };
      store['orgGuides/orgA/guides/gOld'] = { status: 'shared', title: 'Old process', doc: gd('Old process'), version: 1 };
      store['orgGuideProgress/orgA/people/uDash'] = { name: 'Dash User', guides: { gLeave: { doneAt: '2026-12-01T10:00:00.000Z' } } };
      store['orgAssignments/orgA'] = { updatedAt: Timestamp.now(), items: [
        { id: 'a1strategy', course: 'strategy-novice', due: '', note: '', assignedAt: '2026-11-01' },
        { id: 'g1', kind: 'guide', guide: 'gExp', title: 'Submit an expense', due: '', note: 'Before <i>payday</i>', assignedAt: '2026-12-01' },
        { id: 'g2', kind: 'guide', guide: 'gLeave', title: 'Book leave', due: '', note: '', assignedAt: '2026-12-01' },
        { id: 'g3', kind: 'guide', guide: 'gOld', title: 'Old process', due: '', note: '', assignedAt: '2026-12-01' }] };
    }
    // My saved tools on the top of the page (and someone else's, never shown)
    if (scn === 'member'){
      store['savedTools/t1'] = { uid: 'uDash', tool: 'impact', title: 'Q3 roadmap', summary: '1. SSO', data: 'X', createdAt: Timestamp.fromMillis(Date.now() - 5 * 864e5), updatedAt: Timestamp.fromMillis(Date.now() - 2 * 864e5) };
      store['savedTools/t2'] = { uid: 'uDash', tool: 'bbp', title: '', summary: 'Leading: Partner', data: 'Y', createdAt: Timestamp.fromMillis(Date.now() - 864e5), updatedAt: Timestamp.fromMillis(Date.now() - 864e5) };
      store['savedTools/t9'] = { uid: 'uOther', tool: 'ai', title: 'Not mine', summary: '', data: 'Z', createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
    }
    // Arrange: a layout saved on the account (layout-ui.js)
    if (scn === 'layoutsaved') store['progress/uDash'].layout = { home_side: ['homeNotes', 'homeTools'], tabs: ['library', 'coach', 'plan', 'readiness', 'gaps', 'courses'], home_main: ['bogus', 'homeSteps'] };
    if (scn === 'layout') { try { localStorage.removeItem('pa_layout_v1'); } catch (e) { /* ignore */ } }
  };
})();
