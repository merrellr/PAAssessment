// cv-core.js: evidence from a CV or LinkedIn profile for "My shape" (a paid feature, shown to everyone).
// The file is read in the browser; only cleaned text is sent to the Apps Script (action "cvEvidence"), which asks
// the AI which of the 28 competencies (competencies-core.js) the CV shows, at what level, with a short quote.
// What is kept, in the person's own progress/{uid}.cvEvidence:
//   { at, source: 'cv'|'linkedin', levels: { key: 1..4 }, quotes: { key: 'from the CV' }, summary, share: true|false }
// The file and the full text are never kept. A CV is what someone says about themselves, so in the shape it counts
// as one piece of "stated experience" per competency, below practice (shape-core.js). share: their company's
// admins see it (on by default for company members; they can turn it off).
// No DOM. Tests: tests/cv-core.test.mjs.
(function (root) {
  'use strict';

  const MAX_TEXT = 12000, QUOTE_MAX = 200, SUMMARY_MAX = 400, MIN_TEXT = 200;
  const PER_MONTH = 3;

  /* Takes out what identifies or reaches the person before anything leaves the browser: emails, web addresses,
     phone numbers, long numbers (cards, ids) and street addresses. Names are left: a CV's name is usually its first
     line, which is dropped when it is short. */
  function scrub(text) {
    let t = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    const lines = t.split('\n').map(l => l.trim());
    while (lines.length && (!lines[0] || lines[0].split(/\s+/).length <= 4)) lines.shift();   // the name / heading line(s)
    t = lines.join('\n')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
      .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]')
      .replace(/\b(?:linkedin|github)\.com\/\S*/gi, '[link]')
      .replace(/\b(?:\d[ -]?){13,19}\b/g, '[number]')
      .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[number]')
      .replace(/\+?\(?\d[\d ().-]{7,}\d/g, '[phone]')
      .replace(/\b\d{1,5}\s+(?:[A-Z][a-z]+\s){1,3}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Way|Court|Ct)\b\.?/g, '[address]')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return t.slice(0, MAX_TEXT);
  }

  // Whether the text looks long enough to read anything from.
  function enough(text) { return String(text || '').replace(/\s+/g, ' ').trim().length >= MIN_TEXT; }

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /* The answer, checked: known competencies only, whole levels 1 to 4, and a quote only when it really is in the
     text that was sent (so nothing invented is shown as the person's words). keys: the 28 competency keys. */
  function clean(raw, keys, sentText, source, nowIso) {
    const known = {}; (keys || []).forEach(k => { known[k] = true; });
    const levels = {}, quotes = {};
    const hay = norm(sentText);
    const items = raw && Array.isArray(raw.items) ? raw.items : [];
    items.slice(0, 40).forEach(it => {
      if (!it || !known[it.key] || levels[it.key]) return;
      const lv = Math.round(Number(it.level));
      if (!(lv >= 1 && lv <= 4)) return;
      levels[it.key] = lv;
      const q = String(it.quote || '').replace(/\s+/g, ' ').trim().slice(0, QUOTE_MAX);
      if (q && norm(q).length >= 12 && hay.indexOf(norm(q)) > -1) quotes[it.key] = q;
    });
    if (!Object.keys(levels).length) return null;
    return {
      at: String(nowIso || new Date().toISOString()).slice(0, 40),
      source: source === 'linkedin' ? 'linkedin' : 'cv',
      levels: levels, quotes: quotes,
      summary: String((raw && raw.summary) || '').replace(/\s+/g, ' ').trim().slice(0, SUMMARY_MAX)
    };
  }

  // A saved record, checked before it is used (the shape and the page trust only this).
  function read(rec, keys) {
    if (!rec || typeof rec !== 'object' || !rec.levels || typeof rec.levels !== 'object') return null;
    const known = {}; (keys || []).forEach(k => { known[k] = true; });
    const levels = {}, quotes = {};
    Object.keys(rec.levels).forEach(k => { const v = Number(rec.levels[k]); if (known[k] && v >= 1 && v <= 4) levels[k] = Math.round(v); });
    if (!Object.keys(levels).length) return null;
    Object.keys(rec.quotes || {}).forEach(k => { if (levels[k]) quotes[k] = String(rec.quotes[k]).slice(0, QUOTE_MAX); });
    return { at: String(rec.at || ''), source: rec.source === 'linkedin' ? 'linkedin' : 'cv', levels: levels, quotes: quotes,
      summary: String(rec.summary || '').slice(0, SUMMARY_MAX), share: rec.share !== false };
  }

  // For the shape: { key: level } (empty when there is no record, or nothing usable in it).
  function shapeInput(rec, keys) { const r = read(rec, keys); return r ? r.levels : {}; }

  // What the company may see (the person's choice): the levels and quotes, or null when they turned it off.
  function forCompany(rec, keys) {
    const r = read(rec, keys);
    if (!r || !r.share) return null;
    return { at: r.at, source: r.source, levels: r.levels, quotes: r.quotes };
  }

  root.CvCore = { MAX_TEXT, QUOTE_MAX, SUMMARY_MAX, MIN_TEXT, PER_MONTH, scrub, enough, clean, read, shapeInput, forCompany };
})(typeof globalThis !== 'undefined' ? globalThis : window);
