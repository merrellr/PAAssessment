// Stands in for www's pm-kits-core.js in the Complete Course tests (course-seed.js and review-seed.js point here).
// An artifact's data is base64url JSON { kit, title, scores, checks }; the rubric is those four scores.
(function(){
  const LABELS = ['First criterion', 'Second criterion', 'Third criterion', 'Decision with a say no rationale'];
  const KITS = {};
  ['rice', 'moscow', 'kano', 'aarrr', 'jtbd', 'swot'].forEach(k => { KITS[k] = { rubric: LABELS.map((l, i) => ({ id: 'c' + i, label: l, tip: 'Fake tip ' + (i + 1) + '.' })) }; });
  const unb64 = (t) => atob(String(t).replace(/-/g, '+').replace(/_/g, '/'));
  window.PMKitsCore = {
    KITS,
    decode: (kit, data) => { try { const o = JSON.parse(unb64(data)); return o && o.kit === kit ? o : null; } catch (e) { return null; } },
    rubric: (s) => { const rows = LABELS.map((l, i) => ({ id: 'c' + i, label: l, tip: 'Fake tip ' + (i + 1) + '.', score: s.scores[i] })); const total = s.scores.reduce((a, n) => a + n, 0);
      return { rows, total, max: 8, level: total >= 7 ? 'Strong' : total >= 4 ? 'Solid' : 'Draft' }; },
    checks: (s) => (s.checks || []).map(text => ({ level: 'warn', text })),
    summary: (s) => 'Fake summary of ' + s.title,
    toMarkdown: (s) => '# ' + s.title + '\n\nFake artifact.'
  };
})();
