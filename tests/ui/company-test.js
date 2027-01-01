// Drives the real company.html (the company admin dashboard) against the fake Firebase.
import { Timestamp } from './fake-firebase.js';
const out = [];
const scn = window.__scn;
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const vis = (id) => $(id).style.display !== 'none';
const txt = (id) => $(id).textContent.replace(/\s+/g, ' ').trim();
const textOf = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const shown = () => ['stateLoading', 'stateSignedOut', 'stateNoAccess', 'page'].filter(s => vis(s)).join(',');
async function until(cond, ms = 3000){
  const start = Date.now();
  while (Date.now() - start < ms){ if (cond()) return true; await sleep(30); }
  return false;
}
function setVal(id, v){ const e = $(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
const rowsIn = (wrapId) => Array.prototype.slice.call($(wrapId).querySelectorAll('tbody tr:not(.detail-row)'));
const btn = (row, label) => Array.prototype.find.call(row.querySelectorAll('button'), b => b.textContent.trim() === label);
const rowFor = (wrapId, needle) => rowsIn(wrapId).find(r => r.textContent.indexOf(needle) !== -1);
const tileNum = (label) => {
  const tl = Array.prototype.find.call($('tiles').querySelectorAll('.tile'), x => x.textContent.indexOf(label) !== -1);
  return tl ? tl.querySelector('.num').textContent : null;
};

async function shapeTests(){
  await until(() => $('shapeTeam') && $('shapeTeam').querySelector('table'));
  const st = $('shapeTeam');
  t('skills shape against roles: competencies down the side, one column per person with a shared shape', st.querySelectorAll('tbody tr:not(.sh-hm-area)').length === 28 && st.querySelectorAll('thead th').length === 2 && /Ben B/.test(textOf(st.querySelector('thead'))) && /Senior Product Manager/.test(textOf(st.querySelector('thead'))));
  t('cells are coloured against the person\'s role, with a legend', st.querySelectorAll('td.sh-c.st-met').length > 0 && st.querySelectorAll('td.sh-c.st-below').length > 0 && /At or above/.test(textOf(st.querySelector('.hm-legend'))));
  const ben = rowFor('teamWrap', 'Ben B'), sel = ben.querySelector('select.role-pick');
  t('the team list has a Role column with each person\'s role', sel && sel.value === 'spm' && rowFor('teamWrap', 'Dee D').querySelector('select.role-pick').value === 'pm');
  btn(ben, 'Details').click(); await sleep(60);
  const det = $('teamWrap').querySelector('.detail-row');
  t('Details: the shape against the role, how many are met, and the biggest gaps with Assign a course', /Skills shape/.test(textOf(det)) && det.querySelector('svg.sh-svg') && /of 28 competencies at or above Senior Product Manager/.test(textOf(det)) && /Biggest gaps/.test(textOf(det)) && Array.prototype.some.call(det.querySelectorAll('button'), b => /Assign a course|Course assigned/.test(b.textContent)), textOf(det).slice(0, 200));
  btn(rowFor('teamWrap', 'Ben B'), 'Hide details').click(); await sleep(40);
  btn(rowFor('teamWrap', 'Dee D'), 'Details').click(); await sleep(60);
  t('a role with no shape yet says it shows after they next open My Learning', /after they next open My Learning/.test(textOf($('teamWrap').querySelector('.detail-row'))));
  window.confirm = () => true;
  const eli = rowFor('teamWrap', 'Eli E').querySelector('select.role-pick');
  eli.value = 'head'; eli.dispatchEvent(new Event('change')); await sleep(120);
  const w = window.__store['orgRoles/orgA/people/uEli'];
  t('assigning a role saves it (who, when) and logs it', w && w.roleId === 'head' && w.assignedBy === 'uAdmin' && /is now measured against Head of Product/.test(txt('notice')), JSON.stringify(w));
  const eli2 = rowFor('teamWrap', 'Eli E').querySelector('select.role-pick');
  eli2.value = ''; eli2.dispatchEvent(new Event('change')); await sleep(120);
  t('No role removes it, and says the shape is no longer shared', !window.__store['orgRoles/orgA/people/uEli'] && /no longer shared/.test(txt('notice')));
}

/* The email service is an Apps Script web app reached by a <script> tag. Here
   the tag is intercepted and answered by a fake. */
let backendMode = 'ok';
let aiMode = 'ok';
const backendCalls = [];
window.__scriptHook = (v) => {
  {
    const p = Object.fromEntries(new URL(v).searchParams);
    backendCalls.push(p);
    setTimeout(() => {
      const cb = window[p.callback];
      if (!cb) return;
      if (!p.action) cb(window.__platform === undefined ? { totalCompletions: 40, tierCounts: {}, categoryAverages: { discovery: 70, strategy: 46, prioritization: 44, execution: 43, stakeholder: 25, aiIndividual: 38, aiOrg: 36 } } : window.__platform);
      else if (p.action === 'orgReportAi') {
        if (aiMode === 'ok') cb({ ok: true, text: 'What it shows: your team is partly started.\nWhat to watch:\n- Quiet people\nNext steps:\n- Ask them to open their dashboard' });
        else if (aiMode === 'old') cb({ totalCompletions: 1 });
        else if (aiMode === 'down') cb(null);
        else cb({ ok: false, error: aiMode });
      }
      else if (p.action === 'slackStart') cb({ ok: true, url: 'https://slack.com/oauth/v2/authorize?client_id=1&state=s' });
      else if (p.action === 'slackChannels') cb({ ok: true, channels: [{ id: 'C0GENERAL', name: 'general' }, { id: 'C0LEARN01', name: 'learning' }] });
      else if (p.action === 'slackTest') cb({ ok: true });
      else if (p.action === 'slackDisconnect') cb({ ok: true });
      else if (backendMode === 'ok') cb({ ok: true, to: 'x', remainingToday: 70 });
      else if (backendMode === 'notyours') cb({ ok: false, error: 'not_your_invite' });
      else cb(null);
    }, 15);
  }
};
(window.__pendingScripts || []).splice(0).forEach(v => window.__scriptHook(v));

/* Downloads: capture the file instead of saving it. */
const downloads = [];
const realCreate = URL.createObjectURL.bind(URL);
URL.createObjectURL = (blob) => { const url = realCreate(blob); downloads.push({ url, blob }); return url; };
HTMLAnchorElement.prototype.click = function(){ if (this.hasAttribute('download')) downloads[downloads.length - 1].name = this.getAttribute('download'); };

let confirmAnswer = true;
const confirmMessages = [];
window.confirm = (m) => { confirmMessages.push(m); return confirmAnswer; };

function done(){
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + scn + '] ' + e));
  const all = out.join(' || ');
  document.title = all;
  // the page renames the tab after loading a company, so the runner reads this instead
  document.body.setAttribute('data-results', all);
}

async function readBlob(d){ return await d.blob.text(); }

(async function run(){
  try {
    await until(() => !vis('stateLoading'));
    await sleep(200);

    if (scn === 'signedout'){
      t('a signed out visitor is asked to sign in', shown() === 'stateSignedOut', shown());
    } else if (scn === 'plain'){
      t('someone with no company sees the "admins only" page', shown() === 'stateNoAccess' && /for company admins/.test(txt('noAccessTitle')), shown() + ' ' + txt('noAccessTitle'));
      t('no data was shown', !vis('page'));
    } else if (scn === 'member'){
      t('a plain member is told they are not an admin, naming their company', shown() === 'stateNoAccess' && /member of Acme Health, but not one of its admins/.test(txt('noAccessMessage')), txt('noAccessMessage'));
    } else if (scn === 'removedadmin'){
      t('an admin whose membership ended gets no access', shown() === 'stateNoAccess' && !/member of Acme/.test(txt('noAccessMessage')), shown() + ' ' + txt('noAccessMessage'));
    } else if (scn === 'ownernoorg'){
      t('the owner without a company chosen is sent to the owner console', shown() === 'stateNoAccess' && $('noAccessLink').getAttribute('href') === '/owner' && /Choose a company/.test(txt('noAccessTitle')), shown());
    } else if (scn === 'denied'){
      t('if the company cannot be read, a plain explanation is shown instead of an empty page', shown() === 'stateNoAccess' && /couldn't load this company/.test(txt('noAccessTitle')), shown() + ' ' + txt('noAccessTitle'));
    } else if (scn === 'empty'){
      t('the page opens for an admin', shown() === 'page', shown());
      t('only the admin is in the company', rowsIn('teamWrap').length === 1);
      t('a new company shows the three setup steps, and Add people opens the add form', !$('setupCard').hidden && $('setupCard').querySelectorAll('.setup-steps li').length === 3 && ($('setupInviteBtn').click(), true) && vis('usersForm') && ($('usersCancelBtn').click(), true), txt('setupCard').slice(0, 80));
      t('they have not shared anything yet and the page says so', /Nothing shared yet/.test(textOf(rowsIn('teamWrap')[0])), textOf(rowsIn('teamWrap')[0]));
      t('roll up counts one person who has not taken the assessment', tileNum('People') === '1' && /1 has not/.test($('tiles').textContent), $('tiles').textContent);
      t('charts say there are no assessments yet instead of drawing empty bars', /No assessments yet/.test($('rollupCharts').textContent) && !$('rollupCharts').querySelector('.stackbar'));
      t('no former members card', !vis('formerCard'));
      t('with nobody assessed, the focus card shows no percentage yet and says why', /Progress on our focus: none yet/.test(txt('focusSummary')) && /once people have taken the assessment/.test(txt('focusSummary')), txt('focusSummary'));
      t('the report speaks plainly about a company where no one has taken the assessment', /^1 person has joined and no one has taken the assessment yet\.$/.test(txt('reportHeadline')) && /haven't taken the assessment yet|hasn't taken the assessment yet/.test($('reportAll').textContent), txt('reportHeadline'));
      t('and the first snapshot records one person', (() => { const k = Object.keys(window.__store).filter(x => /^orgs\/orgA\/snapshots\//.test(x)); return k.length === 1 && window.__store[k[0]].people === 1 && window.__store[k[0]].avgOverall === null; })());
      t('both download buttons: team report enabled, answers disabled (no answers)', $('csvTeamBtn').disabled === false && $('csvAnswersBtn').disabled === true);
      t('invitations list is empty with a friendly message', /No invitations waiting/.test($('inviteWrap').textContent));
      t('a company with no history says so in Recent activity', /Nothing yet/.test($('activityWrap').textContent), $('activityWrap').textContent);
    } else if (scn === 'archived'){
      t('an archived company cannot be given new assignments', !vis('assignAddBtn'));
      t('the page opens, read only, with a banner', shown() === 'page' && vis('archivedBanner'));
      t('adding people is switched off', $('addUsersBtn').disabled && $('addAdminBtn').disabled);
      const r = rowFor('inviteWrap', 'newone@acme.com');
      t('pending invitations can be seen but not acted on', !!r && r.querySelectorAll('button').length === 0, r && textOf(r));
      t('people and results are still readable', rowsIn('teamWrap').length === 6);
      t('priorities can be seen but not edited', $('focusEditBtn').style.display === 'none' && /Progress on our focus/.test(txt('focusSummary')));
      t('the report is readable, but no snapshot is saved for a read only company', /5 of 6 people/.test(txt('reportHeadline')) && Object.keys(window.__store).filter(k => /snapshots\//.test(k)).length === 0);
    } else if (scn === 'owner'){
      t('the owner can open a company by its id', shown() === 'page' && txt('orgName') === 'Acme Health', shown());
      t('the owner sees the report and this week\'s snapshot is saved on the company\'s behalf', /5 of 6 people/.test(txt('reportHeadline')) && Object.keys(window.__store).filter(k => /^orgs\/orgA\/snapshots\//.test(k)).length === 1);
      t('with a banner saying they are viewing as the owner and a way back', vis('ownerBanner') && $('ownerBackLink').style.display !== 'none');
      $('addUsersBtn').click();
      setVal('usersText', 'owneradded@x.com');
      $('usersCreateBtn').click();
      const find = () => Object.keys(window.__store).map(k => window.__store[k]).find(v => v && v.email === 'owneradded@x.com');
      await until(() => !!find());
      const mine = find();
      t('invites made by the owner here are made as the owner, for this company', !!mine && mine.createdBy === 'owner1' && mine.orgId === 'orgA' && mine.status === 'open', JSON.stringify(mine));
      const annRow = rowFor('teamWrap', 'Ann Admin');
      const annRemove = Array.prototype.find.call(annRow.querySelectorAll('button'), b => b.textContent.trim() === 'Remove');
      t('the owner is offered Remove on every person, including a company admin', !!annRemove && rowsIn('teamWrap').every(r => Array.prototype.some.call(r.querySelectorAll('button'), b => b.textContent.trim() === 'Remove')));
      annRemove.click(); await sleep(150);
      t('the owner can end a company admin\'s membership', window.__store['memberships/uAdmin'].status === 'removed' && !rowFor('teamWrap', 'Ann Admin') && /Ann Admin/.test($('formerWrap').textContent), window.__store['memberships/uAdmin'].status);
    } else if (scn === 'admin') {
      t('a company with people already in it has no setup steps', $('setupCard').hidden);
      t('Builder Path: the level lock starts off and can be saved by the admin', !$('builderLock').checked && !$('builderSave').disabled && /own pace/.test($('builderMsg').textContent));
      $('builderLock').checked = true; $('builderSave').click(); await sleep(200);
      t('Builder Path: turning the lock on saves only lockLevels and the time', window.__store['orgBuilder/orgA'] && window.__store['orgBuilder/orgA'].lockLevels === true && Object.keys(window.__store['orgBuilder/orgA']).sort().join() === 'lockLevels,updatedAt' && /in order/.test($('builderMsg').textContent));
      t('Slack: not connected, with Add to Slack for the admin', /Not connected/.test(txt('slackBody')) && !!$('slackConnectBtn'));
      /* ---------------- a normal company admin ---------------- */
      t('the page opens for the admin', shown() === 'page', shown());
      { const jn = $('jumpNav'), links = jn ? Array.prototype.map.call(jn.querySelectorAll('a'), x => x.textContent) : [];
        t('a Jump to bar lists the sections showing, in page order, People near the top', jn && !jn.hidden && links[0] === 'Report' && links.slice(0, 4).join() === 'Report,Team,People,Add people' && links[links.length - 1] === 'Activity', links.join());
        const tb = document.querySelector('#teamWrap table.data');
        t('the People table is labelled for phones (each cell has its column name)', tb && tb.classList.contains('stackable') && tb.querySelector('tbody td:nth-child(2)').getAttribute('data-label') === 'Role', tb && tb.className); }
      t('Guides not switched on: the card offers Request Guides, and nothing else', vis('guidesCard') && vis('guidesOff') && !vis('guidesOn') && /request-info\?src=guides/.test($('guidesRequest').getAttribute('href')));
      { const wl = $('whiteLabelAddOn'), hp = $('hipaaAddOn');
        t('general guide use is included; White Label and HIPAA show upgrade prompts until switched on', /Included for every company: guides, previews and the standard PDF export/.test(textOf($('guideAddOns')))
          && wl && wl.getAttribute('data-on') === '0' && /paid upcharge/.test(textOf(wl)) && /who=whitelabel/.test(wl.querySelector('a').getAttribute('href')) && !/embed\.js/.test(wl.innerHTML.replace(/embed\.js script/g, ''))
          && hp && hp.getAttribute('data-on') === '0' && /who=hipaa/.test(hp.querySelector('a').getAttribute('href')), textOf($('guideAddOns'))); }
      t('no owner banner for a real admin', !vis('ownerBanner') && $('ownerBackLink').style.display === 'none');
      t('company name and plan', txt('orgName') === 'Acme Health' && /10 seats/.test(txt('orgPills')), txt('orgPills'));
      t('seat use counts every active person including admins, and waiting invitations', /6 of 10 seats in use, 2 invitations waiting/.test(txt('orgSummary')), txt('orgSummary'));
      t('the first card shows active, pending and available seats up front', txt('orgSeats') === '6Active2Pending2Available of 10' || /6 ?Active ?2 ?Pending ?2 ?Available of 10/.test(txt('orgSeats')), txt('orgSeats'));
      t('the rest of the company details are folded under More details', $('orgMore').tagName === 'DETAILS' && !$('orgMore').open && $('orgMore').contains($('orgSummary')) && $('orgMore').contains($('orgPills')));
      t('the focus ranking is shown in order, read only', /1\. AI Fluency: Organizational/.test(txt('orgSummary')) && /2\. Customer & Market Discovery/.test(txt('orgSummary')));
      t('internal owner notes and billing address are NOT shown to company admins', !/secret owner notes/.test(document.body.textContent) && !/1 Main St/.test(document.body.textContent));

      const hist = rowsIn('activityWrap');
      t('Recent activity starts with the saved history, newest first, in plain sentences', hist.length === 3 && /focus priorities: 1\. AI Fluency: Organizational/.test(textOf(hist[0])) && /ann@acme\.com/.test(textOf(hist[0])) && /invited ben@acme\.com \(member\)/.test(textOf(hist[1])) && /owner@x\.com.*created the company/.test(textOf(hist[2])), hist.map(textOf).join(' | '));
      t('roll up: 6 people', tileNum('People') === '6', tileNum('People'));
      t('roll up: 5 took the assessment, 1 has not', tileNum('Took the assessment') === '5' && /1 has not/.test($('tiles').textContent));
      t('roll up: 2 learning, 1 finished', tileNum('Learning now') === '2' && tileNum('Finished their plan') === '1');
      t('roll up: 1 quiet for 30+ days, highlighted as needing attention', tileNum('Quiet for 30+ days') === '1' && $('tiles').querySelector('.tile.attn'));
      const bar = $('rollupCharts').querySelector('.stackbar');
      t('level bar splits 5 assessed people 1 / 1 / 2 / 1 (limited / moderate / lots / advanced → 2,1,1,1)', !!bar && /Limited Experience: 2/.test(bar.getAttribute('aria-label')) && /Moderate Experience: 1/.test(bar.getAttribute('aria-label')) && /Lots of Experience: 1/.test(bar.getAttribute('aria-label')) && /Advanced Experience: 1/.test(bar.getAttribute('aria-label')), bar && bar.getAttribute('aria-label'));
      t('average overall score', /Average overall score: 48%/.test($('rollupCharts').textContent), $('rollupCharts').textContent.slice(0, 200));
      const bars = Array.prototype.slice.call($('rollupCharts').querySelectorAll('.barrow'));
      t('seven skill-area bars', bars.length === 7);
      t('highest and lowest areas are labelled', /Customer & Market Discovery.*Highest on average/.test(textOf(bars[0])) && /AI Fluency: Organizational.*Lowest on average/.test(textOf(bars[6])), textOf(bars[0]) + ' | ' + textOf(bars[6]));

      /* ---------------- the report at the top ---------------- */
      const summ = Array.prototype.slice.call($('reportSummary').querySelectorAll('.insight'));
      t('the report headline says how many took the assessment and how many are learning', /^5 of 6 people have taken the assessment and 3 are learning or finished\.$/.test(txt('reportHeadline')), txt('reportHeadline'));
      t('"What stands out" lists at most four items, problems first, each labelled', summ.length > 0 && summ.length <= 4 && summ[0].classList.contains('sev-watch') && /Watch/.test(textOf(summ[0])), summ.map(textOf).join(' | '));
      const allObs = Array.prototype.slice.call($('reportAll').querySelectorAll('.insight')).map(textOf);
      t('the full list says 2 invitations are waiting, with counts for people not assessed, not started and quiet', allObs.some(x => /2 invitations are still waiting/.test(x)) && allObs.some(x => /1 of 6 people hasn't taken the assessment yet/.test(x)) && allObs.some(x => /2 people have taken the assessment but not started a lesson/.test(x)) && allObs.some(x => /1 person has been quiet for 30\+ days/.test(x)), allObs.join(' | '));
      t('it notes the one person who finished', allObs.some(x => /1 person has finished their whole learning plan/.test(x)));
      t('the funnel shows five steps with the real counts', Array.prototype.slice.call($('reportFunnel').querySelectorAll('.funnel-count')).map(textOf).join() === '8,6,5,3,1', Array.prototype.slice.call($('reportFunnel').querySelectorAll('.funnel-count')).map(textOf).join());
      t('and marks the biggest drop', $('reportFunnel').querySelectorAll('.funnel-row.worst').length === 1 && /Finished their plan/.test(textOf($('reportFunnel').querySelector('.funnel-row.worst'))));
      await until(() => !/Loading the comparison/.test(txt('reportCompareSub')), 5000);   // the totals come from the (fake) script a moment after the page opens
      const allObs2 = Array.prototype.slice.call($('reportAll').querySelectorAll('.insight')).map(textOf);
      const cmpBars = Array.prototype.slice.call($('reportCompare').querySelectorAll('.bar-row'));
      t('the comparison shows seven areas with the team average and everyone\'s average', cmpBars.length === 7 && /Customer & Market Discovery/.test(textOf(cmpBars[0])) && /Everyone: 70% · −20/.test(textOf(cmpBars[0])) && /Everyone: 25% · \+15/.test(textOf(cmpBars[4])), cmpBars.map(textOf).join(' | '));
      t('it says how many people the comparison covers', /40 people/.test(txt('reportCompareSub')), txt('reportCompareSub'));
      t('a big gap is turned into a sentence, below as a watch item and above as good news', allObs2.some(x => /Your team averages 50% in Customer & Market Discovery, 20 points below the average of everyone/.test(x)) && allObs2.some(x => /Your team averages 40% in Stakeholder Communication & Influence, 15 points above/.test(x)));
      t('the company\'s chosen focus is reported with real lesson counts', allObs.some(x => /Progress on your focus areas \(AI Fluency: Organizational, Customer & Market Discovery, Product Strategy & Roadmapping\): \d+% of the assigned lessons are done \(\d+ of \d+\)/.test(x)), allObs.join(' | '));
      t('the "All observations" list has a count', /^All observations \(\d+\)$/.test(txt('reportAllSummary')));
      t('with one snapshot the trend chart says it starts after the next one', /appears after the second weekly snapshot/.test(txt('reportTrend')) && !$('reportTrend').querySelector('svg'), txt('reportTrend'));
      t('the honest notes are shown', /active in this company today/.test(txt('reportNotes')) && /at most once a week/.test(txt('reportNotes')));
      const snapKeys = Object.keys(window.__store).filter(k => /^orgs\/orgA\/snapshots\//.test(k));
      const snap = window.__store[snapKeys[0]];
      t('opening the page saved this week\'s snapshot, once, with numbers only', snapKeys.length === 1 && snap.people === 6 && snap.assessed === 5 && snap.learning === 2 && snap.finished === 1 && snap.inactive === 1 && snapKeys[0] === 'orgs/orgA/snapshots/' + snap.day && !!snap.at && !/@|Ann|Ben/.test(JSON.stringify(snap)), JSON.stringify(snap));
      const writesBefore = window.__writeLog.filter(w => /snapshots/.test(w.path)).length;
      $('refreshBtn').click(); await sleep(250);
      t('refreshing the page does not save another one the same week', window.__writeLog.filter(w => /snapshots/.test(w.path)).length === writesBefore && writesBefore === 1);

      /* Explain with AI */
      $('reportAiBtn').click(); await sleep(5);
      t('while the AI works, the button says so and cannot be pressed twice', $('reportAiBtn').disabled && /Thinking/.test($('reportAiBtn').textContent));
      await until(() => !$('reportAiBtn').disabled);
      t('the explanation appears with a note about what was sent', /What it shows: your team is partly started/.test(txt('reportAiOut')) && /No names, emails or company name were sent/.test(txt('reportAiOut')), txt('reportAiOut'));
      const aiCall = backendCalls.filter(c => c.action === 'orgReportAi').pop();
      const sent = JSON.parse(aiCall.facts);
      t('it asked for this company, signed in as the admin', aiCall.org === 'orgA' && aiCall.idToken === 'tok');
      t('only numbers and skill-area names were sent: no names, emails or company name', sent.people === 6 && sent.funnel.length === 5 && !/@|Acme|Ann|Ben|Cy |Dee|Eli|Fay/.test(CompanyCore.DOMAINS.reduce((s, d) => s.split(d[1]).join(''), aiCall.facts)), aiCall.facts.slice(0, 160));
      for (const [mode, re] of [['no_key', /not switched on yet/], ['daily_limit', /Try again tomorrow/], ['not_admin', /Only this company's admins/], ['bad_facts', /nothing was sent/], ['ai_error', /could not answer/], ['down', /couldn't reach the explanation service/], ['old', /needs its latest version/]]) {
        aiMode = mode; $('reportAiBtn').click(); await sleep(5); await until(() => !$('reportAiBtn').disabled); await sleep(20);
        t('AI "' + mode + '" is explained plainly, and the observations stay', re.test(txt('reportAiOut')) && $('reportSummary').querySelectorAll('.insight').length > 0, txt('reportAiOut'));
      }
      aiMode = 'ok';

      /* print */
      let printed = 0; window.print = () => { printed++; };
      $('reportPrintBtn').click();
      t('Print puts the page in report-only mode', printed === 1 && document.body.classList.contains('printing-report'));
      window.dispatchEvent(new Event('afterprint'));
      t('and returns to normal afterwards', !document.body.classList.contains('printing-report'));

      let rows = rowsIn('teamWrap');
      t('six active people in the table (the former member is not in it)', rows.length === 6 && !/Old Timer/.test($('teamWrap').textContent), String(rows.length));
      t('the admin is labelled', /Ann Admin\s*Admin/.test(textOf(rows[0])), textOf(rows[0]));
      t('level and overall score shown', /Lots of Experience/.test(textOf(rows[0])) && /70% overall/.test(textOf(rows[0])));
      const cy = rowFor('teamWrap', 'Cy C');
      t('someone who joined but has nothing shared is shown plainly', /Not assessed yet/.test(textOf(cy)) && /Nothing shared yet/.test(textOf(cy)), textOf(cy));
      const dee = rowFor('teamWrap', 'Dee D');
      t('finished plan: 35 of 35 lessons, 7 of 7 courses', /35 of 35 lessons/.test(textOf(dee)) && /7 of 7 courses/.test(textOf(dee)) && /Finished their plan/.test(textOf(dee)) && !/Quiet/.test(textOf(dee)), textOf(dee));
      const eli = rowFor('teamWrap', 'Eli E');
      t('assessed but not started and quiet for 45 days is flagged', /Assessed, not started/.test(textOf(eli)) && /Quiet 30\+ days/.test(textOf(eli)), textOf(eli));
      const ben = rowFor('teamWrap', 'Ben B');
      t('learning: 2 lessons done against the whole plan (28 courses, 142 lessons)', /Learning/.test(textOf(ben)) && /2 of 142 lessons/.test(textOf(ben)) && /0 of 28 courses/.test(textOf(ben)), textOf(ben));
      const fay = rowFor('teamWrap', 'Name and email removed');
      t('a person who deleted their account shows as removed identity, results kept', !!fay && /Assessed, not started/.test(textOf(fay)), fay && textOf(fay));

      /* search and filters */
      setVal('teamSearch', 'ben');
      t('search narrows by name', rowsIn('teamWrap').length === 1 && /Ben B/.test(textOf(rowsIn('teamWrap')[0])));
      setVal('teamSearch', 'zzz');
      t('search with no match says so', /No one matches that/.test($('teamWrap').textContent));
      setVal('teamSearch', '');
      setVal('teamFilter', 'inactive');
      t('"quiet for 30+ days" filter finds Eli only', rowsIn('teamWrap').length === 1 && /Eli E/.test(textOf(rowsIn('teamWrap')[0])));
      setVal('teamFilter', 'learning');
      t('"learning" filter finds the two learners', rowsIn('teamWrap').length === 2);
      setVal('teamFilter', 'finished');
      t('"finished" filter finds Dee', rowsIn('teamWrap').length === 1 && /Dee D/.test(textOf(rowsIn('teamWrap')[0])));
      setVal('teamFilter', 'not_assessed');
      t('"not assessed" filter finds Cy', rowsIn('teamWrap').length === 1 && /Cy C/.test(textOf(rowsIn('teamWrap')[0])));
      setVal('teamFilter', 'all');
      t('"everyone" restores the list', rowsIn('teamWrap').length === 6);

      /* details */
      btn(rowFor('teamWrap', 'Ann Admin'), 'Details').click(); await sleep(60);
      const detail = $('teamWrap').querySelector('tr.detail-row');
      t('Details opens a panel under that person', !!detail);
      const dt = textOf(detail);
      t('it shows the assessment with all seven areas', /Lots of Experience · 70% overall/.test(dt) && /AI Fluency: Organizational 20%/.test(dt), dt.slice(0, 300));
      t('it shows the individual answers', /How do you validate a problem\?/.test(dt) && /Quarterly/.test(dt) && /\(3 pts\)/.test(dt));
      t('answer text is shown as plain text, never as markup', !detail.querySelector('a[href*="evil"]') && /HYPERLINK/.test(dt));
      t('it shows course progress against real lesson counts', /Customer & Market Discovery · Advanced Experience: 5 of 5 lessons ✓ finished/.test(dt), dt);
      t('and the size of their plan', /Their plan: 5 of 85 lessons across 17 courses/.test(dt), dt.slice(-200));
      btn(rowFor('teamWrap', 'Ann Admin'), 'Hide details').click(); await sleep(40);
      t('Hide details closes it', !$('teamWrap').querySelector('tr.detail-row'));

      /* former members */
      t('former members get their own section', vis('formerCard') && /Old Timer/.test($('formerWrap').textContent) && /Left/.test($('formerWrap').textContent));
      btn(rowsIn('formerWrap')[0], 'Details').click(); await sleep(40);
      t('and their kept results can still be opened', /Old question\?/.test($('formerWrap').textContent) && /Old answer/.test($('formerWrap').textContent));

      /* downloads */
      $('csvTeamBtn').click(); await sleep(60);
      const teamCsv = await readBlob(downloads[downloads.length - 1]);
      t('team report downloads under a company-based name', /acme-health-team-report-\d{4}-\d{2}-\d{2}\.csv/.test(downloads[downloads.length - 1].name || ''), downloads[downloads.length - 1].name);
      t('it has one line per person including the former member', teamCsv.replace(/^﻿/, '').split('\r\n').length === 8, String(teamCsv.split('\r\n').length));
      t('and marks the former member and the admin', /Former member/.test(teamCsv) && /Ann Admin,ann@acme\.com,Admin/.test(teamCsv));
      $('csvAnswersBtn').click(); await sleep(60);
      const ansCsv = await readBlob(downloads[downloads.length - 1]);
      t('answers export has every answer, and a formula in an answer cannot run when opened', ansCsv.split('\r\n').length === 4 && /'=HYPERLINK/.test(ansCsv) && !/(^|,)=HYPERLINK/.test(ansCsv), ansCsv.slice(0, 300));

      /* invitations */
      const inviteRows = rowsIn('inviteWrap');
      t('three invitations waiting (used, revoked and other companies\' invites are not listed)', inviteRows.length === 3 && !/othercompany|x@z\.com/.test($('inviteWrap').textContent), String(inviteRows.length));
      const mineRow = rowFor('inviteWrap', 'newone@acme.com');
      const bossRow = rowFor('inviteWrap', 'bossone@acme.com');
      const staleRow = rowFor('inviteWrap', 'stale@acme.com');
      t('an invite I created can be emailed, copied or revoked', !!btn(mineRow, 'Send email') && !!btn(mineRow, 'Copy link') && !!btn(mineRow, 'Revoke'));
      t('an invite the platform owner created offers a new link instead of a doomed resend', !btn(bossRow, 'Send email') && !!btn(bossRow, 'New link & email'));
      t('an expired invite offers "Renew & email"', /Invite expired/.test(textOf(staleRow)) && !!btn(staleRow, 'Renew & email'));

      backendCalls.length = 0;
      btn(mineRow, 'Send email').click(); await until(() => backendCalls.length === 1);
      await sleep(80);
      t('sending asks the email service for exactly that invite, with the admin\'s sign in', backendCalls.length === 1 && backendCalls[0].action === 'sendInvite' && backendCalls[0].token === 'newone' && backendCalls[0].idToken === 'tok', JSON.stringify(backendCalls));
      t('the row then says Emailed and offers Resend', /Emailed ✓/.test(textOf(rowFor('inviteWrap', 'newone@acme.com'))) && !!btn(rowFor('inviteWrap', 'newone@acme.com'), 'Resend email') && /Email sent to newone@acme\.com/.test(txt('notice')), txt('notice'));

      /* add users: one active member, one already invited, two new, one junk line */
      $('addUsersBtn').click();
      setVal('usersText', 'ben@acme.com\nnewone@acme.com\nfresh1@acme.com, Fresh One, 555-1111\nfresh2@acme.com\nnot an email');
      t('the preview explains what will happen', /2 ready to invite/.test(txt('usersPreview')) && /2 skipped/.test(txt('usersPreview')) && /1 line not understood/.test(txt('usersPreview')), txt('usersPreview'));
      backendCalls.length = 0;
      confirmMessages.length = 0;
      $('usersCreateBtn').click();
      await until(() => Object.keys(window.__store).filter(k => /^invites\/[0-9a-f]{32}$/.test(k)).length === 2);
      await until(() => backendCalls.length === 2);
      await sleep(150);
      const created = Object.keys(window.__store).filter(k => /^invites\/[0-9a-f]{32}$/.test(k)).map(k => window.__store[k]);
      t('two new invites exist for this company, made by the admin, open, role member', created.length === 2 && created.every(v => v.orgId === 'orgA' && v.orgName === 'Acme Health' && v.createdBy === 'uAdmin' && v.status === 'open' && v.role === 'member'), JSON.stringify(created));
      const f1 = created.find(v => v.email === 'fresh1@acme.com');
      t('name and phone are kept', f1 && f1.name === 'Fresh One' && f1.phone === '555-1111');
      t('expiry is about 30 days out', f1 && Math.abs(f1.expiresAt.toMillis() - (Date.now() + 30 * 864e5)) < 60000);
      t('they were emailed straight away (box ticked by default)', backendCalls.length === 2 && backendCalls.every(c => c.action === 'sendInvite'), String(backendCalls.length));
      t('the new-links box lists them with a copy of each link', vis('linksCard') && /fresh1@acme\.com/.test($('linksTable').textContent) && /\/join\?token=[0-9a-f]{32}/.test($('linksTable').textContent));
      t('invitations list now shows five', rowsIn('inviteWrap').length === 5, String(rowsIn('inviteWrap').length));
      t('6 in use + 2 waiting + 2 new is exactly 10 seats, so no over-the-limit warning', confirmMessages.length === 0, confirmMessages.join(' | '));

      /* a refused seat warning creates nothing */
      confirmAnswer = false;
      $('addUsersBtn').click();
      setVal('usersText', 'toomany@acme.com');
      const before = Object.keys(window.__store).filter(k => k.indexOf('invites/') === 0).length;
      $('usersCreateBtn').click(); await sleep(150);
      t('one more would pass the 10 seats, so the admin is warned (with the numbers) first', confirmMessages.length === 1 && /10 seats, and 6 are in use with 4 invitations waiting/.test(confirmMessages[0]), confirmMessages.join(' | '));
      t('saying no to the over-the-limit warning creates nothing', Object.keys(window.__store).filter(k => k.indexOf('invites/') === 0).length === before);
      confirmAnswer = true;
      $('usersCancelBtn').click();

      /* add admin */
      $('addAdminBtn').click();
      setVal('adminEmail', 'not-an-email'); $('adminCreateBtn').click(); await sleep(60);
      t('an invalid admin email is refused with a message', /valid email/.test(txt('adminError')));
      setVal('adminEmail', 'ben@acme.com'); $('adminCreateBtn').click(); await sleep(80);
      t('inviting someone who is already in the company as an admin is refused', /Already a member of this company/.test(txt('adminError')), txt('adminError'));
      setVal('adminEmail', 'newadmin@acme.com'); setVal('adminName', 'New Admin'); $('adminCreateBtn').click(); await sleep(150);
      const adminInv = Object.keys(window.__store).map(k => window.__store[k]).find(v => v && v.email === 'newadmin@acme.com' && v.orgId === 'orgA' && v.status === 'open' && v.role === 'admin');
      t('a new admin invite is created and emailed', !!adminInv && adminInv.createdBy === 'uAdmin' && backendCalls.some(c => c.action === 'sendInvite'), JSON.stringify(adminInv));

      /* renew expired */
      backendCalls.length = 0;
      btn(rowFor('inviteWrap', 'stale@acme.com'), 'Renew & email').click();
      await until(() => backendCalls.length >= 1); await sleep(150);
      t('renewing retires the old link', window.__store['invites/stale'].status === 'revoked');
      const renewed = Object.keys(window.__store).map(k => window.__store[k]).filter(v => v && v.email === 'stale@acme.com' && v.status === 'open');
      t('and creates a fresh one for the same person, emailed', renewed.length === 1 && renewed[0].createdBy === 'uAdmin' && backendCalls.length >= 1);

      /* new link for an invite someone else created */
      btn(rowFor('inviteWrap', 'bossone@acme.com'), 'New link & email').click();
      await sleep(250);
      t('an owner-created invite is replaced by one the admin owns, and the old one is revoked', window.__store['invites/bossone'].status === 'revoked' && Object.keys(window.__store).map(k => window.__store[k]).some(v => v && v.email === 'bossone@acme.com' && v.status === 'open' && v.createdBy === 'uAdmin' && v.role === 'admin'));

      /* revoke */
      confirmAnswer = false;
      btn(rowFor('inviteWrap', 'fresh2@acme.com'), 'Revoke').click(); await sleep(60);
      const freshKey = Object.keys(window.__store).find(k => window.__store[k].email === 'fresh2@acme.com');
      t('cancelling the revoke prompt changes nothing', window.__store[freshKey].status === 'open');
      confirmAnswer = true;
      btn(rowFor('inviteWrap', 'fresh2@acme.com'), 'Revoke').click(); await sleep(150);
      t('revoking closes the invite and removes it from the list', window.__store[freshKey].status === 'revoked' && !rowFor('inviteWrap', 'fresh2@acme.com'));

      /* a bad email service never breaks the page */
      backendMode = 'down';
      const resend = Array.prototype.find.call(rowFor('inviteWrap', 'fresh1@acme.com').querySelectorAll('button'), b => /send email/i.test(b.textContent));
      resend.click();
      await sleep(250);
      t('if the email service does not answer, the admin is told to copy the link', /email service isn't set up yet, or didn't answer/.test(txt('errorLine')) || /email service/i.test(txt('errorLine')), txt('errorLine'));
      backendMode = 'ok';

      /* admins can only touch invitations */
      const paths = window.__writeLog.map(w => w.path);
      t('the admin wrote only invitation documents, activity-log entries, weekly snapshots and the Builder Path setting (never the company, memberships or anyone\'s results)', paths.length > 0 && paths.every(p => p === 'orgBuilder/orgA' || /^invites\//.test(p) || /^orgs\/orgA\/audit\//.test(p) || /^orgs\/orgA\/snapshots\//.test(p)), paths.filter(p => p !== 'orgBuilder/orgA' && !/^invites\//.test(p) && !/^orgs\/orgA\/audit\//.test(p) && !/^orgs\/orgA\/snapshots\//.test(p)).join());
      const auditNow = () => Object.keys(window.__store).filter(k => k.indexOf('orgs/orgA/audit/') === 0).map(k => window.__store[k]);
      t('creating, renewing and revoking invitations were each recorded in the activity log, by the admin, with their email',
        auditNow().filter(e => e.action === 'invite.created' && e.actorUid === 'uAdmin' && e.actorEmail === 'ann@acme.com').length >= 3 && auditNow().some(e => e.action === 'invite.renewed') && auditNow().some(e => e.action === 'invite.revoked' && e.targetEmail === 'fresh2@acme.com'),
        JSON.stringify(auditNow().map(e => e.action + ':' + e.targetEmail)));
      t('every entry carries the server\'s time', auditNow().every(e => e.at && typeof e.at.toMillis === 'function'));
      t('the Recent activity card lists the newest first, in plain sentences', /ann@acme\.com\s*(invited|sent|withdrew)/.test(textOf($('activityWrap').querySelector('tbody tr'))) || /(invited|sent a new invitation|withdrew)/.test(textOf($('activityWrap').querySelector('tbody tr'))), textOf($('activityWrap').querySelector('tbody tr')));
      t('the company record itself is unchanged', window.__store['orgs/orgA'].notes === 'secret owner notes' && window.__store['orgs/orgA'].seatLimit === 10);

      /* refresh picks up changes made elsewhere */
      window.__store['memberships/uCy'].status = 'removed';
      $('refreshBtn').click(); await sleep(200);
      t('Refresh re reads everything: Cy moves to former members', !rowFor('teamWrap', 'Cy C') && /Cy C/.test($('formerWrap').textContent) && /Updated/.test(txt('notice')), txt('notice'));

      /* ---------------- our focus ---------------- */
      const focusText = txt('focusSummary');
      t('"Progress on our focus" counts the top three ranked areas: 22 of 222 assigned lessons is 10%',
        /Progress on our focus: 10%/.test(focusText) && /22 of 222 assigned lessons done in the top 3 areas \(AI Fluency: Organizational, Customer & Market Discovery, Product Strategy & Roadmapping\)/.test(focusText), focusText);
      const fbars = Array.prototype.slice.call($('focusSummary').querySelectorAll('.barrow'));
      t('every ranked area has a row in the company\'s order, with its own percentage', fbars.length === 7 && /1\. AI Fluency: Organizational/.test(textOf(fbars[0])) && /6%/.test(textOf(fbars[0])) && /2\. Customer & Market Discovery/.test(textOf(fbars[1])) && /18%/.test(textOf(fbars[1])) && /3\. Product Strategy/.test(textOf(fbars[2])) && /7%/.test(textOf(fbars[2])), fbars.map(textOf).join(' | '));
      t('only the top three are marked as counting towards the focus', fbars.slice(0, 3).every(b => /Counts towards our focus/.test(textOf(b))) && fbars.slice(3).every(b => !/Counts towards/.test(textOf(b))));
      t('the hint explains that the priorities are in use', /shape what each person is recommended/.test(txt('focusHint')), txt('focusHint'));
      t('the editor starts closed', $('focusEditor').style.display === 'none' && $('focusEditBtn').style.display !== 'none');

      const rankedKeys = () => Array.prototype.map.call($('focusRanked').querySelectorAll('.focus-item'), li => li.dataset.key);
      const bucketKeys = () => Array.prototype.map.call($('focusBucket').querySelectorAll('.focus-item'), li => li.dataset.key);
      $('focusEditBtn').click(); await sleep(80);
      t('Edit priorities opens the board with the saved order', $('focusEditor').style.display === 'block' && rankedKeys().join() === 'aiOrg,discovery,strategy,prioritization,execution,stakeholder,aiIndividual', rankedKeys().join());
      $('focusRanked').querySelectorAll('.focus-item')[1].querySelector('.icon-btn[title="Move up"]').click(); await sleep(60);
      t('moving an area up reorders the board', rankedKeys()[0] === 'discovery' && rankedKeys()[1] === 'aiOrg', rankedKeys().join());
      $('focusCancelBtn').click(); await sleep(40);
      t('Cancel closes the editor and saves nothing', $('focusEditor').style.display === 'none' && window.__store['orgs/orgA'].focusAreas[0] === 'aiOrg' && window.__store['orgFocus/orgA'].focusAreas[0] === 'aiOrg');

      $('focusEditBtn').click(); await sleep(60);
      t('reopening starts again from the saved order, not the abandoned edit', rankedKeys()[0] === 'aiOrg', rankedKeys().join());
      $('focusRanked').querySelectorAll('.focus-item')[1].querySelector('.icon-btn[title="Move up"]').click(); await sleep(60);
      const lastItem = Array.prototype.slice.call($('focusRanked').querySelectorAll('.focus-item')).pop();
      lastItem.querySelector('.icon-btn[title="Remove from priorities"]').click(); await sleep(60);
      t('removing an area moves it to "Not a priority"', bucketKeys().join() === 'aiIndividual' && rankedKeys().length === 6, bucketKeys().join());
      const orgBefore = JSON.parse(JSON.stringify(window.__store['orgs/orgA']));
      window.__writeLog.length = 0;
      $('focusSaveBtn').click(); await until(() => $('focusEditor').style.display === 'none'); await sleep(80);
      const savedOrg = window.__store['orgs/orgA'], savedCopy = window.__store['orgFocus/orgA'];
      t('saving updates the company record and the member-readable copy to the new order', savedOrg.focusAreas.join() === 'discovery,aiOrg,strategy,prioritization,execution,stakeholder' && savedCopy.focusAreas.join() === savedOrg.focusAreas.join(), savedOrg.focusAreas.join());
      t('nothing else on the company record changed (name, plan, seats, notes, contacts, billing)', ['name', 'plan', 'seatLimit', 'notes', 'contactName', 'contactEmail', 'contactPhone', 'billingAddress', 'status'].every(k => savedOrg[k] === orgBefore[k]));
      t('only those two documents were changed (plus one activity-log entry)', window.__writeLog.filter(w => w.path.indexOf('/audit/') === -1).map(w => w.op + ':' + w.path).sort().join() === 'set:orgFocus/orgA,update:orgs/orgA' && window.__writeLog.filter(w => w.path.indexOf('/audit/') > -1).length === 1, window.__writeLog.map(w => w.op + ':' + w.path).join());
      t('the change is recorded: "changed the focus priorities", with the new order', /changed the focus priorities: 1\. Customer & Market Discovery, 2\. AI Fluency: Organizational/.test(textOf($('activityWrap').querySelector('tbody tr'))), textOf($('activityWrap').querySelector('tbody tr')));
      t('the page confirms, and the header and progress rows follow the new order', /Priorities saved/.test(txt('notice')) && /1\. Customer & Market Discovery/.test(txt('orgSummary')) && /1\. Customer & Market Discovery/.test(textOf($('focusSummary').querySelector('.barrow'))) && $('focusSummary').querySelectorAll('.barrow').length === 6, txt('notice'));

      $('focusEditBtn').click(); await sleep(60);
      $('focusResetBtn').click(); await sleep(60);
      t('"Reset to default order" restores the standard ranking of all seven', rankedKeys().join() === 'discovery,strategy,prioritization,execution,stakeholder,aiIndividual,aiOrg' && bucketKeys().length === 0, rankedKeys().join());
      $('focusSaveBtn').click(); await until(() => $('focusEditor').style.display === 'none'); await sleep(80);
      t('saving the standard order stores it, and the page says it changes nothing yet', window.__store['orgFocus/orgA'].focusAreas.join() === 'discovery,strategy,prioritization,execution,stakeholder,aiIndividual,aiOrg' && /standard order, so recommendations are not tilted/.test(txt('focusHint')), txt('focusHint'));

      $('focusEditBtn').click(); await sleep(60);
      $('focusRanked').querySelectorAll('.focus-item')[1].querySelector('.icon-btn[title="Move up"]').click(); await sleep(60);
      window.__failCommit = 'permission-denied';
      $('focusSaveBtn').click(); await sleep(150);
      t('a refusal by the security rules shows a plain message and keeps the editor open', /security rules refused/.test(txt('focusError')) && $('focusEditor').style.display === 'block', txt('focusError'));
      t('and nothing was saved', window.__store['orgFocus/orgA'].focusAreas[0] === 'discovery' && window.__store['orgs/orgA'].focusAreas[0] === 'discovery');
      window.__failCommit = null;
      $('focusCancelBtn').click();

      /* ---------------- removing people ---------------- */
      const removeBtn = (row) => Array.prototype.find.call(row.querySelectorAll('button'), b => b.textContent.trim() === 'Remove');
      const activeNow = rowsIn('teamWrap');
      t('every active person except the admin looking at the page has a Remove button', activeNow.length === 5 && activeNow.filter(r => removeBtn(r)).length === 4 && !removeBtn(rowFor('teamWrap', 'Ann Admin')), String(activeNow.length));
      t('someone who deleted their account is told removing them frees the seat', /Remove them to free the seat/.test(textOf(rowFor('teamWrap', 'Name and email removed'))));
      t('seats in use before: 5 of 10', /5 of 10 seats in use/.test(txt('orgSummary')), txt('orgSummary'));

      confirmAnswer = false; confirmMessages.length = 0;
      removeBtn(rowFor('teamWrap', 'Name and email removed')).click(); await sleep(80);
      t('the confirmation says what they keep, what the company keeps, and that the seat is freed', confirmMessages.length === 1 && /keep their own account, results and course access/.test(confirmMessages[0]) && /keeps what they shared up to today and gets nothing new/.test(confirmMessages[0]) && /seat is freed/.test(confirmMessages[0]) && /invite them again/.test(confirmMessages[0]), confirmMessages[0]);
      t('saying no changes nothing', window.__store['memberships/uFay'].status === 'active' && rowsIn('teamWrap').length === 5);

      confirmAnswer = true;
      const fayBefore = JSON.parse(JSON.stringify(window.__store['memberships/uFay'], (k, v) => (v && v.ms !== undefined ? v.ms : v)));
      window.__writeLog.length = 0;
      removeBtn(rowFor('teamWrap', 'Name and email removed')).click(); await sleep(150);
      const fayDoc = window.__store['memberships/uFay'];
      t('removing ends the membership with a server-set end date', fayDoc.status === 'removed' && fayDoc.endedAt && typeof fayDoc.endedAt.toMillis === 'function', JSON.stringify(fayDoc));
      t('and changes nothing else on it (company, role, invite, join date)', fayDoc.orgId === 'orgA' && fayDoc.role === 'member' && fayDoc.inviteToken === fayBefore.inviteToken && fayDoc.joinedAt.toMillis() === fayBefore.joinedAt);
      t('exactly one membership was changed (plus one activity-log entry)', window.__writeLog.filter(w => w.path.indexOf('/audit/') === -1).length === 1 && window.__writeLog[0].path === 'memberships/uFay' && window.__writeLog.filter(w => w.path.indexOf('/audit/') > -1).length === 1, JSON.stringify(window.__writeLog));
      t('the removal is recorded in the activity log', Object.keys(window.__store).map(k => window.__store[k]).some(e => e && e.action === 'member.removed' && e.actorUid === 'uAdmin') && /removed .* from the company/.test(textOf($('activityWrap').querySelector('tbody tr'))), textOf($('activityWrap').querySelector('tbody tr')));
      t('their shared record is left exactly as it was (the company keeps it)', window.__store['orgs/orgA/members/uFay'].identity === null && window.__store['orgs/orgA/members/uFay'].assessment.overallPct === 20);
      t('they leave the team table and appear under Former members', !rowFor('teamWrap', 'Name and email removed') && /Name and email removed/.test($('formerWrap').textContent) && /Left/.test($('formerWrap').textContent));
      t('the seat is freed and the roll up shrinks: 4 of 10 seats, 4 people', /4 of 10 seats in use/.test(txt('orgSummary')) && tileNum('People') === '4', txt('orgSummary'));
      t('the page confirms what happened', /was removed/.test(txt('notice')) && /Former members/.test(txt('notice')), txt('notice'));

      window.__failWrite = /^memberships\/uEli$/;
      removeBtn(rowFor('teamWrap', 'Eli E')).click(); await sleep(150);
      t('a refusal by the security rules is explained and the person stays', /security rules refused/.test(txt('errorLine')) && window.__store['memberships/uEli'].status === 'active' && !!rowFor('teamWrap', 'Eli E'), txt('errorLine'));
      t('the Remove button works again after a refusal', removeBtn(rowFor('teamWrap', 'Eli E')) && !removeBtn(rowFor('teamWrap', 'Eli E')).disabled);
      window.__failWrite = null;

      /* the activity log can never stop an admin doing their job */
      window.__failWrite = /\/audit\//;
      removeBtn(rowFor('teamWrap', 'Eli E')).click(); await sleep(200);
      t('if the activity log cannot be written, the removal still goes ahead and no error is shown', window.__store['memberships/uEli'].status === 'removed' && !rowFor('teamWrap', 'Eli E') && txt('errorLine') === '', txt('errorLine'));
      window.__failWrite = null;
    } else if (scn === 'history'){
      t('the page opens', shown() === 'page');
      const trendSvg = $('reportTrend').querySelector('svg');
      t('with earlier snapshots the trend chart is drawn: three lines, three points each (28 days ago, 10 days ago, today)', !!trendSvg && trendSvg.querySelectorAll('polyline').length === 3 && /Took the assessment/.test(txt('reportTrend')) && /Started learning/.test(txt('reportTrend')), txt('reportTrend'));
      const obs = Array.prototype.slice.call($('reportAll').querySelectorAll('.insight')).map(textOf);
      t('trend sentences use the real numbers over four weeks', obs.some(x => /Average plan complete moved from 2% to \d+% over 4 weeks/.test(x)) && obs.some(x => /People who have started learning: 0 then, 3 now/.test(x)), obs.join(' | '));
      t('this week\'s snapshot was added to the two that were there', Object.keys(window.__store).filter(k => /^orgs\/orgA\/snapshots\//.test(k)).length === 3);
    } else if (scn === 'snapshotsdenied'){
      t('if the weekly history cannot be read, the rest of the report still works and says so', shown() === 'page' && /couldn't read the weekly history/.test(txt('reportTrend')) && /5 of 6 people/.test(txt('reportHeadline')), txt('reportTrend'));
      t('and nothing is written (so the history is not overwritten blindly)', Object.keys(window.__store).filter(k => /snapshots\//.test(k)).length === 0);
    } else if (scn === 'snapfail'){
      t('if this week\'s snapshot cannot be saved, the page works as normal and shows no error', shown() === 'page' && txt('errorLine') === '' && /5 of 6 people/.test(txt('reportHeadline')));
    } else if (scn === 'noplatform'){
      t('if the totals for everyone cannot be loaded, the comparison says so and the rest remains', /isn't available right now/.test(txt('reportCompareSub')) && /5 of 6 people/.test(txt('reportHeadline')) && $('reportCompare').children.length === 0, txt('reportCompareSub'));
    } else if (scn === 'smallplatform'){
      t('when too few people have taken the assessment overall, no comparison is drawn', /Not enough people have taken the assessment yet/.test(txt('reportCompareSub')) && $('reportCompare').children.length === 0, txt('reportCompareSub'));
    } else if (scn === 'auditdenied'){
      t('if the activity log cannot be read, the rest of the page still works and says so', shown() === 'page' && rowsIn('teamWrap').length === 6 && /couldn't read the activity log/.test($('activityWrap').textContent), $('activityWrap').textContent);
    } else if (scn === 'nocopy'){
      t('the page opens', shown() === 'page');
      await sleep(150);
      const copy = window.__store['orgFocus/orgA'];
      t('a company made before the member-readable copy existed gets one when its admin opens the page', !!copy && copy.focusAreas.join() === window.__store['orgs/orgA'].focusAreas.join() && !!copy.updatedAt, JSON.stringify(copy));
    } else if (scn === 'guides'){
      const items = Array.prototype.slice.call($('guidesList').querySelectorAll('.assign-item'));
      t('the Company guides card lists the published guides only', vis('guidesCard') && items.length === 1 && /Submit an expense/.test(textOf(items[0])) && !/Draft guide/.test(textOf($('guidesList'))), textOf($('guidesList')));
      { const wl = $('whiteLabelAddOn'), hrefs = Array.prototype.map.call(wl.querySelectorAll('a'), a => a.getAttribute('href'));
        t('with White Label on, the editor, embed.js and branded PDF SOP templates unlock', wl.getAttribute('data-on') === '1' && hrefs.join() === 'https://guide.productadvisory.co/admin,https://guide.productadvisory.co/embed.js,https://guide.productadvisory.co/pdf-builder', hrefs.join());
        t('HIPAA mode stays locked with its own prompt', $('hipaaAddOn').getAttribute('data-on') === '0' && /who=hipaa/.test($('hipaaAddOn').querySelector('a').getAttribute('href'))); }
      t('it counts who has finished among the active people (a removed person does not count)', /2\/6/.test(textOf(items[0])), textOf(items[0]));
      const behind = items[0].querySelector('details');
      t('and lists who hasn\'t finished', behind && /Who hasn't finished \(4\)/.test(textOf(behind)) && /Ann Admin/.test(textOf(behind)) && !/Ben B|Cy C|Old Timer/.test(textOf(behind)), behind && textOf(behind));
      t('Guides on: the company\'s Guide Admins are listed, with Remove', vis('guidesOn') && /Cy C/.test(textOf($('guideAdminList'))) && !!$('guideAdminList').querySelector('[data-remove-ga="uCy"]'));
      const pick = $('guideAdminPick');
      t('anyone else active can be picked (not Cy, not a removed person)', Array.prototype.some.call(pick.options, o => o.value === 'uBen') && !Array.prototype.some.call(pick.options, o => o.value === 'uCy' || o.value === 'uOld'));
      pick.value = 'uBen'; $('guideAdminAdd').click(); await sleep(200);
      const ga = window.__store['guideAdmins/uBen'];
      t('Make Guide Admin saves the company, name and who gave it, and logs it', ga && ga.orgId === 'orgA' && ga.name === 'Ben B' && ga.grantedBy === 'uAdmin' && /Ben B is now a Guide Admin/.test(txt('notice')) && /Ben B/.test(textOf($('guideAdminList'))) &&
        Object.keys(window.__store).some(k => /\/audit\//.test(k) && window.__store[k].action === 'guideadmin.added'), JSON.stringify(ga));
      const realConfirm = window.confirm; window.confirm = () => true;
      $('guideAdminList').querySelector('[data-remove-ga="uCy"]').click(); await sleep(200);
      window.confirm = realConfirm;
      t('Remove stops it', !window.__store['guideAdmins/uCy'] && !/Cy C/.test(textOf($('guideAdminList'))));

      // Assigning a company guide to the team (guides-core.js), next to the assigned course
      const aItems = () => Array.prototype.slice.call($('assignList').querySelectorAll('.assign-item'));
      t('with Guides on, a guide can be assigned too', textOf($('assignAddBtn')) === '+ Assign a course or guide');
      $('assignAddBtn').click(); await sleep(50);
      const gopts = Array.prototype.map.call($('assignCourse').querySelectorAll('optgroup[label="Company guides"] option'), o => o.value);
      t('only published guides can be picked', gopts.join() === 'guide:g1', gopts.join());
      setVal('assignCourse', 'guide:g1');
      setVal('assignNote', 'Everyone before month end');
      $('assignSaveBtn').click(); await until(() => aItems().length === 2);
      const saved = window.__store['orgAssignments/orgA'].items;
      t('the guide is saved next to the course, which is kept', saved.length === 2 && saved[0].course === 'discovery-novice' && saved[1].kind === 'guide' && saved[1].guide === 'g1' && saved[1].title === 'Submit an expense' && saved[1].note === 'Everyone before month end', JSON.stringify(saved));
      const gi = $('assignList').querySelector('[data-guide-assignment="g1"]');
      t('the assigned guide shows who has finished it', !!gi && /Guide/.test(textOf(gi)) && /2\/6/.test(textOf(gi)) && /Who hasn't finished \(4\)/.test(textOf(gi)) && /2 steps/.test(textOf(gi)), gi && textOf(gi));
      t('and the activity log names it', Object.keys(window.__store).some(k => /^orgs\/orgA\/audit\//.test(k) && window.__store[k].action === 'assignment.added' && /Guide: Submit an expense/.test(window.__store[k].detail)));
      confirmAnswer = true;
      btn(gi, 'Remove').click(); await until(() => aItems().length === 1);
      const after = window.__store['orgAssignments/orgA'].items;
      t('removing the guide keeps the course', after.length === 1 && after[0].course === 'discovery-novice', JSON.stringify(after));
    } else if (scn === 'guidesdenied'){
      t('if the guides cannot be read, the card says so and the rest of the page works', shown() === 'page' && vis('guidesOn') && /Couldn't load the company guides/.test(textOf($('guidesList'))));
    } else if (scn === 'assign'){
      const items = () => Array.prototype.slice.call($('assignList').querySelectorAll('.assign-item'));
      t('the page opens with the team assignments card', shown() === 'page' && vis('assignCard'));
      t('only known courses are shown (a damaged entry is ignored)', items().length === 1 && /Customer & Market Discovery · Limited Experience/.test(textOf(items()[0])), textOf($('assignList')));
      t('the note to the team is shown', /Before Q1 planning/.test(textOf(items()[0])));
      const pill = items()[0].querySelector('.pill');
      t('past its due date with people left: it says how overdue, in the warning style', /3 days overdue/.test(textOf(pill)) && pill.classList.contains('due-overdue'), textOf(pill));
      t('it counts the six active people: nobody finished, one in progress, five not started', /0\/6/.test(textOf(items()[0])) && /1 person in progress · 5 people not started · 5 lessons/.test(textOf(items()[0])), textOf(items()[0]));
      t('who has not finished is listed, with how far they got', /Ben B: 2 of 5 lessons/.test(textOf(items()[0].querySelector('details'))) && /Cy C: not started/.test(textOf(items()[0].querySelector('details'))));
      t('the former member is not counted', !/Old Timer/.test(textOf($('assignList'))));

      $('assignAddBtn').click(); await sleep(50);
      t('Assign a course opens the form', vis('assignForm'));
      const opt = Array.prototype.find.call($('assignCourse').options, o => o.value === 'discovery-novice');
      t('a course that is already assigned cannot be chosen again', opt && opt.disabled && /already assigned/.test(opt.textContent));
      t('every course can be chosen, grouped by skill area', $('assignCourse').querySelectorAll('optgroup').length === 7 && $('assignCourse').querySelectorAll('option[value]:not([value=""])').length === 28);
      $('assignSaveBtn').click(); await sleep(50);
      t('saving without a course asks for one', /Choose a course/.test(txt('assignError')));
      const pad = (n) => String(n).padStart(2, '0');
      const local = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      setVal('assignCourse', 'strategy-novice');
      setVal('assignDue', local(new Date(Date.now() - 2 * 864e5)));
      $('assignSaveBtn').click(); await sleep(50);
      t('a due date in the past is refused', /in the past/.test(txt('assignError')), txt('assignError'));
      const due = local(new Date(Date.now() + 30 * 864e5));
      setVal('assignDue', due);
      setVal('assignNote', 'We will discuss it at the offsite');
      $('assignSaveBtn').click(); await until(() => items().length === 2);
      const saved = window.__store['orgAssignments/orgA'];
      t('the new assignment is saved for the team', saved.items.length === 2 && saved.items.some(x => x.course === 'strategy-novice' && x.due === due && x.note === 'We will discuss it at the offsite'), JSON.stringify(saved.items));
      t('the damaged entry is dropped when the list is saved again', !saved.items.some(x => x.course === 'nope-course'));
      t('the form closes and the list shows both, soonest due first', !vis('assignForm') && /Discovery/.test(textOf(items()[0])) && /Strategy/.test(textOf(items()[1])));
      t('the activity log records it', Object.keys(window.__store).some(k => /^orgs\/orgA\/audit\//.test(k) && window.__store[k].action === 'assignment.added' && /Strategy/.test(window.__store[k].detail)));
      t('and says so', /Assigned/.test(txt('notice')));

      confirmAnswer = false;
      btn(items()[1], 'Remove').click(); await sleep(100);
      t('removing asks first, and Cancel keeps it', items().length === 2 && /Nobody loses their progress/.test(confirmMessages[confirmMessages.length - 1] || ''));
      confirmAnswer = true;
      btn(items()[1], 'Remove').click(); await until(() => items().length === 1);
      t('Remove takes it off the list', window.__store['orgAssignments/orgA'].items.length === 1 && window.__store['orgAssignments/orgA'].items[0].course === 'discovery-novice');
      t('and the activity log records that too', Object.keys(window.__store).some(k => /^orgs\/orgA\/audit\//.test(k) && window.__store[k].action === 'assignment.removed'));
    } else if (scn === 'styles'){
      await until(() => $('stylesBody') && $('stylesBody').querySelector('input[name=stMode]'));
      const body = () => $('stylesBody');
      t('work styles sharing: four modes, the current one ticked, and how many have shared', body().querySelectorAll('input[name=stMode]').length === 4 && body().querySelector('input[value=optional]').checked && /1 person has a work style shared/.test(txt('stylesBody')), txt('stylesBody').slice(0, 200));
      t('the team view is a paid add on, said plainly', /paid add on/.test(txt('stylesBody')));
      $('stShowPeople').click(); await until(() => /Ben B/.test(txt('stPeople')));
      t('admins can see who has shared, and their style', /Ben B/.test(txt('stPeople')) && /Steadiness/.test(txt('stPeople')));
      t('and the team map with its balance', !!$('stPeople').querySelector('svg.ws-map .ws-other') && /The balance of 1 person/.test(txt('stPeople')));
      const pick = (m) => { const r = body().querySelector('input[value=' + m + ']'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); };
      pick('team'); await sleep(30);
      t('"within teams" shows the teams, with none yet', /No teams yet/.test(txt('stylesBody')) && !!$('stAddTeam'));
      $('stAddTeam').click(); await sleep(20);
      $('stSave').click(); await sleep(30);
      t('a team needs a name', /Give every team a name/.test(txt('stMsg')));
      const teamIds = () => Array.prototype.map.call(body().querySelectorAll('.st-team'), d => d.dataset.team);
      const name = (id, v) => { const i = body().querySelector('[data-tname="' + id + '"]'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
      const tick = (attr, id, v) => { const c = body().querySelector('[' + attr + '="' + id + '"][value="' + v + '"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); };
      const [prod] = teamIds(); name(prod, 'Product'); tick('data-tmem', prod, 'uBen'); tick('data-tmem', prod, 'uCy');
      $('stAddTeam').click(); await sleep(20);
      const eng = teamIds().find(x => x !== prod); name(eng, 'Engineering'); tick('data-tmem', eng, 'uDee');
      t('a team\'s new name shows straight away where other teams pick it', textOf(body().querySelector('[data-tseelabel="' + eng + '"]')) === 'Engineering');
      t('each team lists the company\'s people and the other teams', body().querySelectorAll('[data-tmem="' + eng + '"]').length >= 5 && body().querySelectorAll('[data-tsee="' + prod + '"]').length === 1);
      tick('data-tsee', prod, eng);
      $('stSave').click();
      await until(() => /Saved/.test(txt('stMsg')));
      const st = window.__store['orgStyleSettings/orgA'];
      t('saved: the mode and the teams, by the admin', st.mode === 'team' && st.teams[prod].name === 'Product' && st.teams[prod].members.sort().join() === 'uBen,uCy' && st.teams[prod].sees.join() === eng && st.teams[eng].members.join() === 'uDee' && st.updatedBy === 'uAdmin', JSON.stringify(st));
      const view = (u) => (window.__store['orgStyleViews/orgA/viewers/' + u] || {}).uids || null;
      t('who may see whom is written for each person: Product sees itself and Engineering', view('uBen').join() === 'uCy,uDee' && view('uCy').join() === 'uBen,uDee');
      t('Engineering sees only itself (Dee: just Eli, given on request); people in no team see no one', view('uDee').join() === 'uEli' && view('uEli').length === 0 && view('uAdmin').length === 0, view('uDee').join());
      t('a person who has left gets no list', view('uOld') === null);
      t('settings carry the names of people in teams, for members asking to see someone', JSON.stringify(st.names) === JSON.stringify({ uBen: 'Ben B', uCy: 'Cy C', uDee: 'Dee D' }), JSON.stringify(st.names));
      t('access given on request is kept in the view lists when teams are saved', view('uDee').join() === 'uEli');
      t('requests are listed for the admin, with the reason', /Cy C asks to see Ben B/.test(txt('stylesBody')) && /We run the Q3 launch together/.test(txt('stylesBody')) && /Dee D can see Eli E/.test(txt('stylesBody')));
      body().querySelector('[data-rq="reqCy0001"][data-do="approve"]').click();
      await until(() => window.__store['orgStyleGrants/orgA/items/reqCy0001']);
      const g = window.__store['orgStyleGrants/orgA/items/reqCy0001'];
      t('approving records who sees whom and why, by the admin', g.viewer === 'uCy' && g.subjects.join() === 'uBen' && g.reason === 'We run the Q3 launch together' && g.approvedBy === 'uAdmin' && g.at, JSON.stringify(g));
      await until(() => window.__store['orgStyleRequests/orgA/items/reqCy0001'].status === 'approved');
      t('the request is marked approved, and Cy\'s view list gains Ben', window.__store['orgStyleRequests/orgA/items/reqCy0001'].decidedBy === 'uAdmin' && view('uCy').indexOf('uBen') > -1 && view('uCy').indexOf('uDee') > -1);
      body().querySelector('[data-ungrant="grantDee1"]').click();
      await until(() => !window.__store['orgStyleGrants/orgA/items/grantDee1']);
      await sleep(50);
      t('removing access takes it off the view list', !window.__store['orgStyleGrants/orgA/items/grantDee1'] && view('uDee').indexOf('uEli') < 0);
    } else if (scn === 'slack'){
      await until(() => $('slackChannel'));
      t('Slack: connected, with the workspace named and the channel chosen', /Connected to Acme Slack/.test(txt('slackBody')) && $('slackChannel').value === 'C0LEARN01');
      t('each kind of message can be turned on or off', $('slackDms').checked && $('slackCelebrate').checked && $('slackStatusEv').checked && $('slackDigest').checked);
      $('slackLoadChannels').click(); await until(() => $('slackChannel') && $('slackChannel').options.length === 3);
      t('the admin can list every channel', /#general/.test(textOf($('slackChannel'))) && $('slackChannel').value === 'C0LEARN01' && backendCalls.some(c => c.action === 'slackChannels' && c.org === 'orgA' && c.idToken === 'tok'));
      $('slackChannel').value = 'C0GENERAL'; $('slackCelebrate').checked = false; $('slackDigest').checked = false;
      $('slackSave').click(); await until(() => /Saved/.test(txt('slackStatus')));
      const sl = window.__store['orgSlack/orgA'];
      t('saving writes only the channel and the choices', sl.channelId === 'C0GENERAL' && sl.channelName === 'general' && sl.dms === true && sl.events.celebrate === false && sl.events.digest === false && sl.events.status === true && sl.teamId === 'T1', JSON.stringify(sl));
      $('slackTest').click(); await until(() => /Sent/.test(txt('slackStatus')));
      t('Send a test asks the script', backendCalls.some(c => c.action === 'slackTest' && c.kind === 'org' && c.org === 'orgA'));
      window.confirm = () => true;
      $('slackDisconnect').click(); await until(() => /Disconnected/.test(txt('slackStatus')));
      t('Disconnect asks the script, then offers Add to Slack again', backendCalls.some(c => c.action === 'slackDisconnect' && c.org === 'orgA') && !!$('slackConnectBtn'));
    } else if (scn === 'shapes'){
      await shapeTests();
    } else if (scn === 'skills'){
      const grid = () => $('skillsGrid').querySelector('table.hm');
      const personRows = () => Array.prototype.slice.call(grid().querySelectorAll('tbody tr:not(.hm-avg)'));
      t('the Team skills card shows a grid of everyone who has taken the assessment', vis('skillsGridCard') && personRows().length === 5, personRows().map(textOf).join(' | '));
      t('one person who has not taken it is counted, not shown', /1 person hasn't taken the assessment yet/.test(txt('skillsGrid')) && !personRows().some(r => /Cy C/.test(textOf(r))), txt('skillsGrid'));
      const ann = personRows().find(r => /Ann Admin/.test(textOf(r)));
      const cells = ann ? Array.prototype.map.call(ann.querySelectorAll('td'), c => c.textContent) : [];
      t('each cell is the person\'s score in that area, then their overall', cells.join() === '90,70,60,55,40,30,20,70', cells.join());
      t('cells are shaded by score band', ann.querySelectorAll('td')[0].classList.contains('hm-b4') && ann.querySelectorAll('td')[6].classList.contains('hm-b0'));
      const avgRow = grid().querySelector('tr.hm-avg');
      t('a team average row closes the grid', /Team average/.test(textOf(avgRow)) && avgRow.querySelectorAll('td')[6].textContent === '36', textOf(avgRow));
      const heads = () => Array.prototype.slice.call(grid().querySelectorAll('thead button'));
      heads()[6].click(); await sleep(50);
      t('clicking an area sorts by it, lowest first', heads()[6].getAttribute('aria-pressed') === 'true' && /Ben B/.test(textOf(personRows()[0])) && /Dee D/.test(textOf(personRows()[4])), personRows().map(r => r.querySelector('th').textContent).join());
      heads()[6].click(); await sleep(50);
      t('clicking it again turns the sort off', heads().every(b => b.getAttribute('aria-pressed') === 'false'));
      const side = txt('skillsCallouts');
      t('the biggest team gap is called out with how many are below 40', /Biggest team gap/.test(side) && /AI Fluency: Organizational/.test(side) && /Team average 36\. 3 of 5 people are below 40/.test(side), side);
      t('the team strength names people who could help', /Team strength/.test(side) && /Ann Admin and Dee D could help others/.test(side), side);

      $('gridTeamOnly').click(); await sleep(50);
      const teamText = txt('skillsGrid') + ' ' + txt('skillsCallouts');
      t('Team only shows each area\'s average and counts', grid().querySelectorAll('tbody tr').length === 7 && /Below 40/.test(teamText) && /70 or more/.test(teamText));
      t('and no names anywhere', !/Ann Admin|Ben B|Dee D|Eli E/.test(teamText), teamText);
      $('gridByPerson').click(); await sleep(50);
      t('By person brings the names back', /Ann Admin/.test(txt('skillsGrid')));

      const gapBtn = btn($('skillsCallouts'), 'Assign a course for this gap');
      t('the gap has a button to assign a course for it', !!gapBtn);
      gapBtn.click(); await sleep(80);
      t('it opens the assignment form with the suggested course chosen', vis('assignForm') && /^aiOrg-/.test($('assignCourse').value), $('assignCourse').value);
      $('assignSaveBtn').click(); await until(() => /Already assigned/.test(txt('skillsCallouts')));
      t('once assigned, the gap says so instead', !!window.__store['orgAssignments/orgA'] && window.__store['orgAssignments/orgA'].items.some(x => /^aiOrg-/.test(x.course)));
    } else if (scn === 'assigndenied'){
      t('if assignments cannot be read, the rest of the page still works and says so', shown() === 'page' && rowsIn('teamWrap').length === 6 && /Couldn't load the team's assignments/.test(txt('assignList')) && !vis('assignAddBtn'), txt('assignList'));
    } else if (scn === 'sharesdenied'){
      t('if shared records cannot be read, the people list still shows', shown() === 'page' && rowsIn('teamWrap').length === 6);
      t('and each person simply shows nothing shared yet', /Nothing shared yet/.test(textOf(rowFor('teamWrap', 'Ben B'))));
    }
  } catch (e) {
    out.push('FAIL [' + scn + '] test script crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e));
  }
  done();
})();
