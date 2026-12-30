/* The Assistant: Compass's grounded mode. It answers only from what this site holds (the lesson guides in
   ask-index.js, the case studies in case-index.js and the toolkits in ArtifactCore), with a numbered source for every
   line, and says so plainly when nothing local matches. No network: the answer is put together on the device, so a
   question asked here never leaves it. Tested in tests/assistant-core.test.mjs; compass-ui.js draws it.

   Three starters follow the learning flow:
     next   Next best artifact from my assessment scores   (ArtifactCore.pick on the last scores on this device)
     bias   Spot the product bias                           (a passage about bias or assumptions, as a drill)
     trade  Trade off drill                                 (a scenario from a case study, or a trade off passage)
   An answer is { r: 'a', t, cited: [n], src: [{ t, u }], local: true }, the shape compass-ui.js draws. */
(function (root) {
  'use strict';
  var C = root.CompassCore, A = root.ArtifactCore;

  var STARTERS = [
    { id: 'next', label: 'Next best artifact from my assessment scores' },
    { id: 'bias', label: 'Spot the product bias' },
    { id: 'trade', label: 'Trade off drill' }
  ];
  var MIN_SCORE = 2.2;     // below this, a match is too thin to answer from
  var SENTENCE = /[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g;

  function label(s) { return A ? A.label(s) : String(s || ''); }
  function lessonUrl(u) { return C ? C.cleanUrl(u) : u; }

  // Everything the Assistant may answer from, as one list of passages: { kind, t, u, x }.
  function corpus(ask, cases) {
    var out = [];
    (ask || []).forEach(function (p) { out.push({ kind: /^framework/.test(p.u) ? 'Guide' : 'Lesson', t: label(p.t), u: lessonUrl(p.u), x: String(p.x || '') }); });
    (cases || []).forEach(function (c) { out.push({ kind: 'Case study', t: label(c.t), u: lessonUrl(c.u), x: String(c.x || ''), c: c }); });
    if (A) Object.keys(A.ARTIFACTS).forEach(function (id) { var a = A.ARTIFACTS[id]; out.push({ kind: a.kind, t: a.name, u: a.url, x: a.name + '. ' + a.blurb, id: id }); });
    return out;
  }

  // Ranked matches with their scores (CompassCore.retrieve's weighting, but the score is kept for the fallback).
  function rank(list, q) {
    var qs = C.terms(q).filter(function (w, i, a) { return a.indexOf(w) === i; });
    if (!qs.length) return [];
    var df = {}, docs = list.map(function (p) {
      var tf = {}, tt = {};
      C.terms(p.x).forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
      C.terms(p.t).forEach(function (w) { tt[w] = 1; });
      Object.keys(tf).concat(Object.keys(tt)).forEach(function (w, i, a) { if (a.indexOf(w) === i) df[w] = (df[w] || 0) + 1; });
      return { tf: tf, tt: tt };
    });
    var n = list.length || 1, out = [];
    list.forEach(function (p, i) {
      var d = docs[i], s = 0, hits = 0;
      qs.forEach(function (w) {
        var idf = Math.log(1 + n / (1 + (df[w] || 0)));
        if (d.tf[w] || d.tt[w]) hits++;
        if (d.tf[w]) s += idf * (1 + Math.log(d.tf[w]));
        if (d.tt[w]) s += idf * 1.5;
      });
      if (s > 0) out.push({ p: p, s: s * (0.5 + 0.5 * hits / qs.length) });
    });
    return out.sort(function (a, b) { return b.s - a.s; });
  }

  // The sentence or two of a passage that answer the question best, in passage order.
  function excerpt(x, q, max) {
    max = max || 260;
    var qs = C.terms(q), ss = (String(x).match(SENTENCE) || []).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!ss.length) return '';
    var best = 0, bestS = -1;
    ss.forEach(function (s, i) { var ts = C.terms(s), h = 0; qs.forEach(function (w) { if (ts.indexOf(w) > -1) h++; }); if (h > bestS) { bestS = h; best = i; } });
    var out = ss[best].replace(/^(Answer|Quick check):\s*/, '');
    if (out.length < max * 0.6 && ss[best + 1]) out += ' ' + ss[best + 1];
    return out.length > max ? out.slice(0, max).replace(/\s\S*$/, '') + '…' : out;
  }

  function answer(lines, src, extra) {
    var cited = [];
    lines.forEach(function (ln) { var m = ln.match(/\[(\d)\]/g); (m || []).forEach(function (c) { var n = +c.slice(1, -1); if (cited.indexOf(n) < 0) cited.push(n); }); });
    return Object.assign({ r: 'a', t: lines.join('\n'), cited: cited, src: src, local: true }, extra || {});
  }
  function srcOf(p) { return { t: p.kind + ': ' + p.t, u: p.u }; }

  var FALLBACK = 'Nothing in the local guides, toolkits or case studies matches that yet.';
  function fallback(q) {
    return answer([FALLBACK, 'Try fewer or different words, or Reset conversation to see the starters again. To ask Compass instead, switch off Local sources only.'], [], { fallback: true });
  }

  // A typed question, answered from the local passages only (at most three sources, one per page).
  function ask(q, data) {
    var list = corpus(data.ask, data.cases), ranked = rank(list, q), seen = {}, top = [];
    for (var i = 0; i < ranked.length && top.length < 3; i++) {
      var r = ranked[i];
      if (r.s < MIN_SCORE) break;
      if (seen[r.p.u]) continue;
      seen[r.p.u] = 1; top.push(r.p);
    }
    if (!top.length) return fallback(q);
    var lines = ['From the local guides, toolkits and case studies:'];
    top.forEach(function (p, n) { lines.push('- ' + excerpt(p.x, q) + ' [' + (n + 1) + ']'); });
    return answer(lines, top.map(srcOf));
  }

  // Starter 1: the next best artifact from the last assessment scores on this device.
  function nextArtifact(scores, done) {
    var p = A && scores ? A.pick(scores.pct, done) : null;
    if (!p) {
      return answer(['I need your skill check scores first. Take the skill check (about 4 minutes) and I will pair your biggest gap with one toolkit [1].'],
        [{ t: 'Guide: The skill check', u: '/' }], { fallback: true });
    }
    var a = p.artifact, lines = [p.why + ' [1]'];
    lines.push('- What it is: ' + a.blurb + ' [1]');
    lines.push('- Where your score comes from: your latest skill check' + (scores.at ? ', ' + scores.at.slice(0, 10) : '') + '. Retake it any time to update this [2].');
    if (p.allDone) lines.push('You have finished the artifact for every area. Revisit it for your next release, or retake the skill check.');
    else if (p.done) lines.push('You marked this one done. Open it again to update it for your next release.');
    return answer(lines, [{ t: a.kind + ': ' + a.name, u: a.url }, { t: 'Guide: The skill check', u: '/' }], { artifact: p.id });
  }

  var BIAS_Q = 'bias assumption assume opinion evidence loudest confirm validate believe';
  // Starter 2: a passage about bias or untested assumptions, as a short drill. n picks which one (it rotates).
  function biasDrill(data, n) {
    var list = corpus(data.ask, data.cases).filter(function (p) { return p.kind !== 'Toolkit' && p.kind !== 'Template' && p.kind !== 'Kit'; });
    var hits = rank(list, BIAS_Q).filter(function (r) { return r.s >= MIN_SCORE; }), uniq = [], seen = {};
    // passages that name bias outright come first, then those about untested assumptions
    hits.sort(function (x, y) { return (/\bbias/i.test(y.p.x) ? 1 : 0) - (/\bbias/i.test(x.p.x) ? 1 : 0) || y.s - x.s; });
    hits.forEach(function (r) { if (!seen[r.p.u]) { seen[r.p.u] = 1; uniq.push(r.p); } });
    if (!uniq.length) return fallback('bias');
    var p = uniq[(n || 0) % Math.min(uniq.length, 6)];
    return answer(['Spot the product bias. Read this from the ' + p.kind.toLowerCase() + ' ' + p.t + ':', '- ' + excerpt(p.x, /\bbias/i.test(p.x) ? 'bias' : BIAS_Q, 320) + ' [1]',
      'Which belief here has not been tested yet, and what evidence would change your mind? Open the source to check your read against the lesson [1].'], [srcOf(p)]);
  }

  // Starter 3: a scenario from a case study with its choices; or, with none, a trade off passage. n rotates.
  function tradeDrill(data, n) {
    var sc = (data.cases || []).filter(function (c) { return c.k === 'scenario' && c.q && c.ch && c.ch.length; });
    if (sc.length) {
      var c = sc[(n || 0) % sc.length], p = { kind: 'Case study', t: label(c.t), u: lessonUrl(c.u) };
      var lines = ['Trade off drill: ' + p.t + '.', c.setup + ' [1]', c.q, ''].filter(function (x, i) { return x || i < 3; });
      c.ch.forEach(function (ch, i) { lines.push('- Option ' + String.fromCharCode(65 + i) + ': ' + ch.l); });
      lines.push('Pick one and name what you give up with it. Then open the case study to see how each choice plays out [1].');
      return answer(lines.filter(Boolean), [srcOf(p)], { drill: { u: p.u, best: c.ch.map(function (ch) { return ch.v; }).indexOf('best') } });
    }
    var hits = rank(corpus(data.ask, []), 'trade off tradeoff give up instead cost').filter(function (r) { return r.s >= MIN_SCORE; });
    if (!hits.length) return fallback('trade off');
    var q = hits[(n || 0) % Math.min(hits.length, 6)].p;
    return answer(['Trade off drill from ' + q.t + ':', '- ' + excerpt(q.x, 'trade off', 320) + ' [1]', 'What would you give up to get this, and how would you explain the choice to your team? [1]'], [srcOf(q)]);
  }

  function starter(id, data, n) {
    if (id === 'next') return nextArtifact(data.scores, data.done);
    if (id === 'bias') return biasDrill(data, n);
    if (id === 'trade') return tradeDrill(data, n);
    return fallback('');
  }

  root.AssistantCore = { STARTERS: STARTERS, MIN_SCORE: MIN_SCORE, FALLBACK: FALLBACK, corpus: corpus, rank: rank, excerpt: excerpt, ask: ask, fallback: fallback,
    nextArtifact: nextArtifact, biasDrill: biasDrill, tradeDrill: tradeDrill, starter: starter };
})(typeof window !== 'undefined' ? window : globalThis);
