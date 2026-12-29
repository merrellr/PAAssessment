/* ==================================================================
   notify.gs: GENERATED, do not edit here.
   ------------------------------------------------------------------
   The check-in and company-report logic, shared with the website:
   company-core.js, company-report.js, notify-core.js, assessment-history.js, assignments-core.js, slack-core.js, community-core.js, habit-core.js.
   Rebuild with: node tools/build-notify-gs.mjs
   In the Apps Script editor this is a second file next to Code.gs
   (Files > + > Script, name it "notify"). Paste the whole file.
   ================================================================== */

/* ----- company-core.js ----- */
/* Pure logic shared by the owner console (owner.html) and the company admin
   dashboard (company.html). It has no Firebase and no page code in it, so it
   can be tested on its own (tests/company-core.test.mjs).

   Two parts:
   1. Invite and people helpers, moved here from owner.html so both pages use
      one copy.
   2. The team report: what "assessed", "learning" and "finished" mean, how a
      person's progress is counted, and the numbers shown to company admins. */
(function (root) {
  'use strict';

  const DOMAINS = [
    ['discovery', 'Customer & Market Discovery'],
    ['strategy', 'Product Strategy & Roadmapping'],
    ['prioritization', 'Prioritization & Tradeoffs'],
    ['execution', 'Execution & Delivery'],
    ['stakeholder', 'Stakeholder Communication & Influence'],
    ['aiIndividual', 'AI Fluency: Individual'],
    ['aiOrg', 'AI Fluency: Organizational']
  ];
  const labels = {};
  DOMAINS.forEach(d => { labels[d[0]] = d[1]; });
  const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

  function domainLabel(key) { return labels[key] || key; }

  /* ------------------------------------------------------------ invites */
  // One person per line: email, then optional name, then optional phone,
  // separated by commas, tabs or semicolons. A header line is ignored, and a
  // line written as "name, email" is understood too.
  function parseInviteLines(text) {
    const entries = [], errors = [], seen = {};
    String(text || '').split(/\r?\n/).forEach((raw, idx) => {
      const line = raw.trim();
      if (!line) return;
      const cells = line.split(/[,\t;]/).map(s => s.trim().replace(/^"|"$/g, '').trim());
      if (idx === 0 && /^e-?mail/i.test(cells[0]) && cells[0].indexOf('@') === -1) return;
      let emailAt = cells.findIndex(c => c.indexOf('@') !== -1);
      if (emailAt === -1) emailAt = 0;
      const email = (cells[emailAt] || '').toLowerCase();
      const others = cells.filter((c, i) => i !== emailAt);
      if (!EMAIL_RE.test(email) || email.length > 254) {
        errors.push({ line: idx + 1, text: line, reason: 'Not a valid email address' });
        return;
      }
      if (seen[email]) {
        errors.push({ line: idx + 1, text: line, reason: 'Listed more than once' });
        return;
      }
      seen[email] = true;
      entries.push({ email: email, name: (others[0] || '').slice(0, 100), phone: (others[1] || '').slice(0, 40) });
    });
    return { entries: entries, errors: errors };
  }

  // Splits parsed entries into ones to invite and ones to skip because the
  // person is already active in this company or already has an open invite.
  function classifyInvites(entries, activeEmails, openInviteEmails) {
    const active = {}, open = {};
    (activeEmails || []).forEach(e => { active[String(e).toLowerCase()] = true; });
    (openInviteEmails || []).forEach(e => { open[String(e).toLowerCase()] = true; });
    const toCreate = [], skipped = [];
    entries.forEach(en => {
      if (active[en.email]) skipped.push({ email: en.email, reason: 'Already a member of this company' });
      else if (open[en.email]) skipped.push({ email: en.email, reason: 'Already has an open invite' });
      else toCreate.push(en);
    });
    return { toCreate: toCreate, skipped: skipped };
  }

  function inviteStatus(inv, nowMs) {
    if (inv.status === 'used') return 'used';
    if (inv.status === 'revoked') return 'revoked';
    const exp = inv.expiresAtMs;
    if (typeof exp === 'number' && exp < nowMs) return 'expired';
    return 'open';
  }

  // Seats count every ACTIVE person (admins and members). Pending invites are
  // shown separately and only warn, they do not block.
  function seatInfo(org, activeCount, pendingInvites, newInvites) {
    const limit = org.plan === 'seat' ? (org.seatLimit || 0) : null;
    const wanted = activeCount + pendingInvites + (newInvites || 0);
    // available: seats not taken by an active person or held by a waiting invitation (null on a flat plan)
    return { limit: limit, active: activeCount, pending: pendingInvites, wouldExceed: limit !== null && wanted > limit,
      available: limit === null ? null : Math.max(0, limit - activeCount - pendingInvites) };
  }

  // The three counts at the top of a company card: active, pending and available seats.
  function seatCounts(org, activeCount, pendingInvites) {
    const s = seatInfo(org, activeCount, pendingInvites, 0);
    return [
      { key: 'active', n: s.active, label: 'Active' + (s.limit !== null && s.active > s.limit ? ' (over the limit)' : ''), warn: s.limit !== null && s.active > s.limit },
      { key: 'pending', n: s.pending, label: 'Pending' },
      s.limit === null
        ? { key: 'available', n: '∞', label: 'Available (flat plan)' }
        : { key: 'available', n: s.available, label: 'Available of ' + s.limit, warn: s.wouldExceed }
    ];
  }

  const ORDER = { active: 0, invited: 1, expired: 2, removed: 3 };

  // Combines memberships and invites into one list of people for one role.
  function buildPeopleRows(role, memberships, invites, nowMs) {
    const rows = [];
    memberships.forEach(m => {
      if (m.role !== role) return;
      rows.push({ kind: 'member', id: m.id, role: role, name: m.displayName || '', email: m.email || '', phone: m.phone || '',
        status: m.status === 'removed' ? 'removed' : 'active', dateMs: m.joinedAtMs || 0 });
    });
    invites.forEach(inv => {
      if (inv.role !== role) return;
      const st = inviteStatus(inv, nowMs);
      if (st === 'used' || st === 'revoked') return;
      rows.push({ kind: 'invite', id: inv.id, token: inv.id, role: role, name: inv.name || '', email: inv.email || '', phone: inv.phone || '',
        status: st === 'open' ? 'invited' : 'expired', dateMs: inv.createdAtMs || 0, expiresAtMs: inv.expiresAtMs || 0 });
    });
    rows.sort((a, b) => (ORDER[a.status] - ORDER[b.status]) || (a.name || a.email).toLowerCase().localeCompare((b.name || b.email).toLowerCase()));
    return rows;
  }

  function randomToken() {
    const bytes = new Uint8Array(16);
    (root.crypto || root.msCrypto).getRandomValues(bytes);
    return Array.prototype.map.call(bytes, b => ('0' + b.toString(16)).slice(-2)).join('');
  }

  /* --------------------------------------------------------- spreadsheets */
  // A cell that starts with = + - @ can be run as a formula when the file is
  // opened in a spreadsheet, and names and free-text answers come from other
  // people. Such cells get a leading apostrophe. Plain numbers and phone
  // numbers (digits, spaces, brackets, dots, dashes) are left alone.
  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function buildInviteCsv(rows) {
    const lines = [['Email', 'Name', 'Phone', 'Role', 'Invite link', 'Expires'].map(csvCell).join(',')];
    rows.forEach(r => lines.push([r.email, r.name, r.phone, r.role, r.link, r.expires].map(csvCell).join(',')));
    return lines.join('\r\n');
  }

  /* ------------------------------------------------------ course catalogue */
  // Course ids look like "aiOrg-moderate": a skill area, then a level.
  const TIER_SLUGS = ['novice', 'moderate', 'experienced', 'advanced'];
  const LEVEL_LABELS = { novice: 'Limited Experience', moderate: 'Moderate Experience', experienced: 'Lots of Experience', advanced: 'Advanced Experience' };

  // How many lessons each course really has (the files in content/). Kept in
  // step with those files by tests/company-core.test.mjs, which fails if a
  // course gains or loses a lesson without this table being updated.
  const LESSON_COUNTS = {
    'discovery-novice': 5, 'discovery-moderate': 5, 'discovery-experienced': 6, 'discovery-advanced': 5,
    'strategy-novice': 5, 'strategy-moderate': 5, 'strategy-experienced': 5, 'strategy-advanced': 5,
    'prioritization-novice': 5, 'prioritization-moderate': 5, 'prioritization-experienced': 5, 'prioritization-advanced': 5,
    'execution-novice': 5, 'execution-moderate': 6, 'execution-experienced': 5, 'execution-advanced': 5,
    'stakeholder-novice': 5, 'stakeholder-moderate': 4, 'stakeholder-experienced': 4, 'stakeholder-advanced': 5,
    'aiIndividual-novice': 5, 'aiIndividual-moderate': 5, 'aiIndividual-experienced': 6, 'aiIndividual-advanced': 5,
    'aiOrg-novice': 5, 'aiOrg-moderate': 5, 'aiOrg-experienced': 6, 'aiOrg-advanced': 5
  };

  // The companion article for the courses that have one (12 of 28). Kept in step
  // with the files in content/ by tests/company-core.test.mjs, which fails if a
  // course's sourceUrl changes without this table being updated.
  const COURSE_ARTICLES = {
    'aiIndividual-advanced': 'https://www.linkedin.com/pulse/day-life-product-manager-working-ai-agents-2026-edition-merrell-uwsic',
    'aiIndividual-experienced': 'https://www.linkedin.com/pulse/how-run-product-discovery-ai-agents-without-losing-voice-merrell-mvrdc',
    'aiIndividual-moderate': 'https://www.linkedin.com/pulse/from-roadmaps-rituals-how-agentic-ai-rewriting-job-merrell-mism-r8pnc',
    'aiIndividual-novice': 'https://www.linkedin.com/pulse/ai-project-its-practice-heres-how-build-one-robert-merrell-4skoc',
    'aiOrg-advanced': 'https://www.linkedin.com/pulse/beyond-automation-win-customers-life-robert-merrell-bxltc',
    'aiOrg-experienced': 'https://www.linkedin.com/pulse/agentic-ai-internal-product-building-pm-copilots-your-robert-merrell-jlepc',
    'aiOrg-moderate': 'https://www.linkedin.com/pulse/stop-enabling-individuals-start-organization-robert-merrell-uoboc/',
    'aiOrg-novice': 'https://www.linkedin.com/pulse/your-first-ai-product-team-designing-squad-agents-just-robert-merrell-vudmc',
    'discovery-experienced': 'https://www.linkedin.com/pulse/overcoming-common-pitfalls-early-stage-product-saas-robert-merrell-eshlc',
    'execution-moderate': 'https://www.linkedin.com/pulse/improving-accessibility-ai-tools-innovations-making-life-merrell-wndmc',
    'prioritization-experienced': 'https://www.linkedin.com/pulse/feature-fallacy-why-shipping-more-isnt-helping-your-do-merrell-mism-ozcbc',
    'strategy-advanced': 'https://www.linkedin.com/pulse/how-build-product-focused-ai-agents-actually-make-merrell-mism-rmu8c'
  };

  function prettyCourseId(id) {
    const s = String(id);
    const i = s.lastIndexOf('-');
    const area = i > -1 ? s.slice(0, i) : s;
    const level = i > -1 ? s.slice(i + 1) : '';
    const areaLabel = labels[area] || (area.charAt(0).toUpperCase() + area.slice(1));
    return level ? areaLabel + ' · ' + (LEVEL_LABELS[level] || level) : areaLabel;
  }

  // The same thresholds the learner's own dashboard uses.
  function tierSlugForPct(pct) {
    if (pct > 75) return 'advanced';
    if (pct > 50) return 'experienced';
    if (pct > 25) return 'moderate';
    return 'novice';
  }

  /* ----------------------------------------------------- a person's progress */
  const INACTIVE_DAYS = 30;

  // The courses assigned to someone: for each skill area, the level they
  // tested at and every level above it (as on their own dashboard).
  function assignedCourses(assessment) {
    const out = [];
    if (!assessment) return out;
    const cat = assessment.categoryPct || {};
    DOMAINS.forEach(d => {
      const from = TIER_SLUGS.indexOf(tierSlugForPct(Number(cat[d[0]]) || 0));
      TIER_SLUGS.forEach((slug, i) => {
        if (i < from) return;
        const id = d[0] + '-' + slug;
        out.push({ id: id, domain: d[0], tier: slug, lessons: LESSON_COUNTS[id] || 0 });
      });
    });
    return out;
  }

  // Lessons finished in one course, counting only lessons that exist.
  function lessonsDone(courses, id) {
    const total = LESSON_COUNTS[id] || 0;
    const c = courses && courses[id];
    const seen = {};
    ((c && c.completed) || []).forEach(n => { if (Number.isInteger(n) && n >= 1 && n <= total) seen[n] = true; });
    return Object.keys(seen).length;
  }

  /* Boils one shared record down to the facts the admin pages show.
     share:      the orgs/{orgId}/members/{uid} document, or null
     joinedAtMs: when they joined, used when they have never been active
     nowMs:      the current time */
  function memberProgress(share, joinedAtMs, nowMs) {
    const a = share && share.assessment ? share.assessment : null;
    const courses = (share && share.courses) || {};

    const plan = assignedCourses(a);
    let planTotal = 0, planDone = 0, planFinished = 0;
    const planCourses = plan.map(c => {
      const done = Math.min(lessonsDone(courses, c.id), c.lessons);
      planTotal += c.lessons;
      planDone += done;
      const finished = c.lessons > 0 && done >= c.lessons;
      if (finished) planFinished++;
      return { id: c.id, domain: c.domain, tier: c.tier, lessons: c.lessons, done: done, finished: finished };
    });

    let anyLessons = 0;
    Object.keys(courses).forEach(id => { anyLessons += lessonsDone(courses, id); });

    let status;
    if (a && planTotal > 0 && planDone >= planTotal) status = 'finished';
    else if (anyLessons > 0) status = 'learning';
    else if (a) status = 'assessed';
    else status = 'not_assessed';

    const lastActiveAt = share && share.lastActiveAt ? share.lastActiveAt : null;
    const lastMs = lastActiveAt ? Date.parse(lastActiveAt) : null;
    const since = Number.isFinite(lastMs) ? lastMs : (joinedAtMs || null);
    const quiet = since !== null && (nowMs - since) > INACTIVE_DAYS * 86400000;

    const overallPct = a && typeof a.overallPct === 'number' ? a.overallPct : null;
    return {
      hasShare: !!share,
      anonymous: !!share && share.identity === null,
      assessed: !!a,
      tierSlug: overallPct !== null ? tierSlugForPct(overallPct) : null,
      tierLabel: a ? (a.tier || (overallPct !== null ? LEVEL_LABELS[tierSlugForPct(overallPct)] : null)) : null,
      overallPct: overallPct === null ? null : Math.round(overallPct),
      categoryPct: a && a.categoryPct ? a.categoryPct : null,
      // which set of questions the latest result answered ("v1" before versioning)
      questionSet: a ? (a.questionSetVersion || 'v1') : null,
      answers: a && Array.isArray(a.answers) ? a.answers : [],
      takenAt: a && a.submittedAt ? a.submittedAt : null,
      planCourses: planCourses,
      planTotal: planTotal,
      planDone: planDone,
      planPct: planTotal > 0 ? Math.round(planDone / planTotal * 100) : null,
      coursesFinished: planFinished,
      coursesAssigned: planCourses.length,
      lessonsDoneAll: anyLessons,
      status: status,
      lastActiveAt: lastActiveAt,
      inactive: status !== 'finished' && quiet
    };
  }

  const STATUS_LABELS = {
    not_assessed: 'Not assessed yet',
    assessed: 'Assessed, not started',
    learning: 'Learning',
    finished: 'Finished their plan'
  };

  // One row per membership, with the person's progress worked out.
  // memberships: [{ id, role, status, displayName, email, phone, joinedAtMs }]
  // shares:      { uid: shareDocument }
  function buildTeamRows(memberships, shares, nowMs) {
    return memberships.map(m => {
      const share = shares && shares[m.id] ? shares[m.id] : null;
      const p = memberProgress(share, m.joinedAtMs, nowMs);
      const named = (share && share.identity && share.identity.name) || m.displayName || '';
      const email = (share && share.identity && share.identity.email) || m.email || '';
      return {
        id: m.id,
        role: m.role,
        status: m.status === 'removed' ? 'removed' : 'active',
        name: named,
        email: email,
        phone: m.phone || '',
        joinedAtMs: m.joinedAtMs || 0,
        endedAtMs: m.endedAtMs || 0,
        removedIdentity: !named && !email,
        progress: p
      };
    });
  }

  function filterTeamRows(rows, term, statusFilter) {
    const t = String(term || '').trim().toLowerCase();
    return rows.filter(r => {
      if (t && (r.name + ' ' + r.email).toLowerCase().indexOf(t) === -1) return false;
      if (!statusFilter || statusFilter === 'all') return true;
      if (statusFilter === 'inactive') return r.progress.inactive;
      return r.progress.status === statusFilter;
    });
  }

  /* ----------------------------------------------------- question sets */
  // Team averages compare like with like: only people whose latest result is on the newest
  // question set count. Version names sort by date ("2026-12"); "v1" is the oldest.
  function newestQuestionSet(rows) {
    let best = null;
    const key = (v) => (v === 'v1' ? '0000' : String(v));
    (rows || []).forEach(r => {
      const p = r && r.progress;
      if (!p || !(p.assessed || p.categoryPct)) return;
      const v = setOf(p);
      if (best === null || key(v) > key(best)) best = v;
    });
    return best;
  }
  function setOf(p) { return (p && p.questionSet) || 'v1'; }

  /* ----------------------------------------------------------- the roll up */
  // Numbers for the top of the dashboard. `rows` are the ACTIVE people only.
  function rollup(rows) {
    const out = {
      people: rows.length, assessed: 0, notAssessed: 0, assessedNotStarted: 0, learning: 0, finished: 0, inactive: 0,
      byTier: TIER_SLUGS.map(s => ({ slug: s, label: LEVEL_LABELS[s], count: 0 })),
      avgOverall: null, avgPlanPct: null, questionSet: newestQuestionSet(rows), earlierSet: 0,
      domains: DOMAINS.map(d => ({ key: d[0], label: d[1], avg: null, n: 0 })),
      weakest: null, strongest: null
    };
    let overallSum = 0, overallN = 0, planSum = 0, planN = 0;
    const domSum = {}, domN = {};
    rows.forEach(r => {
      const p = r.progress;
      if (p.assessed) out.assessed++; else out.notAssessed++;
      if (p.status === 'assessed') out.assessedNotStarted++;
      if (p.status === 'learning') out.learning++;
      if (p.status === 'finished') out.finished++;
      if (p.inactive) out.inactive++;
      if (p.tierSlug) out.byTier[TIER_SLUGS.indexOf(p.tierSlug)].count++;
      if (p.planPct !== null) { planSum += p.planPct; planN++; }
      if (p.assessed && setOf(p) !== out.questionSet) { out.earlierSet++; return; }   // left out of the score averages
      if (p.overallPct !== null) { overallSum += p.overallPct; overallN++; }
      if (p.categoryPct) {
        DOMAINS.forEach(d => {
          const v = p.categoryPct[d[0]];
          if (typeof v === 'number') { domSum[d[0]] = (domSum[d[0]] || 0) + v; domN[d[0]] = (domN[d[0]] || 0) + 1; }
        });
      }
    });
    out.avgOverall = overallN ? Math.round(overallSum / overallN) : null;
    out.avgPlanPct = planN ? Math.round(planSum / planN) : null;
    out.domains.forEach(d => {
      if (domN[d.key]) { d.n = domN[d.key]; d.avg = Math.round(domSum[d.key] / domN[d.key]); }
    });
    const scored = out.domains.filter(d => d.avg !== null);
    if (scored.length >= 2) {
      out.weakest = scored.reduce((lo, d) => (d.avg < lo.avg ? d : lo));
      out.strongest = scored.reduce((hi, d) => (d.avg > hi.avg ? d : hi));
    }
    return out;
  }

  /* ----------------------------------------------------- team skills grid */
  // The heat map on the company dashboard: each assessed person's latest score in each skill area, the team
  // average per area, the biggest gap and strength, and who could mentor others in the strength.
  // sortBy: -1 by name, else an area index (lowest first, so gaps rise to the top).
  const SCORE_BANDS = [0, 25, 40, 55, 70];   // the colour steps: 0-24, 25-39, 40-54, 55-69, 70+
  function scoreBand(v) { let b = 0; SCORE_BANDS.forEach((min, i) => { if (v >= min) b = i; }); return b; }
  function skillGrid(rows, sortBy) {
    const current = newestQuestionSet(rows);
    const people = rows.filter(r => r.progress && r.progress.categoryPct).map(r => ({
      id: r.id, name: r.name || r.email || 'Name not shared',
      scores: DOMAINS.map(d => { const v = Number(r.progress.categoryPct[d[0]]); return isFinite(v) ? Math.round(v) : null; }),
      overall: r.progress.overallPct,
      earlierSet: setOf(r.progress) !== current
    }));
    const k = typeof sortBy === 'number' ? sortBy : -1;
    people.sort((a, b) => k < 0 ? a.name.localeCompare(b.name) : ((a.scores[k] === null ? 999 : a.scores[k]) - (b.scores[k] === null ? 999 : b.scores[k])) || a.name.localeCompare(b.name));
    const same = people.filter(p => !p.earlierSet);   // averages, gap, strength and mentors: newest question set only
    const areas = DOMAINS.map((d, i) => {
      const xs = same.map(p => p.scores[i]).filter(v => v !== null);
      return { key: d[0], label: d[1], avg: xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null,
        below40: xs.filter(v => v < 40).length, above70: xs.filter(v => v >= 70).length, n: xs.length };
    });
    const scored = areas.filter(a => a.avg !== null);
    const gap = scored.length >= 2 ? scored.reduce((lo, a) => (a.avg < lo.avg ? a : lo)) : null;
    const strength = scored.length >= 2 ? scored.reduce((hi, a) => (a.avg > hi.avg ? a : hi)) : null;
    let mentors = [];
    if (strength) {
      const i = DOMAINS.findIndex(d => d[0] === strength.key);
      mentors = same.filter(p => p.scores[i] !== null && p.scores[i] >= 60).sort((a, b) => b.scores[i] - a.scores[i]).slice(0, 2).map(p => p.name);
    }
    const overalls = same.map(p => p.overall).filter(v => typeof v === 'number');
    return { people: people, areas: areas, questionSet: current, earlierSet: people.length - same.length, gap: gap, strength: strength, mentors: mentors,
      overallAvg: overalls.length ? Math.round(overalls.reduce((a, b) => a + b, 0) / overalls.length) : null,
      notAssessed: rows.length - people.length,
      // the course that fits the team in its biggest gap: the level its average points to
      gapCourse: gap ? gap.key + '-' + tierSlugForPct(gap.avg) : '' };
  }

  /* ----------------------------------------------------------- focus areas */
  // New companies start with every skill area ranked in the framework's own
  // order. The ranking only breaks ties in a member's recommendations, so a
  // company that wants real emphasis moves its chosen areas to the top.
  const DEFAULT_FOCUS_ORDER = DOMAINS.map(d => d[0]);
  const FOCUS_TOP = 3;   // "our focus" for the progress number = the top three ranked areas

  function moveItem(list, index, delta) {
    const target = index + delta;
    if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list.slice();
    const copy = list.slice();
    const tmp = copy[index]; copy[index] = copy[target]; copy[target] = tmp;
    return copy;
  }

  function availableFocus(list) {
    return DOMAINS.map(d => d[0]).filter(k => list.indexOf(k) === -1);
  }

  function placeFocus(list, key, index) {
    if (!(key in labels)) return list.slice();
    const without = list.filter(k => k !== key);
    const i = Math.max(0, Math.min(index, without.length));
    without.splice(i, 0, key);
    return without;
  }

  function removeFocus(list, key) { return list.filter(k => k !== key); }

  // True when a company has actually chosen something: a list that is not
  // empty and not just the standard order. Only then does it affect anyone's
  // recommendations, so a company that never touched it changes nothing.
  function focusIsCustom(list) {
    return Array.isArray(list) && list.length > 0 && list.join() !== DEFAULT_FOCUS_ORDER.join();
  }

  // Where a skill area sits in a company's ranking (0 = top). Areas that are
  // not ranked come after every ranked one.
  function focusRank(list, key) {
    const i = Array.isArray(list) ? list.indexOf(key) : -1;
    return i === -1 ? 99 : i;
  }

  // "Progress on our focus": for each ranked area, how much of the team's
  // assigned lessons in it are done, and one headline figure for the top areas.
  // rows are the ACTIVE people with their progress worked out.
  function focusProgress(rows, list) {
    const areas = (list || []).map((key, i) => ({ key: key, label: domainLabel(key), rank: i + 1, done: 0, total: 0, pct: null }));
    const byKey = {};
    areas.forEach(a => { byKey[a.key] = a; });
    let assessed = 0;
    rows.forEach(r => {
      const p = r.progress;
      if (!p.assessed) return;
      assessed++;
      p.planCourses.forEach(c => {
        const a = byKey[c.domain];
        if (a) { a.done += c.done; a.total += c.lessons; }
      });
    });
    areas.forEach(a => { a.pct = a.total > 0 ? Math.round(a.done / a.total * 100) : null; });
    const top = areas.slice(0, FOCUS_TOP);
    const done = top.reduce((s, a) => s + a.done, 0);
    const total = top.reduce((s, a) => s + a.total, 0);
    return {
      areas: areas, assessed: assessed, custom: focusIsCustom(list),
      top: { keys: top.map(a => a.key), done: done, total: total, pct: total > 0 ? Math.round(done / total * 100) : null }
    };
  }

  /* ------------------------------------------------------------ activity log */
  // What admins and the owner did, kept in orgs/{id}/audit (see firestore.rules).
  const AUDIT_ACTIONS = ['company.created', 'company.edited', 'company.archived', 'company.restored',
    'invite.created', 'invite.revoked', 'invite.renewed', 'member.removed', 'focus.changed',
    'assignment.added', 'assignment.removed', 'guideadmin.added', 'guideadmin.removed'];

  // The fields of one log entry. The page adds the server's time ("at").
  function buildAuditEntry(actor, action, targetEmail, detail) {
    return {
      action: action,
      actorUid: actor.uid,
      actorEmail: String(actor.email || '').toLowerCase(),
      targetEmail: String(targetEmail || '').slice(0, 254),
      detail: String(detail || '').slice(0, 300)
    };
  }

  // One plain sentence for an entry, without who did it.
  function describeAudit(e) {
    const who = e.targetEmail || 'someone';
    switch (e.action) {
      case 'company.created': return 'created the company';
      case 'company.edited': return 'edited the company details';
      case 'company.archived': return 'archived the company';
      case 'company.restored': return 'restored the company';
      case 'invite.created': return 'invited ' + who + (e.detail ? ' (' + e.detail + ')' : '');
      case 'invite.revoked': return 'withdrew the invitation to ' + who;
      case 'invite.renewed': return 'sent a new invitation to ' + who;
      case 'member.removed': return 'removed ' + who + ' from the company';
      case 'focus.changed': return 'changed the focus priorities' + (e.detail ? ': ' + e.detail : '');
      case 'assignment.added': return 'assigned a course to the team' + (e.detail ? ': ' + e.detail : '');
      case 'assignment.removed': return 'removed a team assignment' + (e.detail ? ': ' + e.detail : '');
      case 'guideadmin.added': return 'made ' + who + ' a Guide Admin';
      case 'guideadmin.removed': return 'stopped ' + who + ' being a Guide Admin';
      default: return e.action || 'did something';
    }
  }

  /* ---------------------------------------------------------- the exports */
  function isoDay(ms) {
    return ms ? new Date(ms).toISOString().slice(0, 10) : '';
  }

  function buildTeamCsv(rows) {
    const head = ['Name', 'Email', 'Role', 'Status', 'Inactive 30+ days', 'Overall level', 'Overall %', 'Question set']
      .concat(DOMAINS.map(d => d[1] + ' %'))
      .concat(['Lessons done in plan', 'Lessons in plan', 'Plan complete %', 'Courses finished', 'Courses assigned', 'Last active', 'Joined']);
    const lines = [head.map(csvCell).join(',')];
    rows.forEach(r => {
      const p = r.progress;
      const cells = [
        r.name, r.email, r.role === 'admin' ? 'Admin' : 'Member',
        r.status === 'removed' ? 'Former member' : STATUS_LABELS[p.status], p.inactive ? 'Yes' : '',
        p.tierLabel || '', p.overallPct === null ? '' : p.overallPct, p.questionSet || ''
      ];
      DOMAINS.forEach(d => {
        const v = p.categoryPct ? p.categoryPct[d[0]] : null;
        cells.push(typeof v === 'number' ? Math.round(v) : '');
      });
      cells.push(p.assessed ? p.planDone : '', p.assessed ? p.planTotal : '', p.planPct === null ? '' : p.planPct,
        p.assessed ? p.coursesFinished : '', p.assessed ? p.coursesAssigned : '',
        p.lastActiveAt ? p.lastActiveAt.slice(0, 10) : '', isoDay(r.joinedAtMs));
      lines.push(cells.map(csvCell).join(','));
    });
    return lines.join('\r\n');
  }

  function buildAnswersCsv(rows) {
    const lines = [['Name', 'Email', 'Assessment taken', 'Question set', 'Question #', 'Category', 'Question', 'Answer', 'Points'].map(csvCell).join(',')];
    rows.forEach(r => {
      const p = r.progress;
      p.answers.forEach(x => {
        lines.push([r.name, r.email, p.takenAt ? p.takenAt.slice(0, 10) : '', p.questionSet || '', x.n, x.cat, x.question, x.answer, x.points].map(csvCell).join(','));
      });
    });
    return lines.join('\r\n');
  }

  root.CompanyCore = {
    DOMAINS, EMAIL_RE, TIER_SLUGS, LEVEL_LABELS, LESSON_COUNTS, COURSE_ARTICLES, STATUS_LABELS, INACTIVE_DAYS,
    domainLabel, parseInviteLines, classifyInvites, inviteStatus, seatInfo, seatCounts, buildPeopleRows, randomToken,
    csvCell, buildInviteCsv, prettyCourseId, tierSlugForPct,
    assignedCourses, lessonsDone, memberProgress, buildTeamRows, filterTeamRows, rollup, buildTeamCsv, buildAnswersCsv,
    AUDIT_ACTIONS, buildAuditEntry, describeAudit,
    SCORE_BANDS, scoreBand, skillGrid, newestQuestionSet,
    DEFAULT_FOCUS_ORDER, FOCUS_TOP, moveItem, availableFocus, placeFocus, removeFocus, focusIsCustom, focusRank, focusProgress
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ----- company-report.js ----- */
/* The company admin's report: a short list of what stands out, an adoption
   funnel, how the team compares with everyone who has taken the assessment, and
   a trend from weekly snapshots. It is pure logic (no Firebase, no page code) so
   it can be tested on its own (tests/company-report.test.mjs). It builds on
   company-core.js, which must be loaded first.

   Every sentence is written by fixed rules, with counts instead of percentages
   when a team is small, so a team of three is never described as a "trend". */
(function (root) {
  'use strict';
  const C = root.CompanyCore;
  const DAY = 86400000;

  const MIN_COMPARE_PEOPLE = 3;      // assessed people needed before an area is compared with everyone
  const MIN_COMPARE_ALL = 10;        // assessments by everyone needed before a comparison means anything
  const COMPARE_GAP = 10;            // points apart before it is worth saying
  const THIN_TEAM = 5;               // under this many assessed people, say it is a first look
  const SNAPSHOT_EVERY_DAYS = 7;
  const TREND_MIN_DAYS = 7;
  const TREND_TARGET_DAYS = 35;

  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const pct = (a, b) => (b > 0 ? Math.min(100, Math.round(a / b * 100)) : null);

  /* ---------------------------------------------------------- snapshots */
  // One small record of the team's numbers, saved at most once a week by the
  // dashboard (orgs/{id}/snapshots/{day}). Numbers only: no names or emails.
  function snapshotOf(rows, nowMs) {
    const r = C.rollup(rows);
    let lessons = 0;
    rows.forEach(x => { lessons += x.progress.planDone || 0; });
    const areas = {};
    r.domains.forEach(d => { if (d.avg !== null) areas[d.key] = d.avg; });
    return {
      day: new Date(nowMs).toISOString().slice(0, 10),
      people: r.people, assessed: r.assessed, learning: r.learning, finished: r.finished, inactive: r.inactive,
      avgOverall: r.avgOverall, avgPlan: r.avgPlanPct, lessons: lessons, areas: areas
    };
  }

  // snaps: [{ atMs, ... }] oldest first. True when a new weekly snapshot is due.
  function snapshotDue(snaps, people, nowMs) {
    if (!people) return false;
    if (!snaps.length) return true;
    const last = snaps[snaps.length - 1].atMs || 0;
    return nowMs - last >= (SNAPSHOT_EVERY_DAYS - 0.5) * DAY;
  }

  // Compares the newest snapshot with an older one at least a week back,
  // preferring one about a month back. Null when there is nothing to compare.
  function trend(snaps) {
    if (snaps.length < 2) return null;
    const to = snaps[snaps.length - 1];
    const older = snaps.slice(0, -1).filter(s => to.atMs - s.atMs >= TREND_MIN_DAYS * DAY);
    if (!older.length) return null;
    const near = older.filter(s => to.atMs - s.atMs <= TREND_TARGET_DAYS * DAY);
    const from = near.length ? near[0] : older[older.length - 1];
    const weeks = Math.max(1, Math.round((to.atMs - from.atMs) / (7 * DAY)));
    const started = (s) => (s.learning || 0) + (s.finished || 0);
    return {
      from: from, to: to, weeks: weeks,
      assessed: { from: from.assessed, to: to.assessed },
      started: { from: started(from), to: started(to) },
      finished: { from: from.finished, to: to.finished },
      avgPlan: { from: from.avgPlan, to: to.avgPlan }
    };
  }

  function trendSeries(snaps) {
    return {
      labels: snaps.map(s => s.day.slice(5)),
      series: [
        { key: 'assessed', name: 'Took the assessment', values: snaps.map(s => s.assessed) },
        { key: 'started', name: 'Started learning', values: snaps.map(s => (s.learning || 0) + (s.finished || 0)) },
        { key: 'finished', name: 'Finished their plan', values: snaps.map(s => s.finished) }
      ]
    };
  }

  /* -------------------------------------------------------------- funnel */
  // Invited or joined, joined, took the assessment, started learning, finished.
  function funnel(rows, invites, nowMs) {
    const open = invites.filter(i => C.inviteStatus(i, nowMs) === 'open').length;
    const r = C.rollup(rows);
    const counts = [
      ['invited', 'Invited or joined', r.people + open],
      ['joined', 'Joined', r.people],
      ['assessed', 'Took the assessment', r.assessed],
      ['started', 'Started learning', r.learning + r.finished],
      ['finished', 'Finished their plan', r.finished]
    ];
    const steps = counts.map((c, i) => ({ key: c[0], label: c[1], count: c[2], conv: i === 0 ? null : pct(c[2], counts[i - 1][2]) }));
    // The biggest drop, ignoring steps that follow a handful of people.
    let worst = -1, low = 101;
    steps.forEach((s, i) => { if (i > 0 && counts[i - 1][2] >= 3 && s.conv !== null && s.conv < low && s.conv < 100) { low = s.conv; worst = i; } });
    return { steps: steps, worst: worst, pending: open };
  }

  /* --------------------------------------------- compared with everyone */
  // platform: { totalCompletions, categoryAverages: { key: percent } } or null.
  function compare(rollup, platform) {
    if (!platform || !(platform.totalCompletions >= MIN_COMPARE_ALL) || !platform.categoryAverages) return { ok: false, all: platform ? platform.totalCompletions || 0 : 0, areas: [] };
    const areas = [];
    rollup.domains.forEach(d => {
      const all = platform.categoryAverages[d.key];
      if (d.avg === null || d.n < MIN_COMPARE_PEOPLE || typeof all !== 'number') return;
      areas.push({ key: d.key, label: d.label, team: d.avg, all: all, gap: d.avg - all, n: d.n });
    });
    return { ok: true, all: platform.totalCompletions, areas: areas };
  }

  /* ------------------------------------------------------------- insights */
  function insights(ctx) {
    const r = ctx.rollup, out = [];
    const add = (severity, text, thin) => out.push(thin ? { severity: severity, text: text, thin: true } : { severity: severity, text: text });

    if (!r.people) {
      add('info', ctx.funnel.pending
        ? plural(ctx.funnel.pending, 'invitation') + (ctx.funnel.pending === 1 ? ' is' : ' are') + ' waiting to be accepted. This report fills in once people join and take the assessment.'
        : 'No one has joined yet. Invite people from the section below and this report fills in as they take the assessment.');
      return out;
    }

    const pend = ctx.funnel.pending;
    if (pend > 0) {
      const oldest = Math.max.apply(null, ctx.invites.filter(i => C.inviteStatus(i, ctx.nowMs) === 'open').map(i => Math.floor((ctx.nowMs - (i.createdAtMs || ctx.nowMs)) / DAY)));
      add(oldest >= 7 ? 'watch' : 'info', plural(pend, 'invitation') + (pend === 1 ? ' is' : ' are') + ' still waiting to be accepted' +
        (oldest >= 7 ? ' (the oldest was sent ' + oldest + ' days ago). A short reminder usually helps.' : '.'));
    }
    if (r.notAssessed > 0) add('watch', r.notAssessed + ' of ' + plural(r.people, 'person', 'people') + (r.notAssessed === 1 ? " hasn't" : " haven't") +
      ' taken the assessment yet, so their level and plan are not in the numbers below.');
    if (r.assessedNotStarted > 0) add('watch', plural(r.assessedNotStarted, 'person has', 'people have') + ' taken the assessment but not started a lesson. This is the easiest group to move: ask them to open their dashboard.');
    if (r.inactive > 0) add('watch', plural(r.inactive, 'person has', 'people have') + ' been quiet for ' + C.INACTIVE_DAYS + '+ days.');
    if (r.finished > 0) add('good', plural(r.finished, 'person has', 'people have') + ' finished their whole learning plan.');

    if (r.weakest && r.assessed >= 3) {
      add('info', 'Across ' + plural(r.assessed, 'assessed person', 'assessed people') + ', the lowest area is ' + r.weakest.label + ' (average ' + r.weakest.avg + '%) and the highest is ' +
        r.strongest.label + ' (' + r.strongest.avg + '%).' + (r.assessed < THIN_TEAM ? ' With so few people this is a first look, not a pattern.' : ''), r.assessed < THIN_TEAM);
    }
    if (ctx.focus && ctx.focus.custom && ctx.focus.top.total > 0) {
      const names = ctx.focus.areas.slice(0, C.FOCUS_TOP).map(a => a.label).join(', ');
      add(ctx.focus.top.pct >= 50 ? 'good' : 'info', 'Progress on your focus areas (' + names + '): ' + ctx.focus.top.pct + '% of the assigned lessons are done (' + ctx.focus.top.done + ' of ' + ctx.focus.top.total + ').');
    }

    if (ctx.compare && ctx.compare.ok) {
      const far = ctx.compare.areas.filter(a => Math.abs(a.gap) >= COMPARE_GAP).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 2);
      far.forEach(a => add(a.gap < 0 ? 'watch' : 'good', 'Your team averages ' + a.team + '% in ' + a.label + ', ' + Math.abs(a.gap) + ' points ' + (a.gap < 0 ? 'below' : 'above') +
        ' the average of everyone who has taken the assessment (' + a.all + '%).'));
      if (!far.length && ctx.compare.areas.length) add('info', 'In every skill area compared, your team is within ' + COMPARE_GAP + ' points of everyone who has taken the assessment.');
    }

    const t = ctx.trend;
    if (t) {
      const span = plural(t.weeks, 'week');
      if (t.avgPlan.from !== null && t.avgPlan.to !== null) {
        const d = t.avgPlan.to - t.avgPlan.from;
        add(d > 0 ? 'good' : d < 0 ? 'watch' : 'info', 'Average plan complete ' + (d === 0 ? 'has stayed at ' + t.avgPlan.to + '%' : 'moved from ' + t.avgPlan.from + '% to ' + t.avgPlan.to + '%') + ' over ' + span + '.');
      }
      if (t.started.to !== t.started.from) add(t.started.to > t.started.from ? 'good' : 'watch', 'People who have started learning: ' + t.started.from + ' then, ' + t.started.to + ' now (' + span + ' apart).');
    } else if (ctx.snapshotCount === 1) {
      add('info', 'Trend charts start after your next weekly snapshot. The first one was saved today.', true);
    }
    return out;
  }

  const RANK = { watch: 0, good: 1, info: 2 };
  function summary(list) {
    return list.filter(i => !i.thin).map((i, n) => ({ i: i, n: n })).sort((a, b) => (RANK[a.i.severity] - RANK[b.i.severity]) || (a.n - b.n)).slice(0, 4).map(x => x.i);
  }

  function headline(r, f) {
    if (!r.people) return 'No one has joined yet.';
    if (!r.assessed) return plural(r.people, 'person has', 'people have') + ' joined and no one has taken the assessment yet.';
    const parts = [r.assessed + ' of ' + plural(r.people, 'person', 'people') + ' ' + (r.assessed === 1 ? 'has' : 'have') + ' taken the assessment'];
    if (r.learning + r.finished > 0) parts.push((r.learning + r.finished) + ' ' + (r.learning + r.finished === 1 ? 'is' : 'are') + ' learning or finished');
    return parts.join(' and ') + '.';
  }

  /* ---------------------------------------------------------- the report */
  // rows: active people with progress; invites: this company's invites;
  // snaps: snapshots oldest first; platform: the public totals, or null.
  function build(input) {
    const nowMs = input.nowMs;
    const rows = input.rows, invites = input.invites || [], snaps = input.snapshots || [];
    const r = C.rollup(rows);
    const f = funnel(rows, invites, nowMs);
    const cmp = compare(r, input.platform || null);
    const tr = trend(snaps);
    const focus = C.focusProgress(rows, input.focusAreas || []);
    const list = insights({ rollup: r, funnel: f, invites: invites, focus: focus, compare: cmp, trend: tr, snapshotCount: snaps.length, nowMs: nowMs });
    return {
      headline: headline(r, f), rollup: r, funnel: f, compare: cmp, trend: tr, series: snaps.length >= 2 ? trendSeries(snaps) : null,
      insights: list, summary: summary(list),
      notes: [
        'Numbers cover people who are active in this company today.',
        'The comparison uses the average of everyone who has taken the assessment' + (cmp.all ? ' (' + cmp.all + ' people)' : '') + ' and only appears when your team and the total are large enough to mean something.',
        'The trend comes from a snapshot saved at most once a week when this page is opened, so it builds up over time.'
      ],
      aiFacts: aiFacts(r, f, cmp, tr, focus)
    };
  }

  // Only numbers and the fixed names of the seven skill areas: no company name,
  // no people. This is the only thing "Explain with AI" ever sends.
  function aiFacts(r, f, cmp, tr, focus) {
    return {
      people: r.people, assessed: r.assessed, learning: r.learning, finished: r.finished, quiet: r.inactive, pendingInvites: f.pending,
      avgOverallPct: r.avgOverall, avgPlanPct: r.avgPlanPct,
      funnel: f.steps.map(s => ({ step: s.label, count: s.count })),
      areas: r.domains.filter(d => d.avg !== null).map(d => {
        const c = cmp.areas.filter(a => a.key === d.key)[0];
        return { area: d.label, teamAvgPct: d.avg, allAvgPct: c ? c.all : null };
      }),
      focusAreas: focus.custom ? focus.areas.slice(0, C.FOCUS_TOP).map(a => a.label) : [],
      trend: tr ? { weeks: tr.weeks, avgPlanFromPct: tr.avgPlan.from, avgPlanToPct: tr.avgPlan.to, startedFrom: tr.started.from, startedTo: tr.started.to } : null
    };
  }

  root.CompanyReport = {
    MIN_COMPARE_PEOPLE, MIN_COMPARE_ALL, COMPARE_GAP, THIN_TEAM, SNAPSHOT_EVERY_DAYS,
    snapshotOf, snapshotDue, trend, trendSeries, funnel, compare, insights, summary, headline, aiFacts, build
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ----- notify-core.js ----- */
/* Email check-ins: the learner's own check in and the company admin's report.
   Pure logic (no Firebase, no Google services) so it can be tested on its own
   (tests/notify-core.test.mjs) and run unchanged inside Apps Script, where
   apps-script/notify.gs is built from this file, company-core.js and
   company-report.js by tools/build-notify-gs.mjs. It builds on company-core.js
   (and company-report.js for the admin report), which must be loaded first.

   What a person's progress document holds for this:
     notify:    { checkin: 'daily' | 'weekly' | 'monthly' | 'off', orgReport: same }
                (missing means weekly: everyone gets the weekly email until they change it)
     goals:     { weeklyLessons: 1 to 10, focus: up to 3 skill-area keys }
     lessonLog: { 'YYYY-MM-DD': lessons finished that day }, written by lesson.html
     studyPlan: the Compass study plan (plan-core.js): { start, weeks, list: [{ d, items: [{ k, course, lesson, title, href }] }] }

   An email covers the period that has just ended: the daily one (sent in the
   morning) covers yesterday, the weekly one (Monday) last week, the monthly one
   (the 1st) last month. */
(function (root) {
  'use strict';
  const C = root.CompanyCore;
  const DAY = 86400000;

  const FREQS = ['daily', 'weekly', 'monthly', 'off'];
  const FREQ_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', off: 'Off' };
  const DEFAULT_FREQ = 'weekly';
  const DEFAULT_GOAL = 2;
  const GOAL_MIN = 1;
  const GOAL_MAX = 10;
  const MAX_FOCUS = 3;
  const SEND_HOUR = 8;          // emails go out from 8am, script time
  const LOG_KEEP_DAYS = 400;    // lessonLog entries older than this are dropped

  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const domainKeys = C.DOMAINS.map(d => d[0]);

  /* ------------------------------------------------------------ preferences */
  function normalizeFreq(v) { return FREQS.indexOf(v) > -1 ? v : DEFAULT_FREQ; }

  function normalizeGoals(g) {
    g = g || {};
    const n = Math.round(Number(g.weeklyLessons));
    const focus = [];
    (Array.isArray(g.focus) ? g.focus : []).forEach(k => { if (domainKeys.indexOf(k) > -1 && focus.indexOf(k) === -1 && focus.length < MAX_FOCUS) focus.push(k); });
    return { weeklyLessons: Number.isFinite(n) ? Math.min(GOAL_MAX, Math.max(GOAL_MIN, n)) : DEFAULT_GOAL, focus: focus };
  }

  // The settings in one progress document, with the defaults filled in.
  function prefsOf(progress) {
    const n = (progress && progress.notify) || {};
    return { checkin: normalizeFreq(n.checkin), orgReport: normalizeFreq(n.orgReport), goals: normalizeGoals(progress && progress.goals) };
  }

  /* ------------------------------------------------------------------ dates */
  // Local calendar parts of a moment, for a fixed offset from UTC in minutes
  // (the script's time zone, e.g. -420 for Pacific daylight time).
  function localParts(ms, offsetMin) {
    const d = new Date(ms + (offsetMin || 0) * 60000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay(), hour: d.getUTCHours() };
  }
  const pad = (n) => (n < 10 ? '0' : '') + n;
  function dateKey(ms, offsetMin) { const p = localParts(ms, offsetMin); return p.y + '-' + pad(p.m + 1) + '-' + pad(p.d); }
  // The UTC moment of a local midnight.
  function localMidnight(y, m, d, offsetMin) { return Date.UTC(y, m, d) - (offsetMin || 0) * 60000; }

  // When the current period began: today, this week (Monday) or this month.
  function periodStart(freq, nowMs, offsetMin) {
    const p = localParts(nowMs, offsetMin);
    if (freq === 'daily') return localMidnight(p.y, p.m, p.d, offsetMin);
    if (freq === 'monthly') return localMidnight(p.y, p.m, 1, offsetMin);
    return localMidnight(p.y, p.m, p.d - ((p.dow + 6) % 7), offsetMin);   // weekly: back to Monday
  }

  // The period an email sent now looks back on: [from, to).
  function reportWindow(freq, nowMs, offsetMin) {
    const to = periodStart(freq, nowMs, offsetMin);
    const p = localParts(to, offsetMin);
    let from;
    if (freq === 'daily') from = localMidnight(p.y, p.m, p.d - 1, offsetMin);
    else if (freq === 'monthly') from = localMidnight(p.y, p.m - 1, 1, offsetMin);
    else from = localMidnight(p.y, p.m, p.d - 7, offsetMin);
    return { from: from, to: to, label: freq === 'daily' ? 'yesterday' : freq === 'monthly' ? 'last month' : 'last week',
      next: freq === 'daily' ? 'today' : freq === 'monthly' ? 'this month' : 'this week' };
  }

  // Is an email of this frequency due now? lastMs is when the last one went
  // out, or when the account was made (so a brand new account waits for the
  // next period instead of getting one straight away).
  function isDue(freq, lastMs, nowMs, offsetMin, sendHour) {
    if (FREQS.indexOf(freq) === -1 || freq === 'off') return false;
    if (localParts(nowMs, offsetMin).hour < (sendHour === undefined ? SEND_HOUR : sendHour)) return false;
    return (Number(lastMs) || 0) < periodStart(freq, nowMs, offsetMin);
  }

  /* ------------------------------------------------------------- lesson log */
  // Adds one finished lesson to the log for the day it happened, dropping old days.
  function logLesson(log, ms, offsetMin) {
    const out = {};
    const oldest = dateKey(ms - LOG_KEEP_DAYS * DAY, offsetMin);
    Object.keys(log || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && k >= oldest) out[k] = Number(log[k]) || 0; });
    const key = dateKey(ms, offsetMin);
    out[key] = (out[key] || 0) + 1;
    return out;
  }

  // Lessons finished between two moments (by local day; [fromMs, toMs)).
  function lessonsBetween(log, fromMs, toMs, offsetMin) {
    const a = dateKey(fromMs, offsetMin), b = dateKey(toMs - 1, offsetMin);
    let n = 0;
    Object.keys(log || {}).forEach(k => { if (k >= a && k <= b) n += Number(log[k]) || 0; });
    return n;
  }

  // The goal for one email's period, from the weekly goal.
  function targetFor(freq, weekly) {
    if (freq === 'daily') return Math.max(1, Math.round(weekly / 5));
    if (freq === 'monthly') return weekly * 4;
    return weekly;
  }

  // This week so far, for the dashboard: { done, target, pct }.
  function weekSoFar(progress, nowMs, offsetMin) {
    const goals = normalizeGoals(progress && progress.goals);
    const from = periodStart('weekly', nowMs, offsetMin);
    const done = lessonsBetween(progress && progress.lessonLog, from, nowMs + DAY, offsetMin);
    return { done: done, target: goals.weeklyLessons, pct: Math.min(100, Math.round(done / goals.weeklyLessons * 100)), focus: goals.focus };
  }

  /* ------------------------------------------------------- what to do next */
  // The next lesson: carry on with the course touched most recently, else the
  // first unfinished course in the plan, focus areas first.
  function nextLesson(plan, courses, focus) {
    const open = plan.filter(c => c.lessons > 0 && C.lessonsDone(courses, c.id) < c.lessons);
    if (!open.length) return null;
    const started = open.filter(c => courses && courses[c.id] && courses[c.id].updatedAt)
      .sort((a, b) => String(courses[b.id].updatedAt).localeCompare(String(courses[a.id].updatedAt)));
    const rank = (c) => { const i = focus.indexOf(c.domain); return i === -1 ? focus.length : i; };
    const pick = started[0] || open.slice().sort((a, b) => rank(a) - rank(b) || C.TIER_SLUGS.indexOf(a.tier) - C.TIER_SLUGS.indexOf(b.tier))[0];
    const doneSet = {};
    ((courses && courses[pick.id] && courses[pick.id].completed) || []).forEach(n => { doneSet[n] = true; });
    let lesson = 1;
    while (lesson <= pick.lessons && doneSet[lesson]) lesson++;
    return { courseId: pick.id, lesson: lesson, lessons: pick.lessons, resume: !!started[0], title: C.prettyCourseId(pick.id) };
  }

  /* --------------------------------------------------- the learner check in */
  /* input: {
       name, progress (the progress document), assessment ({ categoryPct } or null),
       freq, nowMs, offsetMin,
       links: { site, settings, unsubscribe }   (site ends with '/')
     } */
  /* The study plan's current week, for the check in: which week, its area, the lessons done and the next thing to do.
     Practice is left out here (the answers aren't read for emails); My Learning shows it. */
  function planWeek(plan, courses, nowMs, site) {
    if (!plan || !Array.isArray(plan.list) || !plan.list.length || !plan.start) return null;
    const i = Math.floor((nowMs - plan.start) / (7 * DAY));
    if (i < 0) return null;
    if (i >= plan.list.length) return { over: true, n: plan.list.length, total: plan.list.length };
    const items = (plan.list[i].items || []).filter(it => it && it.title);
    const done = it => it.k === 'lesson' && ((courses[it.course] || {}).completed || []).indexOf(it.lesson) > -1;
    const lessons = items.filter(it => it.k === 'lesson');
    const next = items.filter(it => !done(it))[0] || null;
    return { over: false, n: i + 1, total: plan.list.length, area: C.domainLabel(plan.list[i].d), lessonsDone: lessons.filter(done).length, lessonsTotal: lessons.length,
      next: next ? { title: next.title, url: site + String(next.href || '').replace(/^\//, '') } : null, url: site + 'my-learning#plan' };
  }

  function checkin(input) {
    const freq = normalizeFreq(input.freq);
    const progress = input.progress || {};
    const courses = progress.courses || {};
    const goals = normalizeGoals(progress.goals);
    const win = reportWindow(freq, input.nowMs, input.offsetMin);
    const done = lessonsBetween(progress.lessonLog, win.from, win.to, input.offsetMin);
    const target = targetFor(freq, goals.weeklyLessons);
    const plan = C.assignedCourses(input.assessment || null);
    let planTotal = 0, planDone = 0;
    plan.forEach(c => { planTotal += c.lessons; planDone += Math.min(C.lessonsDone(courses, c.id), c.lessons); });
    const planPct = planTotal ? Math.round(planDone / planTotal * 100) : null;

    // Focus areas: the ones chosen, else the two weakest in the assessment.
    let focus = goals.focus.slice(), suggested = false;
    if (!focus.length && input.assessment && input.assessment.categoryPct) {
      const cat = input.assessment.categoryPct;
      focus = domainKeys.slice().sort((a, b) => (Number(cat[a]) || 0) - (Number(cat[b]) || 0)).slice(0, 2);
      suggested = true;
    }
    const focusRows = focus.map(k => {
      let t = 0, d = 0;
      plan.filter(c => c.domain === k).forEach(c => { t += c.lessons; d += Math.min(C.lessonsDone(courses, c.id), c.lessons); });
      return { key: k, label: C.domainLabel(k), done: d, total: t, pct: t ? Math.round(d / t * 100) : null };
    });

    const next = nextLesson(plan, courses, focus);
    const site = (input.links && input.links.site) || '';
    const first = String(input.name || '').trim().split(/\s+/)[0] || '';

    let status, headline;
    if (!input.assessment) {
      status = 'not_assessed';
      headline = 'Your plan starts with a 10-minute assessment. It shows where you are strong and picks your courses.';
    } else if (planTotal && planDone >= planTotal) {
      status = 'finished';
      headline = "You've finished every course in your plan. Retake the assessment to see how far you've come and get a new plan.";
    } else if (done >= target) {
      status = 'on_track';
      headline = 'You hit your goal ' + win.label + ': ' + done + ' of ' + plural(target, 'lesson') + '. Keep it going.';
    } else if (done > 0) {
      status = 'behind';
      headline = plural(done, 'lesson') + ' ' + win.label + ', ' + (target - done) + ' short of your goal of ' + target + '. One short lesson ' + win.next + ' closes the gap.';
    } else {
      status = 'idle';
      headline = 'No lessons ' + win.label + '. One 10-minute lesson ' + win.next + ' gets you moving again.';
    }

    const subjectBits = { daily: 'Your daily check in', weekly: 'Your weekly check in', monthly: 'Your monthly check in' };
    const subject = subjectBits[freq] + ': ' + (status === 'not_assessed' ? 'start with the assessment'
      : status === 'finished' ? 'plan complete'
      : done + ' of ' + plural(target, 'lesson') + ' ' + win.label);

    return {
      freq: freq, subject: subject, greeting: first ? 'Hi ' + first + ',' : 'Hi,', headline: headline, status: status,
      window: win, done: done, target: target, goalPct: Math.min(100, Math.round(done / target * 100)),
      planPct: planPct, planDone: planDone, planTotal: planTotal,
      studyPlan: planWeek(progress.studyPlan, courses, input.nowMs, site),
      focus: focusRows, focusSuggested: suggested,
      next: next ? Object.assign({}, next, { url: site + 'lesson?course=' + encodeURIComponent(next.courseId) + '&lesson=' + next.lesson }) : null,
      cta: !input.assessment ? { label: 'Take the assessment', url: site } : next ? { label: (next.resume ? 'Pick up where you left off' : 'Start your next lesson'), url: site + 'lesson?course=' + encodeURIComponent(next.courseId) + '&lesson=' + next.lesson } : { label: 'Open my learning', url: site + 'lms-dashboard' },
      links: { dashboard: site + 'lms-dashboard', goals: site + 'profile#goals', settings: (input.links && input.links.settings) || '', unsubscribe: (input.links && input.links.unsubscribe) || '' }
    };
  }

  /* ---------------------------------------------------- the admin's report */
  /* input: {
       org, rows (C.buildTeamRows, active people only), invites, snapshots, platform,
       freq, nowMs, offsetMin, adminName,
       links: { site, settings, unsubscribe }
     } */
  function orgReport(input) {
    const R = root.CompanyReport;
    const freq = normalizeFreq(input.freq);
    const org = input.org || {};
    const rows = input.rows || [];
    const win = reportWindow(freq, input.nowMs, input.offsetMin);
    const report = R.build({ rows: rows, invites: input.invites || [], snapshots: input.snapshots || [], platform: input.platform || null, focusAreas: org.focusAreas || [], nowMs: input.nowMs });
    const r = report.rollup;
    const pending = (input.invites || []).filter(i => C.inviteStatus(i, input.nowMs) === 'open').length;
    const active = rows.length;
    const activeInWindow = rows.filter(x => { const t = Date.parse((x.progress && x.progress.lastActiveAt) || ''); return Number.isFinite(t) && t >= win.from && t < win.to; }).length;
    const focus = C.focusProgress(rows, org.focusAreas || []);
    const site = (input.links && input.links.site) || '';
    const first = String(input.adminName || '').trim().split(/\s+/)[0] || '';

    const tiles = [
      { label: 'People', n: r.people },
      { label: 'Took the assessment', n: r.assessed },
      { label: 'Learning now', n: r.learning },
      { label: 'Finished their plan', n: r.finished },
      { label: 'Active ' + win.label, n: activeInWindow },
      { label: 'Quiet for 30+ days', n: r.inactive, warn: r.inactive > 0 }
    ];
    if (r.avgPlanPct !== null) tiles.push({ label: 'Average plan complete', n: r.avgPlanPct + '%' });

    const name = org.name || 'Your company';
    const word = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }[freq];
    return {
      freq: freq, orgName: name, subject: name + ': ' + word.toLowerCase() + ' learning report: ' + plural(activeInWindow, 'person', 'people') + ' active ' + win.label,
      title: word + ' learning report', greeting: first ? 'Hi ' + first + ',' : 'Hi,',
      headline: report.headline, window: win, tiles: tiles,
      seats: C.seatCounts(org, active, pending),
      highlights: (report.summary.length ? report.summary : report.insights.slice(0, 1)).map(i => ({ severity: i.severity, text: i.text })),
      focus: focus.custom ? focus.areas.slice(0, C.FOCUS_TOP).map(a => ({ label: a.label, pct: a.pct })) : [],
      url: site + 'company?org=' + encodeURIComponent(org.id || '') + '#reportCard',
      links: { settings: (input.links && input.links.settings) || '', unsubscribe: (input.links && input.links.unsubscribe) || '' }
    };
  }

  /* ----------------------------------------------------------------- email */
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const NAVY = '#1A4584', DEEP = '#12305e', CYAN = '#35C2E8', INK = '#16213E', SOFT = '#4B5768', MUTED = '#6B7686', LINE = '#E3E9F0', TINT = '#EEF4FB', OK = '#2E8B57', WARN = '#C0622A';
  const FONT = 'font-family:Arial,Helvetica,sans-serif;';

  function bar(pct, color) {
    const w = Math.max(0, Math.min(100, Math.round(pct || 0)));
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr>' +
      (w > 0 ? '<td width="' + w + '%" style="background:' + (color || NAVY) + ';height:8px;border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>' : '') +
      (w < 100 ? '<td style="background:' + LINE + ';height:8px;border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>' : '') + '</tr></table>';
  }
  function button(label, url) {
    return '<a href="' + esc(url) + '" style="display:inline-block;padding:12px 22px;border-radius:8px;background:' + NAVY + ';color:#ffffff;text-decoration:none;font-weight:bold;' + FONT + 'font-size:15px;">' + esc(label) + '</a>';
  }
  function shell(inner, footer) {
    return '<div style="background:#F5F8FB;padding:24px 12px;">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid ' + LINE + ';border-radius:14px;border-collapse:separate;">' +
      '<tr><td style="padding:0;"><div style="height:4px;background:' + NAVY + ';background:linear-gradient(90deg,' + NAVY + ',' + CYAN + ');border-radius:14px 14px 0 0;"></div></td></tr>' +
      '<tr><td style="padding:26px 28px 8px;' + FONT + 'color:' + INK + ';font-size:15px;line-height:1.55;">' +
      '<div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:' + MUTED + ';font-weight:bold;margin-bottom:14px;">Product Advisory · Learning</div>' + inner + '</td></tr>' +
      '<tr><td style="padding:16px 28px 24px;border-top:1px solid ' + LINE + ';' + FONT + 'font-size:12px;line-height:1.5;color:' + MUTED + ';">' + footer + '</td></tr></table></div>';
  }
  function footerHtml(what, freq, links) {
    return 'You get this ' + esc(what) + ' ' + esc(FREQ_LABELS[freq].toLowerCase()) + '. ' +
      (links.settings ? '<a href="' + esc(links.settings) + '" style="color:' + NAVY + ';">Change how often</a>' : '') +
      (links.settings && links.unsubscribe ? ' · ' : '') +
      (links.unsubscribe ? '<a href="' + esc(links.unsubscribe) + '" style="color:' + NAVY + ';">Unsubscribe</a>' : '') +
      '<br>Product Advisory, LLC · <a href="https://www.productadvisory.co" style="color:' + MUTED + ';">productadvisory.co</a>';
  }
  function footerText(what, freq, links) {
    return '\n--\nYou get this ' + what + ' ' + FREQ_LABELS[freq].toLowerCase() + '.' +
      (links.settings ? '\nChange how often: ' + links.settings : '') + (links.unsubscribe ? '\nUnsubscribe: ' + links.unsubscribe : '') + '\nProduct Advisory, LLC';
  }

  function checkinEmail(m) {
    const statusColor = m.status === 'on_track' || m.status === 'finished' ? OK : m.status === 'idle' ? WARN : NAVY;
    let h = '<p style="margin:0 0 6px;">' + esc(m.greeting) + '</p>' +
      '<h1 style="margin:0 0 14px;font-size:21px;line-height:1.3;color:' + DEEP + ';">' + esc(m.headline) + '</h1>';
    if (m.status !== 'not_assessed') {
      h += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 18px;"><tr>' +
        '<td width="48%" style="padding:14px 16px;background:' + TINT + ';border-radius:10px;vertical-align:top;">' +
        '<div style="font-size:12px;color:' + MUTED + ';text-transform:uppercase;letter-spacing:.06em;font-weight:bold;">Goal ' + esc(m.window.label) + '</div>' +
        '<div style="font-size:26px;font-weight:bold;color:' + statusColor + ';margin:4px 0 8px;">' + m.done + ' <span style="font-size:15px;color:' + SOFT + ';font-weight:normal;">of ' + m.target + ' lessons</span></div>' + bar(m.goalPct, statusColor) + '</td>' +
        '<td width="4%" style="font-size:0;">&nbsp;</td>' +
        '<td width="48%" style="padding:14px 16px;background:' + TINT + ';border-radius:10px;vertical-align:top;">' +
        '<div style="font-size:12px;color:' + MUTED + ';text-transform:uppercase;letter-spacing:.06em;font-weight:bold;">Your plan</div>' +
        '<div style="font-size:26px;font-weight:bold;color:' + NAVY + ';margin:4px 0 8px;">' + (m.planPct === null ? 'None' : m.planPct + '%') + ' <span style="font-size:15px;color:' + SOFT + ';font-weight:normal;">' + m.planDone + ' of ' + m.planTotal + ' lessons</span></div>' + bar(m.planPct, NAVY) + '</td>' +
        '</tr></table>';
    }
    if (m.focus.length) {
      h += '<h2 style="margin:0 0 8px;font-size:15px;color:' + DEEP + ';">' + (m.focusSuggested ? 'Suggested focus areas' : 'Your focus areas') + '</h2>' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 6px;">' +
        m.focus.map(f => '<tr><td style="padding:6px 0 2px;font-size:14px;">' + esc(f.label) + '</td><td style="padding:6px 0 2px;font-size:13px;color:' + SOFT + ';text-align:right;white-space:nowrap;">' + (f.total ? f.done + ' of ' + f.total : 'tested out') + '</td></tr>' +
          '<tr><td colspan="2" style="padding:0 0 6px;">' + bar(f.total ? f.pct : 100, CYAN) + '</td></tr>').join('') + '</table>';
      if (m.focusSuggested) h += '<p style="margin:0 0 14px;font-size:13px;color:' + SOFT + ';">These are your two lowest scoring areas. <a href="' + esc(m.links.goals) + '" style="color:' + NAVY + ';">Choose your own focus areas</a>.</p>';
    }
    const sp = m.studyPlan;
    if (sp) {
      h += '<div style="margin:16px 0 6px;padding:14px 16px;border:1px solid ' + LINE + ';border-left:4px solid ' + NAVY + ';border-radius:8px;">' +
        '<div style="font-size:12px;color:' + MUTED + ';text-transform:uppercase;letter-spacing:.06em;font-weight:bold;">Your study plan</div>' +
        (sp.over ? '<div style="font-size:15px;font-weight:bold;color:' + INK + ';margin-top:3px;">Your plan’s weeks are done. See what’s left, or make a new plan.</div>'
          : '<div style="font-size:15px;font-weight:bold;color:' + INK + ';margin-top:3px;">Week ' + sp.n + ' of ' + sp.total + ': ' + esc(sp.area) + '</div>' +
            '<div style="font-size:13px;color:' + SOFT + ';">' + sp.lessonsDone + ' of ' + sp.lessonsTotal + ' lessons done this week' + (sp.next ? '. Next: <a href="' + esc(sp.next.url) + '" style="color:' + NAVY + ';">' + esc(sp.next.title) + '</a>' : '') + '</div>') +
        '<div style="font-size:13px;margin-top:6px;"><a href="' + esc(sp.url) + '" style="color:' + NAVY + ';">See my plan</a></div></div>';
    }
    if (m.next && !(sp && sp.next)) {
      h += '<div style="margin:16px 0 6px;padding:14px 16px;border:1px solid ' + LINE + ';border-left:4px solid ' + CYAN + ';border-radius:8px;">' +
        '<div style="font-size:12px;color:' + MUTED + ';text-transform:uppercase;letter-spacing:.06em;font-weight:bold;">' + (m.next.resume ? 'Pick up where you left off' : 'Up next') + '</div>' +
        '<div style="font-size:15px;font-weight:bold;color:' + INK + ';margin-top:3px;">' + esc(m.next.title) + '</div>' +
        '<div style="font-size:13px;color:' + SOFT + ';">Lesson ' + m.next.lesson + ' of ' + m.next.lessons + ' · about 10 minutes</div></div>';
    }
    h += '<p style="margin:18px 0 6px;">' + button(m.cta.label, m.cta.url) + '</p>' +
      '<p style="margin:10px 0 0;font-size:13px;color:' + SOFT + ';"><a href="' + esc(m.links.dashboard) + '" style="color:' + NAVY + ';">Open my learning</a> · <a href="' + esc(m.links.goals) + '" style="color:' + NAVY + ';">Change my goals</a></p>';

    const lines = [m.greeting, '', m.headline, ''];
    if (m.status !== 'not_assessed') {
      lines.push('Goal ' + m.window.label + ': ' + m.done + ' of ' + m.target + ' lessons');
      lines.push('Your plan: ' + (m.planPct === null ? '-' : m.planPct + '%') + ' (' + m.planDone + ' of ' + m.planTotal + ' lessons)');
    }
    if (m.focus.length) { lines.push('', (m.focusSuggested ? 'Suggested focus areas' : 'Your focus areas') + ':'); m.focus.forEach(f => lines.push('- ' + f.label + ': ' + (f.total ? f.done + ' of ' + f.total + ' lessons' : 'tested out'))); }
    if (sp) lines.push('', 'Your study plan: ' + (sp.over ? 'the weeks are done. See what is left, or make a new plan.' : 'week ' + sp.n + ' of ' + sp.total + ', ' + sp.area + '. ' + sp.lessonsDone + ' of ' + sp.lessonsTotal + ' lessons done this week.' + (sp.next ? ' Next: ' + sp.next.title + ' ' + sp.next.url : '')), 'See my plan: ' + sp.url);
    if (m.next && !(sp && sp.next)) lines.push('', (m.next.resume ? 'Pick up where you left off: ' : 'Up next: ') + m.next.title + ', lesson ' + m.next.lesson + ' of ' + m.next.lessons);
    lines.push('', m.cta.label + ': ' + m.cta.url, 'Change my goals: ' + m.links.goals);
    return { subject: m.subject, html: shell(h, footerHtml('check-in', m.freq, m.links)), text: lines.join('\n') + footerText('check-in', m.freq, m.links) };
  }

  function orgEmail(m) {
    const SEV = { good: ['Good news', OK], watch: ['Watch', WARN], info: ['Note', NAVY] };
    let h = '<p style="margin:0 0 6px;">' + esc(m.greeting) + '</p>' +
      '<h1 style="margin:0 0 4px;font-size:21px;line-height:1.3;color:' + DEEP + ';">' + esc(m.orgName) + ': ' + esc(m.title.toLowerCase()) + '</h1>' +
      '<p style="margin:0 0 16px;color:' + SOFT + ';">' + esc(m.headline) + '</p>' +
      '<p style="margin:0 0 14px;font-size:13px;color:' + SOFT + ';">Seats: ' + m.seats.map(s => '<b style="color:' + (s.warn ? WARN : INK) + ';">' + esc(String(s.n)) + '</b> ' + esc(s.label.toLowerCase())).join(' · ') + '</p>';
    const cells = m.tiles.map(t => '<td width="33%" style="padding:10px 12px;background:' + TINT + ';border-radius:10px;vertical-align:top;">' +
      '<div style="font-size:22px;font-weight:bold;color:' + (t.warn ? WARN : NAVY) + ';">' + esc(String(t.n)) + '</div><div style="font-size:12px;color:' + SOFT + ';">' + esc(t.label) + '</div></td>');
    h += '<table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="border-collapse:separate;margin:0 -6px 12px;">';
    for (let i = 0; i < cells.length; i += 3) h += '<tr>' + cells.slice(i, i + 3).join('') + (i + 3 > cells.length ? '<td width="33%"></td>'.repeat(i + 3 - cells.length) : '') + '</tr>';
    h += '</table>';
    if (m.highlights.length) {
      h += '<h2 style="margin:6px 0 8px;font-size:15px;color:' + DEEP + ';">What stands out</h2>' +
        m.highlights.map(x => { const s = SEV[x.severity] || SEV.info; return '<p style="margin:0 0 8px;font-size:14px;"><span style="display:inline-block;font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:.05em;color:' + s[1] + ';margin-right:6px;">' + s[0] + '</span>' + esc(x.text) + '</p>'; }).join('');
    }
    if (m.focus.length) {
      h += '<h2 style="margin:14px 0 8px;font-size:15px;color:' + DEEP + ';">Focus areas</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' +
        m.focus.map(f => '<tr><td style="padding:5px 0 2px;font-size:14px;">' + esc(f.label) + '</td><td style="padding:5px 0 2px;font-size:13px;color:' + SOFT + ';text-align:right;">' + (f.pct === null || f.pct === undefined ? 'None' : f.pct + '%') + '</td></tr><tr><td colspan="2" style="padding:0 0 5px;">' + bar(f.pct || 0, CYAN) + '</td></tr>').join('') + '</table>';
    }
    h += '<p style="margin:20px 0 4px;">' + button('See the full report', m.url) + '</p>' +
      '<p style="margin:8px 0 0;font-size:13px;color:' + SOFT + ';">The full report has the adoption funnel, how your team compares, each person\'s progress and "Explain with AI".</p>';

    const lines = [m.greeting, '', m.orgName + ': ' + m.title.toLowerCase(), m.headline, '',
      'Seats: ' + m.seats.map(s => s.n + ' ' + s.label.toLowerCase()).join(', '), ''];
    m.tiles.forEach(t => lines.push(t.label + ': ' + t.n));
    if (m.highlights.length) { lines.push('', 'What stands out:'); m.highlights.forEach(x => lines.push('- ' + x.text)); }
    if (m.focus.length) { lines.push('', 'Focus areas:'); m.focus.forEach(f => lines.push('- ' + f.label + ': ' + (f.pct === null || f.pct === undefined ? '-' : f.pct + '%'))); }
    lines.push('', 'See the full report: ' + m.url);
    return { subject: m.subject, html: shell(h, footerHtml('report', m.freq, m.links)), text: lines.join('\n') + footerText('report', m.freq, m.links) };
  }

  // "j***@acme.com", for the email settings page (opened from a link, without signing in).
  function maskEmail(e) {
    const s = String(e || ''), at = s.indexOf('@');
    if (at < 1) return '';
    return s.charAt(0) + '***' + s.slice(at);
  }

  root.NotifyCore = {
    FREQS, FREQ_LABELS, DEFAULT_FREQ, DEFAULT_GOAL, GOAL_MIN, GOAL_MAX, MAX_FOCUS, SEND_HOUR,
    normalizeFreq, normalizeGoals, prefsOf, localParts, dateKey, periodStart, reportWindow, isDue,
    logLesson, lessonsBetween, targetFor, weekSoFar, nextLesson, checkin, orgReport, checkinEmail, orgEmail, maskEmail
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ----- assessment-history.js ----- */
/* Every assessment a learner has taken, so a retake (or combining two accounts) adds to their history
   instead of replacing it. Pure logic, tested on its own (tests/assessment-history.test.mjs).

   The progress document keeps the latest result in assessmentResult (what the dashboard, lessons and
   plan use) and the past ones in assessmentHistory: a list of
     { submittedAt, tier, overallPct, categoryPct, assessmentId, questionSetVersion }   (no answers, to stay small)
   oldest first, at most MAX. Older accounts have no list yet: list() also counts their latest result
   and the first attempt kept on it (firstSubmittedAt, firstOverallPct, firstTier, with no area scores;
   marked partial), so nothing they already had is lost. */
(function (root) {
  'use strict';
  const MAX = 50;
  const time = (v) => { const n = Date.parse(v || ''); return isFinite(n) ? n : 0; };

  function entry(r) {
    if (!r || typeof r !== 'object' || !isFinite(Number(r.overallPct))) return null;
    const e = { submittedAt: r.submittedAt || r.firstSubmittedAt || '', tier: String(r.tier || ''), overallPct: Math.round(Number(r.overallPct)) };
    if (r.categoryPct && typeof r.categoryPct === 'object') {
      e.categoryPct = {};
      Object.keys(r.categoryPct).forEach(k => { const v = Number(r.categoryPct[k]); if (isFinite(v)) e.categoryPct[k] = Math.round(v); });
    }
    if (r.assessmentId) e.assessmentId = String(r.assessmentId);
    if (r.questionSetVersion) e.questionSetVersion = String(r.questionSetVersion).slice(0, 20);
    if (r.partial) e.partial = true;
    return e;
  }

  // One attempt counts once: the same assessmentId; or, when one of them has none (older results, and the
  // first attempt kept on an older account), the same score saved within a few minutes of each other: the
  // results spreadsheet and the account record the same attempt seconds apart.
  const SAME_MS = 15 * 60000;
  function sameAttempt(a, b) {
    if (a.assessmentId && b.assessmentId) return a.assessmentId === b.assessmentId;
    if (!a.submittedAt || !b.submittedAt) return false;
    const gap = Math.abs(time(a.submittedAt) - time(b.submittedAt));
    return gap === 0 || (gap <= SAME_MS && a.overallPct === b.overallPct);
  }

  // Adds each entry unless it's already there; a full entry replaces a partial one for the same attempt.
  function union(lists) {
    const out = [];
    lists.forEach(list => (list || []).forEach(raw => {
      const e = entry(raw);
      if (!e) return;
      const i = out.findIndex(x => sameAttempt(x, e));
      if (i < 0) out.push(e);
      else if ((out[i].partial && !e.partial) || (!out[i].categoryPct && e.categoryPct)) out[i] = Object.assign({}, e, { assessmentId: e.assessmentId || out[i].assessmentId });
      else if (!out[i].assessmentId && e.assessmentId) out[i].assessmentId = e.assessmentId;
    }));
    out.sort((a, b) => time(a.submittedAt) - time(b.submittedAt));
    return out.slice(-MAX);
  }

  // Every attempt the document knows about, oldest first.
  function list(doc) {
    doc = doc || {};
    const latest = doc.assessmentResult || null;
    const first = latest && latest.firstSubmittedAt && latest.firstOverallPct !== undefined && time(latest.firstSubmittedAt) !== time(latest.submittedAt)
      ? { submittedAt: latest.firstSubmittedAt, tier: latest.firstTier, overallPct: latest.firstOverallPct, partial: true } : null;
    return union([doc.assessmentHistory, first ? [first] : [], latest ? [latest] : []]);
  }

  // The history to save after a new result (already given its submittedAt).
  function add(doc, result) { return union([list(doc), [result]]); }

  // Two accounts' histories together (combining accounts).
  function combine(a, b) { return union([list(a), list(b)]); }

  /* Question sets. Each result says which set of questions it answered (questionSetVersion); results
     from before versioning have none and count as "v1". Scores are only compared within one version. */
  const LEGACY = 'v1';
  function version(e) { return (e && e.questionSetVersion) || LEGACY; }
  // Version names sort by date ("2026-12"); "v1" is the oldest.
  function versionKey(v) { return v === LEGACY ? '0000' : String(v); }
  function newestVersion(versions) {
    let best = null;
    (versions || []).forEach(v => { if (v && (best === null || versionKey(v) > versionKey(best))) best = v; });
    return best;
  }
  // The attempts at the same question set as the latest one, oldest first.
  function sameVersionAsLatest(attempts) {
    const all = attempts || [];
    if (!all.length) return [];
    const v = version(all[all.length - 1]);
    return all.filter(a => version(a) === v);
  }

  root.AssessHistory = { MAX, entry, list, add, combine, LEGACY, version, newestVersion, sameVersionAsLatest };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ----- assignments-core.js ----- */
/* Team assignments: a company admin gives the whole team a course to finish, optionally by a date. The pure logic,
   with no Firebase and no page code, so it can be tested on its own (tests/assignments-core.test.mjs).
   Used by company.html (set them, and see who has finished) and lms-dashboard.html (each learner's "From your
   company" card).

   Stored in orgAssignments/{orgId} as { items: [...], updatedAt }, readable by the company's admins and active
   members (see firestore.rules). One item:
     { id: 'a1b2c3d4', course: 'discovery-novice', due: '2026-12-15' or '', note: 'up to 200 characters',
       assignedAt: '2026-11-16' }
   Everything that reads the list runs it through normalize() first, so a damaged or hand-edited list can only
   ever show known courses with sensible dates. */
(function (root) {
  'use strict';

  const MAX = 20, NOTE_MAX = 200, SOON_DAYS = 7;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;

  function isDay(s) {
    if (typeof s !== 'string' || !DAY.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }
  function today(nowMs) { return new Date(nowMs).toISOString().slice(0, 10); }
  // Whole days from a to b (both YYYY-MM-DD); negative when b is earlier.
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

  /* A safe list: known courses only, one entry per course (the first), valid dates, short notes, at most MAX.
     knownCourses: { courseId: lessonCount } (CompanyCore.LESSON_COUNTS). */
  function normalize(items, knownCourses) {
    const out = [], seen = {};
    (Array.isArray(items) ? items : []).forEach(it => {
      if (!it || typeof it !== 'object' || out.length >= MAX) return;
      const course = String(it.course || '');
      if (!knownCourses[course] || seen[course]) return;
      seen[course] = true;
      out.push({
        id: /^[A-Za-z0-9_-]{4,40}$/.test(String(it.id || '')) ? String(it.id) : 'a' + course,
        course: course,
        due: isDay(it.due) ? it.due : '',
        note: String(it.note || '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX),
        assignedAt: isDay(it.assignedAt) ? it.assignedAt : ''
      });
    });
    return out;
  }

  /* Adds one assignment. Returns { items } or { error } (a sentence for the admin). */
  function add(items, entry, knownCourses, todayIso, id) {
    const list = normalize(items, knownCourses);
    const course = String((entry && entry.course) || '');
    const due = String((entry && entry.due) || '');
    if (!knownCourses[course]) return { error: 'Choose a course.' };
    if (list.some(x => x.course === course)) return { error: 'That course is already assigned. Remove it first to change it.' };
    if (list.length >= MAX) return { error: 'You can have up to ' + MAX + ' assignments at a time. Remove a finished one first.' };
    if (due && !isDay(due)) return { error: 'Choose a valid due date, or leave it blank.' };
    if (due && due < todayIso) return { error: 'The due date is in the past.' };
    list.push({ id: id, course: course, due: due, note: String((entry && entry.note) || '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX), assignedAt: todayIso });
    return { items: list };
  }

  function remove(items, id, knownCourses) { return normalize(items, knownCourses).filter(x => x.id !== id); }

  // Soonest due first, then the ones with no date, each in the order they were added.
  function sorted(items) {
    return items.map((x, i) => ({ x: x, i: i }))
      .sort((a, b) => (a.x.due || '9999').localeCompare(b.x.due || '9999') || a.i - b.i)
      .map(o => o.x);
  }

  /* "Due Dec 15", "Due today", "Due tomorrow", "3 days overdue"; and whether it is overdue or due within a week. */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function prettyDay(iso) { return MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + Number(iso.slice(8, 10)); }
  function dueInfo(due, todayIso) {
    if (!due) return { label: 'No due date', overdue: false, soon: false, days: null };
    const days = daysBetween(todayIso, due);
    if (days < 0) return { label: (-days) + (days === -1 ? ' day' : ' days') + ' overdue', overdue: true, soon: false, days: days };
    if (days === 0) return { label: 'Due today', overdue: false, soon: true, days: 0 };
    if (days === 1) return { label: 'Due tomorrow', overdue: false, soon: true, days: 1 };
    return { label: 'Due ' + prettyDay(due), overdue: false, soon: days <= SOON_DAYS, days: days };
  }

  // Lessons finished in a course, counting only lessons that exist (as CompanyCore.lessonsDone does).
  function lessonsDone(courses, id, total) {
    const c = courses && courses[id], seen = {};
    ((c && c.completed) || []).forEach(n => { if (Number.isInteger(n) && n >= 1 && n <= total) seen[n] = true; });
    return Object.keys(seen).length;
  }

  /* A learner's own view: one card per assignment, still-to-do first (soonest due first), finished last.
     progress: their progress/{uid} document; catalog: the dashboard's CATALOG ({ id: { title, lessons: [...] } }). */
  function forLearner(items, progress, catalog, knownCourses, todayIso) {
    const courses = (progress && progress.courses) || {};
    const cards = sorted(normalize(items, knownCourses)).filter(x => catalog[x.course]).map(x => {
      const lessons = catalog[x.course].lessons.map(l => l.id);
      const done = lessons.filter(id => ((courses[x.course] || {}).completed || []).indexOf(id) > -1).length;
      const total = lessons.length, finished = total > 0 && done >= total;
      const d = dueInfo(x.due, todayIso);
      const left = lessons.filter(id => ((courses[x.course] || {}).completed || []).indexOf(id) === -1);
      return { id: x.id, course: x.course, title: catalog[x.course].title, note: x.note, due: x.due,
        done: done, total: total, pct: total ? Math.round(done / total * 100) : 0, finished: finished,
        next: left.length ? left[0] : (lessons[0] || 1),
        dueLabel: finished ? 'Finished' : d.label, overdue: !finished && d.overdue, soon: !finished && d.soon };
    });
    return cards.filter(c => !c.finished).concat(cards.filter(c => c.finished));
  }

  /* The team's progress on one assignment, for the admin.
     people: [{ name, email, courses }] for the company's active members (courses from their shared record, or {}).
     Returns counts, and who hasn't finished yet (furthest behind first) with how far they've got. */
  function teamProgress(item, people, knownCourses, todayIso) {
    const total = knownCourses[item.course] || 0;
    let finished = 0, started = 0, notStarted = 0;
    const behind = [];
    (people || []).forEach(p => {
      const done = Math.min(lessonsDone(p.courses || {}, item.course, total), total);
      if (total > 0 && done >= total) { finished++; return; }
      if (done > 0) started++; else notStarted++;
      behind.push({ name: p.name || p.email || 'Someone', email: p.email || '', done: done, total: total });
    });
    behind.sort((a, b) => a.done - b.done || a.name.localeCompare(b.name));
    const d = dueInfo(item.due, todayIso);
    const n = (people || []).length;
    return { people: n, finished: finished, started: started, notStarted: notStarted, total: total,
      pct: n ? Math.round(finished / n * 100) : 0, behind: behind,
      dueLabel: n && finished === n ? 'Everyone has finished' : d.label,
      overdue: d.overdue && finished < n, soon: d.soon && finished < n };
  }

  // A short id for a new assignment.
  function newId(rand) {
    const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let s = 'a';
    for (let i = 0; i < 9; i++) s += abc[Math.floor((rand || Math.random)() * abc.length)];
    return s;
  }

  root.AssignmentsCore = { MAX, NOTE_MAX, SOON_DAYS, isDay, today, daysBetween, normalize, add, remove, sorted, dueInfo,
    prettyDay, lessonsDone, forLearner, teamProgress, newId };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ----- slack-core.js ----- */
/* Slack notifications: what to send, to whom, and how it looks. Pure logic (no Firebase, no Slack calls) so it can be
   tested on its own (tests/slack-core.test.mjs) and run unchanged in Apps Script, where apps-script/notify.gs is built
   from it by tools/build-notify-gs.mjs. Needs company-core.js and assignments-core.js loaded first.

   How it works: every hour the script looks at each person's progress and compares it with what it last saw
   (slackState/{uid}, server only). Anything new becomes an event. The first time it sees someone it only records
   where they are, so connecting Slack never floods anyone with old news.

   Direct messages to a learner (bundled: one message per person per run):
     course       a course finished                         not essential
     skill        a new skill check result                  not essential
     assigned     their company assigned a course           essential
     due          an assigned course is due in 3 days or 1  essential
     nudge        7+ quiet days with a plan or assignment   weekly at most, stops after 3 in a row
   Company channel (bundled: one post per company per run):
     celebrate    a teammate who shares progress finished a course
     status       "5 of 8 have finished X", 3 days before it is due
     digest       the weekly team summary (Mondays)

   A learner's settings (progress.notify):
     slack:      'all' (default) | 'important' (assignments only) | 'off'
     slackNudge: 'weekly' (default) | 'off'
   A company's settings (orgSlack/{orgId}): { dms, channelId, events: { celebrate, status, digest } }

   Limits, so a busy company can't hit Slack's or Google's limits: messages only go out 8am to 6pm (script time);
   at most 2 direct messages a day to one person (essential ones always go, up to 4); at most 60 direct messages and
   8 channel posts a day per company. Whatever is held back waits for the next run. */
(function (root) {
  'use strict';
  const C = root.CompanyCore, A = root.AssignmentsCore;
  const DAY = 86400000;

  const DM_CHOICES = ['all', 'important', 'off'];
  const NUDGE_CHOICES = ['weekly', 'off'];
  const START_HOUR = 8, END_HOUR = 18;
  const PER_PERSON_DAY = 2, PER_PERSON_DAY_ESSENTIAL = 4;
  const PER_ORG_DM_DAY = 60, PER_ORG_POST_DAY = 8;
  const NUDGE_QUIET_DAYS = 7, NUDGE_MAX = 3;
  const DUE_DAYS = [3, 1];
  const ESSENTIAL = { assigned: true, due: true };
  const SCOPES = ['chat:write', 'chat:write.public', 'im:write', 'users:read', 'users:read.email', 'channels:read'];

  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));

  /* ------------------------------------------------------------ settings */
  function prefsOf(progress) {
    const n = (progress && progress.notify) || {};
    return { slack: DM_CHOICES.indexOf(n.slack) > -1 ? n.slack : 'all', slackNudge: NUDGE_CHOICES.indexOf(n.slackNudge) > -1 ? n.slackNudge : 'weekly' };
  }
  function orgSettings(raw) {
    raw = raw || {};
    const ev = raw.events || {};
    return {
      connected: !!raw.teamId, teamId: String(raw.teamId || ''), teamName: String(raw.teamName || ''),
      dms: raw.dms !== false,
      channelId: /^[A-Z0-9]{6,20}$/.test(String(raw.channelId || '')) ? String(raw.channelId) : '',
      channelName: String(raw.channelName || '').slice(0, 80),
      events: { celebrate: ev.celebrate !== false, status: ev.status !== false, digest: ev.digest !== false }
    };
  }
  // Only these keys may come from the admin's page (the connection itself is written by the server)
  function cleanAdminSettings(input) {
    input = input || {};
    const ev = input.events || {};
    const id = String(input.channelId || '');
    return {
      dms: input.dms !== false,
      channelId: /^[A-Z0-9]{6,20}$/.test(id) ? id : '',
      channelName: id && /^[A-Z0-9]{6,20}$/.test(id) ? String(input.channelName || '').replace(/[^\w.-]/g, '').slice(0, 80) : '',
      events: { celebrate: ev.celebrate !== false, status: ev.status !== false, digest: ev.digest !== false }
    };
  }
  // May this kind of direct message go to this person?
  function allowsDm(kind, prefs) {
    if (prefs.slack === 'off') return false;
    if (kind === 'nudge') return prefs.slack === 'all' && prefs.slackNudge === 'weekly';
    return prefs.slack === 'all' || !!ESSENTIAL[kind];
  }
  // Messages go out in working hours only (script time)
  function inHours(hour) { return hour >= START_HOUR && hour < END_HOUR; }

  /* ------------------------------------------------------------ what changed */
  function finishedCourses(courses) {
    const out = [];
    Object.keys(courses || {}).forEach(id => {
      const total = C.LESSON_COUNTS[id];
      if (total && A.lessonsDone(courses, id, total) >= total) out.push(id);
    });
    return out.sort();
  }
  function lastActiveMs(progress) {
    let best = 0;
    Object.keys((progress && progress.lessonLog) || {}).forEach(d => { const t = Date.parse(d + 'T12:00:00Z'); if (t > best) best = t; });
    const a = progress && progress.assessmentResult && Date.parse(progress.assessmentResult.submittedAt || '');
    if (a > best) best = a;
    return best;
  }
  function hasOpenWork(progress, assignments) {
    const plan = progress && progress.studyPlan && Array.isArray(progress.studyPlan.list) && progress.studyPlan.list.length;
    const courses = (progress && progress.courses) || {};
    const open = (assignments || []).some(x => (A.lessonsDone(courses, x.course, C.LESSON_COUNTS[x.course] || 0) < (C.LESSON_COUNTS[x.course] || 0)));
    return !!plan || open;
  }

  /* One person's new events since last time.
     input: { progress, state (slackState doc or null), assignments (their company's, normalized), nowMs, todayIso }
     Returns { events: [{ kind, key, ... }], state: the state to save once they are sent }.
     With no state yet it returns no events and a state recording where they are now. */
  function personEvents(input) {
    const p = input.progress || {}, prev = input.state, todayIso = input.todayIso, now = input.nowMs;
    const assignments = input.assignments || [];
    const done = finishedCourses(p.courses);
    const skillAt = (p.assessmentResult && p.assessmentResult.submittedAt) || '';
    const assignedIds = assignments.map(x => x.id).sort();
    const state = {
      courses: done, skillAt: skillAt, assigned: assignedIds,
      due: (prev && Array.isArray(prev.due)) ? prev.due.slice() : [],
      nudges: (prev && prev.nudges) || 0, nudgeAt: (prev && prev.nudgeAt) || '', lastActive: lastActiveMs(p),
      ids: (prev && prev.ids) || {}
    };
    if (!prev || !prev.seen) { state.seen = todayIso; return { events: [], state: state }; }
    state.seen = prev.seen;
    const events = [];
    const had = prev.courses || [];
    done.filter(id => had.indexOf(id) < 0).forEach(id => events.push({ kind: 'course', key: 'course_' + id, course: id }));
    if (skillAt && skillAt !== prev.skillAt) {
      const a = p.assessmentResult || {};
      events.push({ kind: 'skill', key: 'skill_' + skillAt.replace(/\D/g, '').slice(0, 14), tier: a.tier || '', overallPct: typeof a.overallPct === 'number' ? a.overallPct : null });
    }
    const hadA = prev.assigned || [];
    assignments.forEach(x => {
      const total = C.LESSON_COUNTS[x.course] || 0, left = total - A.lessonsDone(p.courses || {}, x.course, total);
      if (hadA.indexOf(x.id) < 0 && left > 0) events.push({ kind: 'assigned', key: 'assigned_' + x.id, course: x.course, due: x.due, note: x.note });
      if (x.due && left > 0) {
        const days = A.daysBetween(todayIso, x.due);
        DUE_DAYS.forEach(d => {
          const k = x.id + '_' + x.due + '_' + d;
          if (days === d && state.due.indexOf(k) < 0) { events.push({ kind: 'due', key: 'due_' + k, course: x.course, due: x.due, days: d, left: left }); state.due.push(k); }
        });
      }
    });
    state.due = state.due.slice(-40);
    // Active again since the last nudge? Start counting afresh.
    if (state.lastActive > (Date.parse(state.nudgeAt || '') || 0)) state.nudges = 0;
    const quiet = state.lastActive ? (now - state.lastActive) / DAY : (now - (Date.parse(prev.seen + 'T00:00:00Z') || now)) / DAY;
    const sinceNudge = state.nudgeAt ? (now - Date.parse(state.nudgeAt)) / DAY : Infinity;
    if (quiet >= NUDGE_QUIET_DAYS && sinceNudge >= 7 && state.nudges < NUDGE_MAX && hasOpenWork(p, assignments)) {
      events.push({ kind: 'nudge', key: 'nudge_' + todayIso, days: Math.floor(quiet) });
    }
    return { events: events, state: state };
  }
  // Mark a nudge as sent on the state to save
  function afterSend(state, events, nowIso) {
    if (events.some(e => e.kind === 'nudge')) { state.nudges = (state.nudges || 0) + 1; state.nudgeAt = nowIso; }
    return state;
  }

  /* Which of a person's events go now, given their settings and today's counts.
     sentToday: direct messages they have had today; orgLeft: what the company has left today. */
  function pickForPerson(events, prefs, sentToday, orgLeft) {
    const allowed = events.filter(e => allowsDm(e.kind, prefs));
    if (!allowed.length || orgLeft <= 0) return { send: [], drop: events.filter(e => allowed.indexOf(e) < 0) };
    const essential = allowed.some(e => ESSENTIAL[e.kind]);
    const cap = essential ? PER_PERSON_DAY_ESSENTIAL : PER_PERSON_DAY;
    if (sentToday >= cap) return { send: [], drop: events.filter(e => allowed.indexOf(e) < 0) };
    return { send: allowed, drop: events.filter(e => allowed.indexOf(e) < 0) };
  }

  /* ------------------------------------------------------------ messages (Slack Block Kit) */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function link(url, text) { return '<' + url + '|' + esc(text).replace(/\|/g, '-') + '>'; }
  function courseTitle(id) { return C.prettyCourseId(id); }
  function section(text) { return { type: 'section', text: { type: 'mrkdwn', text: text } }; }
  // a bold link on its own line, not a Block Kit button: a button press makes Slack call the app, which has no interactivity address
  function button(text, url) { return section('*' + link(url, text + ' →') + '*'); }
  function footer(text) { return { type: 'context', elements: [{ type: 'mrkdwn', text: text }] }; }

  function lineFor(e, site) {
    if (e.kind === 'course') return ':tada: You finished *' + esc(courseTitle(e.course)) + '*. Nice work.';
    if (e.kind === 'skill') return ':bar_chart: Your skill check is in' + (e.tier ? ': *' + esc(e.tier) + '*' + (e.overallPct !== null ? ' (' + e.overallPct + '%)' : '') : '') + '. ' + link(site + 'my-learning', 'See your results');
    if (e.kind === 'assigned') return ':pushpin: Your company assigned *' + esc(courseTitle(e.course)) + '*' + (e.due ? ', due ' + A.prettyDay(e.due) : '') + '.' + (e.note ? ' _' + esc(e.note) + '_' : '');
    if (e.kind === 'due') return ':alarm_clock: *' + esc(courseTitle(e.course)) + '* is due ' + (e.days === 1 ? 'tomorrow' : 'in ' + e.days + ' days') + ' (' + plural(e.left, 'lesson') + ' to go).';
    if (e.kind === 'nudge') return ':wave: It has been ' + e.days + ' days since your last lesson. Ten minutes today keeps your plan on track.';
    return '';
  }
  // One direct message for everything new for a person
  function dmMessage(events, opts) {
    const site = opts.site, first = String(opts.name || '').trim().split(/\s+/)[0];
    const lines = events.map(e => lineFor(e, site)).filter(Boolean);
    const due = events.filter(e => e.kind === 'due' || e.kind === 'assigned')[0];
    const go = due ? button('Open ' + courseTitle(due.course), site + 'lesson?course=' + encodeURIComponent(due.course), true) : button('Continue learning', site + 'lms-dashboard', true);
    const text = (first ? 'Hi ' + first + '. ' : '') + lines.join(' ').replace(/[*_]|:[a-z_]+:\s?/g, '').replace(/<[^|>]+\|([^>]+)>/g, '$1');
    return {
      text: text.slice(0, 300),
      blocks: [section((first ? 'Hi ' + esc(first) + ',\n' : '') + lines.join('\n')), go,
        footer(link(opts.settingsUrl, 'Notification settings') + ' · Product Advisory Learning')]
    };
  }

  /* The company channel: celebrations and assignment status in one post */
  function teamEvents(input) {
    // input: { assignments, people: [{ uid, name, shares, courses, newlyFinished: [courseIds] }], state: { status: [keys] }, todayIso }
    const out = [], state = { status: ((input.state && input.state.status) || []).slice() };
    (input.people || []).forEach(p => {
      if (!p.shares) return;
      (p.newlyFinished || []).forEach(c => out.push({ kind: 'celebrate', key: 'celebrate_' + p.uid + '_' + c, name: p.name, course: c }));
    });
    (input.assignments || []).forEach(x => {
      if (!x.due) return;
      const k = x.id + '_' + x.due;
      if (A.daysBetween(input.todayIso, x.due) !== 3 || state.status.indexOf(k) > -1) return;
      const tp = A.teamProgress(x, input.people.map(p => ({ name: p.name, courses: p.courses || {} })), C.LESSON_COUNTS, input.todayIso);
      if (!tp.people) return;
      out.push({ kind: 'status', key: 'status_' + k, course: x.course, due: x.due, finished: tp.finished, people: tp.people });
      state.status.push(k);
    });
    state.status = state.status.slice(-40);
    return { events: out, state: state };
  }
  function channelMessage(events, opts) {
    const site = opts.site, lines = [];
    const cel = events.filter(e => e.kind === 'celebrate');
    if (cel.length) {
      const names = {};
      cel.forEach(e => { (names[e.course] = names[e.course] || []).push(e.name || 'A teammate'); });
      Object.keys(names).forEach(c => lines.push(':tada: ' + esc(listNames(names[c])) + ' finished *' + esc(courseTitle(c)) + '*.'));
    }
    events.filter(e => e.kind === 'status').forEach(e => lines.push(':clipboard: *' + esc(courseTitle(e.course)) + '*: ' + e.finished + ' of ' + e.people + ' have finished. Due ' + A.prettyDay(e.due) + '.'));
    return { text: lines.join(' ').replace(/[*_]|:[a-z_]+:\s?/g, '').slice(0, 300),
      blocks: [section(lines.join('\n')), footer(link(opts.companyUrl, 'Company dashboard') + ' · Product Advisory Learning')] };
  }
  function listNames(a) { return a.length <= 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  // The weekly digest, from NotifyCore.orgReport('weekly')
  function digestMessage(report) {
    const tiles = (report.tiles || []).slice(0, 6).map(t => ({ type: 'mrkdwn', text: '*' + esc(String(t.n)) + '*\n' + esc(t.label) }));
    const blocks = [{ type: 'header', text: { type: 'plain_text', text: (report.orgName || 'Your team') + ': the week in learning' } }];
    if (report.headline) blocks.push(section(esc(report.headline)));
    if (tiles.length) blocks.push({ type: 'section', fields: tiles });
    (report.highlights || []).slice(0, 2).forEach(h => blocks.push(section('• ' + esc(h.text))));
    blocks.push(button('Open the company dashboard', report.url));
    return { text: (report.orgName || 'Your team') + ': the week in learning. ' + (report.headline || ''), blocks: blocks };
  }
  function digestDue(nowMs, offsetMin, lastIso) {
    const p = root.NotifyCore.localParts(nowMs, offsetMin);
    if (p.dow !== 1) return false;
    const today = root.NotifyCore.dateKey(nowMs, offsetMin);
    return lastIso !== today;
  }

  /* ------------------------------------------------------------ connecting */
  // What the "Add to Slack" link asks for
  function authorizeUrl(clientId, redirectUri, state) {
    return 'https://slack.com/oauth/v2/authorize?client_id=' + encodeURIComponent(clientId) + '&scope=' + encodeURIComponent(SCOPES.join(',')) +
      '&redirect_uri=' + encodeURIComponent(redirectUri) + '&state=' + encodeURIComponent(state);
  }
  // The signed "state" travels through Slack and back. body: { k: 'org'|'me', u: uid, o: orgId, t: ms }
  function packState(body) { return JSON.stringify({ k: body.k, u: body.u, o: body.o || '', t: body.t }); }
  function stateOk(body, uid, nowMs) {
    return !!body && (body.k === 'org' || body.k === 'me') && body.u === uid && typeof body.t === 'number' && nowMs - body.t < 15 * 60000 && nowMs - body.t > -60000 &&
      (body.k === 'me' || /^[A-Za-z0-9_-]{4,64}$/.test(body.o));
  }

  root.SlackCore = {
    DM_CHOICES, NUDGE_CHOICES, START_HOUR, END_HOUR, PER_PERSON_DAY, PER_PERSON_DAY_ESSENTIAL, PER_ORG_DM_DAY, PER_ORG_POST_DAY,
    NUDGE_QUIET_DAYS, NUDGE_MAX, SCOPES, ESSENTIAL,
    prefsOf, orgSettings, cleanAdminSettings, allowsDm, inHours, finishedCourses, lastActiveMs, hasOpenWork,
    personEvents, afterSend, pickForPerson, courseTitle, dmMessage, teamEvents, channelMessage, digestMessage, digestDue,
    authorizeUrl, packState, stateOk
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ----- community-core.js ----- */
/* community-core.js: the weekly community prompt. Discussion happens in the company's Slack, never on this site:
   the card (community-ui.js) shows this week's prompt and links out to the Slack thread (or channel), and
   payload() builds the Slack message (its button opens Topics in Learning) the hourly Slack run posts to each company's channel once a week
   (Code.gs section 21, through notify.gs). Pure:
   tests/community-core.test.mjs. Prompts are general product questions, no client or real company details.
   Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var PROMPTS = [
    { area: 'discovery', t: 'What is one assumption about your users you tested this month, and what did you learn?' },
    { area: 'prioritization', t: 'What did your team say no to recently, and how did you explain it?' },
    { area: 'strategy', t: 'If your roadmap lost a third of its items tomorrow, which would you keep and why?' },
    { area: 'execution', t: 'What is the smallest release you shipped that taught you the most?' },
    { area: 'stakeholder', t: 'Share a time a stakeholder changed your mind. What convinced you?' },
    { area: 'aiIndividual', t: 'Where has AI saved you real time at work, and where did you have to check it twice?' },
    { area: 'aiOrg', t: 'What is one guardrail you would set before your team ships an AI feature?' },
    { area: 'discovery', t: 'Which customer conversation surprised you most this quarter?' }
  ];
  /** Week number since a fixed Monday (5 Jan 2026), so every learner sees the same prompt in the same week. */
  function weekIndex(now) {
    var ms = (now instanceof Date ? now : new Date(now || Date.now())).getTime();
    return Math.floor((ms - Date.UTC(2026, 0, 5)) / (7 * 86400000));
  }
  function promptFor(now) { var n = weekIndex(now), i = ((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length; return { week: n, area: PROMPTS[i].area, t: PROMPTS[i].t }; }
  var TEAM = /^[TE][A-Z0-9]{6,20}$/, CHAN = /^[CG][A-Z0-9]{6,20}$/, TS = /^[0-9]{9,11}\.[0-9]{6}$/;
  /** The Slack link: the thread when the script recorded one, else the channel. null without a valid connection. */
  function slackLink(s) {
    if (!s || !TEAM.test(s.teamId || '') || !CHAN.test(s.channelId || '')) return null;
    var base = 'https://app.slack.com/client/' + s.teamId + '/' + s.channelId;
    return TS.test(s.promptThread || '') ? base + '/thread/' + s.channelId + '-' + s.promptThread : base;
  }
  function linkLabel(s) { return s && TS.test(s.promptThread || '') ? 'Join the thread in Slack' : 'Discuss it in Slack'; }
  /** The Slack message for this week's prompt (Block Kit). learnUrl is where the related course lives. habit, when
      given, is this week's micro challenge (HabitCore.slackHabit), added unless the company switched the habit off. */
  function payload(p, learnUrl, habit) {
    var text = 'This week\u2019s product prompt: ' + p.t;
    var blocks = [
      { type: 'section', text: { type: 'mrkdwn', text: '*This week\u2019s product prompt*\n' + p.t } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: 'Reply in this thread. Your answers stay in your Slack workspace.' }] }
    ];
    if (learnUrl && /^https:\/\/assessment\.productadvisory\.co\/[A-Za-z0-9/?=&_.%-]*(#[A-Za-z0-9_-]+)?$/.test(learnUrl)) {
      // links, not buttons: a button press makes Slack call the app, which has no interactivity address
      blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '*<' + learnUrl + '|Open Topics in Learning \u2192>*' } });
    }
    if (habit && habit.t && /^https:\/\/assessment\.productadvisory\.co\/[A-Za-z0-9/?=&_.%-]*(#[A-Za-z0-9_-]+)?$/.test(habit.url || '')) {
      blocks.push({ type: 'divider' });
      blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '*This week\u2019s micro challenge*\n' + habit.t + (habit.body ? '\n' + habit.body : '') + '\n*<' + habit.url + '|Open the challenge \u2192>*' } });
    }
    return { text: text, blocks: blocks, unfurl_links: false };
  }
  /** This week's prompt when it has not been posted yet (lastWeek is the week last posted), else null. */
  function promptDue(now, lastWeek) { var p = promptFor(now); return p.week >= 0 && p.week !== Number(lastWeek) ? p : null; }
  /** The thread to remember after a post: Slack's ts for the message, or null when it is not one. */
  function threadOf(reply) { return reply && reply.ok && TS.test(String(reply.ts || '')) ? String(reply.ts) : null; }
  root.CommunityCore = { PROMPTS: PROMPTS, weekIndex: weekIndex, promptFor: promptFor, slackLink: slackLink, linkLabel: linkLabel, payload: payload, promptDue: promptDue, threadOf: threadOf };
})(typeof window !== 'undefined' ? window : globalThis);

/* ----- habit-core.js ----- */
/* habit-core.js: the Weekly Product Habit Loop. Every Monday a small challenge tied to a tool, an article or an AI
   Plugin Pack; a Complete button keeps a personal streak, and a company admin sees how many on the team completed it.
   Pure, no DOM: habit-ui.js draws the card on Home, the Slack run (Code.gs section 21, through notify.gs) adds the
   week's challenge to the weekly Slack message, and tests/habit-core.test.mjs checks it.

   Weeks are CommunityCore's: counted from Monday 5 January 2026 (UTC), so everyone sees the same challenge in the same
   week and it changes on Monday. Completion is stored as { <week>: <ISO time> } on the learner's own progress record
   (progress/{uid}.habits); the team count is one empty entry per person (orgHabits/{orgId}/weeks/{week}/done/{uid}).
   Nothing a person types is stored or sent. Visible words use no hyphens or dashes. */
(function (root) {
  'use strict';
  var EPOCH = Date.UTC(2026, 0, 5), WEEK = 7 * 86400000;
  var MAX_WEEKS = 60;   // completions kept on the progress record

  var CHALLENGES = [
    { id: 'score_three', kind: 'tool', title: 'Score three features before Friday', body: 'Open the Feature Prioritization Scorecard and score three things on your list. Share the top one with your team.', url: '/my-tools?new=scorecard', label: 'Open the Scorecard' },
    { id: 'one_assumption', kind: 'article', title: 'Name one risky assumption', body: 'Read the lesson on problem statements, then write down the one assumption about your users you are least sure of.', url: '/lesson?course=discovery-novice&lesson=1', label: 'Read the lesson' },
    { id: 'ai_prd_pass', kind: 'pack', title: 'Run one AI PRD check', body: 'Download the AI PRD and Guardrail Builder and run its risk check on one feature you are planning.', url: '/templates#pack_ai_prd', label: 'Get the pack' },
    { id: 'kpi_link', kind: 'tool', title: 'Tie one initiative to a KPI', body: 'Use the Organizational Impact Score on one initiative and note the KPI it moves most.', url: '/my-tools?new=impact', label: 'Open the Impact Score' },
    { id: 'say_no', kind: 'article', title: 'Say no with a reason', body: 'Read the lesson on saying no, then write a two line note for one request you will not take on this quarter.', url: '/lesson?course=prioritization-novice&lesson=5', label: 'Read the lesson' },
    { id: 'ai_ready', kind: 'tool', title: 'Check your AI readiness', body: 'Run the AI Readiness Checklist for your team and pick the one gap to close this month.', url: '/my-tools?new=ready', label: 'Open the checklist' },
    { id: 'feedback_themes', kind: 'pack', title: 'Find three feedback themes', body: 'Use the Clinical and Customer Feedback Intelligence pack on last month\u2019s feedback and name the top three themes.', url: '/templates#pack_feedback_intel', label: 'Get the pack' },
    { id: 'launch_check', kind: 'tool', title: 'Check your next launch', body: 'Open the launch readiness checklist for your next release and close one open item today.', url: '/my-tools?new=templates&pick=launch-readiness-checklist', label: 'Open the checklist' }
  ];

  function weekIndex(now) {
    var ms = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
    return Math.floor((ms - EPOCH) / WEEK);
  }
  function weekStart(week) { return new Date(EPOCH + week * WEEK).toISOString().slice(0, 10); }
  /** This week's challenge: { week, id, kind, title, body, url, label, starts }. */
  function challengeFor(now) {
    var w = weekIndex(now), c = CHALLENGES[((w % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length];
    return { week: w, id: c.id, kind: c.kind, title: c.title, body: c.body, url: c.url, label: c.label, starts: weekStart(w) };
  }

  /** The completions map, cleaned: only whole week numbers with an ISO time, newest MAX_WEEKS kept. */
  function clean(habits) {
    var out = {};
    if (!habits || typeof habits !== 'object') return out;
    Object.keys(habits).filter(function (k) { return /^\d{1,4}$/.test(k) && typeof habits[k] === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(habits[k]); })
      .map(Number).sort(function (a, b) { return b - a; }).slice(0, MAX_WEEKS)
      .forEach(function (k) { out[k] = habits[k].slice(0, 30); });
    return out;
  }
  function isDone(habits, week) { return Object.prototype.hasOwnProperty.call(clean(habits), String(week)); }
  /** The patch to merge into progress/{uid} when this week is completed (or null if it already is). */
  function complete(habits, now) {
    var w = weekIndex(now);
    if (w < 0 || isDone(habits, w)) return null;
    var h = {}; h[w] = new Date(now instanceof Date ? now.getTime() : now || Date.now()).toISOString();
    return { habits: h };
  }
  /** Weeks in a row completed, ending this week, or last week while this week is still open. */
  function streak(habits, now) {
    var h = clean(habits), w = weekIndex(now), n = 0;
    if (!h[w]) w -= 1;
    while (w >= 0 && h[w]) { n++; w--; }
    return n;
  }
  /** The card's state: { challenge, done, streak, total }. */
  function state(habits, now) {
    var c = challengeFor(now), h = clean(habits);
    return { challenge: c, done: !!h[c.week], streak: streak(h, now), total: Object.keys(h).length };
  }
  /** The team line for an admin: count is how many completed this week, of size people. */
  function teamLine(count, size) {
    var c = Math.max(0, count | 0), s = Math.max(0, size | 0);
    if (!c) return 'No one on your team has completed this week\u2019s challenge yet.';
    if (s) return c + ' of ' + s + ' people on your team ' + (c === 1 ? 'has' : 'have') + ' completed this week\u2019s challenge.';
    return c + (c === 1 ? ' person on your team has' : ' people on your team have') + ' completed this week\u2019s challenge.';
  }
  function streakLine(n) { return n ? n + (n === 1 ? ' week' : ' weeks') + ' in a row' : 'Start a streak this week'; }

  /** The Slack block for this week's challenge, added to the weekly prompt message (CommunityCore.payload). */
  function slackHabit(now, site) {
    var c = challengeFor(now), base = /^https:\/\/assessment\.productadvisory\.co\/$/.test(site || '') ? site : 'https://assessment.productadvisory.co/';
    return { t: c.title, body: c.body, url: base + 'lms-dashboard#weeklyHabit' };
  }

  var TEXT = {
    eyebrow: 'Monday micro challenge',
    complete: 'Mark it complete',
    completed: 'Completed this week',
    undoNote: 'Nice work. A new challenge arrives on Monday.',
    signIn: 'Sign in to keep a streak.',
    kind: { tool: 'Tool', article: 'Lesson', pack: 'AI Plugin Pack' }
  };

  var api = { CHALLENGES: CHALLENGES, EPOCH: EPOCH, MAX_WEEKS: MAX_WEEKS, TEXT: TEXT, weekIndex: weekIndex, weekStart: weekStart, challengeFor: challengeFor,
    clean: clean, isDone: isDone, complete: complete, streak: streak, state: state, teamLine: teamLine, streakLine: streakLine, slackHabit: slackHabit };
  root.HabitCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
