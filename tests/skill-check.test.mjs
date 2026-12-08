// Tests for skill-check.js (the Skill Check question set, follow-ups and results logic).
// Run:  node --experimental-default-type=module tests/skill-check.test.mjs
import '../skill-check.js';

const S = globalThis.SkillCheck;
let pass = 0, fail = 0;
function t(label, ok, extra){
  if (ok){ pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); }
}
const J = (v) => JSON.stringify(v);
// answers by points wanted: { id: points } -> { id: optionIndex }
const by = (want) => { const a = {}; Object.keys(want).forEach(id => { const q = S.QUESTIONS.find(x => x.id === id); a[id] = want[id] === 'ns' ? q.options.findIndex(o => o.notSure) : q.options.findIndex(o => o.points === want[id] && !o.notSure); }); return a; };
const all = (p) => { const w = {}; S.QUESTIONS.forEach(q => { w[q.id] = p; }); return w; };

t('the question set is versioned', S.QUESTION_SET_VERSION === '2026-12' && S.LEGACY_VERSION === 'v1');
t('3 profile questions, then 14 questions, 2 in each of 7 areas', S.PROFILE.length === 3 && S.QUESTIONS.length === 14 && S.CAT_ORDER.length === 7 && S.CAT_ORDER.every(c => S.QUESTIONS.filter(q => q.cat === c).length === 2));
t('the areas are the existing area keys, in order', J(S.CAT_ORDER) === J(['discovery', 'strategy', 'prioritization', 'execution', 'stakeholder', 'aiIndividual', 'aiOrg']));
t('every question has ids, wording, 0 to 3 points and two reaction lines', S.QUESTIONS.every(q => q.id && q.short && q.text && q.react.length === 2 && q.options.every(o => o.points >= 0 && o.points <= 3)));
t('"Not sure" is offered on exactly four questions and scores 0', J(S.QUESTIONS.filter(q => q.options.some(o => o.notSure)).map(q => q.id)) === J(['s1', 'p2', 'e2', 'o1']) && S.QUESTIONS.every(q => q.options.filter(o => o.notSure).every(o => o.points === 0)));
t('the RICE and evals questions explain themselves', /RICE/.test(S.QUESTIONS.find(q => q.id === 'p1').help) && /evals/.test(S.QUESTIONS.find(q => q.id === 'a2').help) && S.QUESTIONS.filter(q => q.help).length === 2);
t('no question has more than 5 answers (number keys 1 to 5)', S.QUESTIONS.every(q => q.options.length <= 5) && S.PROFILE.every(p => p.options.length <= 5));
t('profile reactions never promise benchmarks (small bands show none)', S.PROFILE.every(p => !/benchmark|similar companies|compare/i.test(p.react)));

// scoring
const top = S.score(by(all(3)));
t('all best answers: 100% everywhere', Math.round(top.overallPct) === 100 && top.overallTotal === 42 && top.overallMax === 42 && S.CAT_ORDER.every(c => top.catPct[c] === 100));
const mixed = S.score(by(Object.assign(all(0), { d1: 3, d2: 2 })));
t('an area is its two answers out of 6', Math.round(mixed.catPct.discovery) === 83 && mixed.catPct.strategy === 0 && mixed.overallTotal === 5);
const ns = by(Object.assign(all(2), { s1: 'ns', o1: 'ns' }));
t('"Not sure" scores 0', S.score(ns).catTotals.strategy === 2 && S.score(ns).catTotals.aiOrg === 2);
t('and is flagged', J(S.notSureIds(ns)) === J(['s1', 'o1']) && S.isNotSure('s1', ns) && !S.isNotSure('s2', ns));
t('an unanswered question scores 0, not an error', S.score({}).overallTotal === 0);

// reactions
t('Compass reacts to a low answer', S.reaction('d1', 3) === S.QUESTIONS[0].react[0]);
t('and to a high one', S.reaction('d1', 0) === S.QUESTIONS[0].react[1]);
t('and to "Not sure"', S.reaction('s1', 4) === S.LINES.notSure);
t('and to a profile answer', S.reaction('role', 0) === S.PROFILE[0].react);

// follow-ups
const fP2 = by({ s1: 2, s2: 2, p2: 1 });
t('strategy average 2+ and requests declined 1 or less: the follow-up after "requests declined"', (S.followUpAfter('p2', fP2, {}) || {}).id === 'p2');
t('not when the strategy average is under 2', S.followUpAfter('p2', by({ s1: 2, s2: 1, p2: 0 }), {}) === null);
t('not when requests were declined', S.followUpAfter('p2', by({ s1: 3, s2: 3, p2: 2 }), {}) === null);
t('"Not sure" on requests declined counts as 0, so it asks', (S.followUpAfter('p2', by({ s1: 3, s2: 3, p2: 'ns' }), {}) || {}).id === 'p2');
t('roadmap 2+ and last launch 1 or less: the follow-up after "last launch"', (S.followUpAfter('e2', by({ s2: 2, e2: 0 }), {}) || {}).id === 'e2' && S.followUpAfter('e2', by({ s2: 1, e2: 0 }), {}) === null);
t('AI use 2+ and AI guidance 1 or less: the follow-up after "AI guidance"', (S.followUpAfter('o1', by({ a1: 3, o1: 1 }), {}) || {}).id === 'o1' && S.followUpAfter('o1', by({ a1: 1, o1: 0 }), {}) === null);
t('each follow-up is asked once', S.followUpAfter('p2', fP2, { p2: { skipped: true } }) === null);
t('no follow-up after other questions', S.followUpAfter('s1', fP2, {}) === null);
const f = S.FOLLOW_UPS[0];
t('a tapped reply is saved with the question', J(S.cleanFollowUp(f, 0, '')) === J({ ask: f.ask, choice: 'Leadership overrides it' }));
t('own words are trimmed and capped at 500 characters', S.cleanFollowUp(f, null, '  a   b ').text === 'a b' && S.cleanFollowUp(f, null, 'x'.repeat(900)).text.length === 500);
t('skipping is saved as skipped', J(S.cleanFollowUp(f, null, '   ')) === J({ ask: f.ask, skipped: true }));
t('a reply that does not exist is ignored', J(S.cleanFollowUp(f, 9, '')) === J({ ask: f.ask, skipped: true }));

// watch-outs
const w1 = S.watchOuts(fP2, { p2: { choice: 'Leadership overrides it' } });
t('the strategy contradiction is a watch-out, quoting the follow-up reply', w1[0].id === 'strategyNo' && /You said: "Leadership overrides it"/.test(w1[0].text), J(w1));
t('"Something else" is not quoted', !/You said/.test(S.watchOuts(fP2, { p2: { choice: 'Something else' } })[0].text));
const w2 = S.watchOuts(by(Object.assign(all(2), { a1: 3, o1: 0 })), { o1: { choice: 'Often' } });
t('AI ahead of guidance mentions data use when they said so', w2[0].id === 'aiAhead' && /often use customer or company data/.test(w2[0].text), J(w2));
t('blind spots list each "Not sure"', /strategy or your company's AI guidance/.test(S.watchOuts(ns).find(w => w.id === 'blindSpots').text));
t('weak discovery is a watch-out', S.watchOuts(by(Object.assign(all(2), { d1: 1, d2: 0 }))).some(w => w.id === 'requestsNotEvidence'));
t('no patterns: one "No conflicts found"', J(S.watchOuts(by(all(3))).map(w => w.id)) === J(['none']));
const many = S.watchOuts(by(Object.assign(all(0), { s1: 3, s2: 3, a1: 3, o1: 'ns' })));
t('at most 3', many.length === 3 && J(many.map(w => w.id)) === J(['strategyNo', 'outcomesUnseen', 'aiAhead']), J(many.map(w => w.id)));

// first step and plan
const cp = { discovery: 50, strategy: 17, prioritization: 33, execution: 100, stakeholder: 50, aiIndividual: 17, aiOrg: 67 };
t('the first step comes from the lowest area (ties keep the area order)', S.firstStep(cp).area === 'strategy' && S.firstStep(cp).text === S.FIRST_STEPS.strategy);
const pl = S.plan(cp);
t('the 30/60/90 plan pairs the two lowest areas', pl.length === 3 && J(pl.map(x => x.days)) === J([30, 60, 90]) && pl[0].steps[0] === S.PLAN_STEPS.strategy[0] && pl[2].steps[1] === S.PLAN_STEPS.aiIndividual[2]);

// benchmarks
const table = { '50 to 250': { n: 29, overallPct: 50 }, 'Under 50': { n: 30, overallPct: 48 } };
t('benchmarks are on; switched off, nothing shows', S.SHOW_BENCHMARKS === true && S.benchmarkFor('Under 50', table, { show: false }) === null && S.benchmarkFor('Under 50', table).n === 30);
t('switched on, a band needs at least 30 results', S.benchmarkFor('Under 50', table, { show: true }).n === 30 && S.benchmarkFor('50 to 250', table, { show: true }) === null);

// versions and saved progress
t('a result without a version is v1', S.versionOf({ overallPct: 50 }) === 'v1' && S.versionOf({ questionSetVersion: '2026-12' }) === '2026-12' && S.versionOf(null) === 'v1');
const saved = { v: '2026-12', step: 5, far: 7, answers: { d1: 0, d2: 9, zz: 1 }, profile: { role: 1, companySize: 'x' }, followUps: { p2: { skipped: true }, bad: 1 } };
const back = S.readProgress(saved);
t('saved progress comes back cleaned', back && back.step === 5 && back.far === 7 && J(back.answers) === J({ d1: 0 }) && J(back.profile) === J({ role: 1 }) && J(Object.keys(back.followUps)) === J(['p2']), J(back));
t('progress from another version is not reused', S.readProgress(Object.assign({}, saved, { v: 'v1' })) === null && S.readProgress({ answers: [0, 1], current: 2 }) === null);
t('nothing answered: nothing to resume', S.readProgress({ v: '2026-12', step: 0, answers: {}, profile: {} }) === null);
t('an impossible step is not trusted', S.readProgress(Object.assign({}, saved, { step: 17 })) === null);


// advice for a saved result (the dashboard)
{
  const a = by(Object.assign(all(2), { s1: 3, s2: 3, p2: 0, d1: 3 }));
  const sc = S.score(a);
  const saved = { questionSetVersion: '2026-12', categoryPct: {}, followUps: { p2: { ask: 'x', choice: 'Leadership overrides it' }, e2: null, o1: null },
    answers: S.QUESTIONS.map((q, i) => ({ n: i + 1, cat: q.cat, question: q.text, answer: q.options[a[q.id]].text, points: q.options[a[q.id]].points })) };
  S.CAT_ORDER.forEach(k => { saved.categoryPct[k] = Math.round(sc.catPct[k]); });
  const adv = S.adviceFromResult(saved);
  t('a saved result gives the same first step, watch-outs and plan as the results page', adv && adv.firstStep.area === S.firstStep(sc.catPct).area && J(adv.watchOuts) === J(S.watchOuts(a, { p2: saved.followUps.p2 })) && J(adv.plan) === J(S.plan(sc.catPct)), J(adv));
  t('and names the two lowest areas', adv.lowest.length === 2 && adv.lowest[0] === 'prioritization');
  t('a result from the earlier question set gives no advice', S.adviceFromResult(Object.assign({}, saved, { questionSetVersion: undefined })) === null);
  t('nor does one without area scores', S.adviceFromResult({ questionSetVersion: '2026-12' }) === null && S.adviceFromResult(null) === null);
  const partial = S.adviceFromResult(Object.assign({}, saved, { answers: [{ n: 1, answer: 'Something else entirely' }, { n: 99, answer: 'x' }] }));
  t('without every answer: a first step and plan, but no watch-outs guessed', partial.watchOuts.length === 0 && partial.plan.length === 3 && !!partial.firstStep.text);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
