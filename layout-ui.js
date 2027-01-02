/* layout-ui.js: people arrange their own Home cards and My Learning tabs.
   "Arrange Home" and "Arrange tabs" open a panel that lists the cards (Home's main column and side column) or the six
   tabs. Each one moves by dragging its handle (mouse or touch) or with Move up and Move down (keyboard and screen
   readers), and the page reorders behind the panel as it happens. Reset puts the default order back.
   The order saves on this device at once (localStorage) and to the account when the dashboard connects
   (progress/{uid}.layout, via PALayout.connect). Only card and tab names are saved. Visible words use no dashes. */
(function (win, doc) {
  'use strict';
  if (!win || !doc) return;
  var KEY = 'pa_layout_v1';
  var GROUPS = {
    home: { title: 'Arrange Home', regions: [
      { id: 'home_main', label: 'Main column', box: '.home-main', skip: ['welcomeCard'] },
      { id: 'home_side', label: 'Side column', box: '.home-side' }
    ] },
    tabs: { title: 'Arrange My Learning tabs', regions: [{ id: 'tabs', label: 'Tabs, left to right', box: '.cc-tabs', item: '[data-ltab]' }] }
  };
  var NAMES = {
    coachHome: 'Up next', assignedHome: 'Assigned to you', homePlan: 'Your study plan', homeLoop: 'Ways in', homeSteps: 'Resume and next course',
    growthPanel: 'Your growth', skillAdvice: 'Skill advice', weeklyHabit: 'This week\u2019s habit', communityPrompt: 'Community prompt',
    spacedReviewCard: 'Quick refresher', badgeTile: 'Badges', homeTools: 'My Toolkits', builderHome: 'Builder Path', courseHome: 'Complete Course', homeNotes: 'Notes', homeReadiness: 'Readiness', targetTile: 'Role targets'
  };
  var defaults = {}, saveRemote = null, timer = null, dlg = null, openGroup = null;

  var keyOf = function (el) { return el.getAttribute('data-ltab') || el.id || ''; };
  var nameOf = function (el) { var k = keyOf(el); return el.hasAttribute('data-ltab') ? el.textContent.trim() : NAMES[k] || el.getAttribute('aria-label') || k; };
  var shown = function (el) { return !el.hidden && el.getClientRects().length > 0; };
  function region(r) { var box = doc.querySelector(r.box); return box ? { box: box, r: r } : null; }
  function items(rg) {
    var kids = [].slice.call(rg.box.children).filter(function (el) { return keyOf(el) && (!rg.r.item || el.matches(rg.r.item)) && (rg.r.skip || []).indexOf(keyOf(el)) < 0; });
    return kids;
  }

  /** A saved order, applied on top of the default: saved names first in their order; a card the save doesn't know
      (added later) keeps its default place after the card it follows by default. Pure, for the tests. */
  function merge(def, saved) {
    var out = (saved || []).filter(function (k, i, a) { return def.indexOf(k) > -1 && a.indexOf(k) === i; });
    def.forEach(function (k, i) {
      if (out.indexOf(k) > -1) return;
      var j = i - 1; while (j >= 0 && out.indexOf(def[j]) < 0) j--;
      out.splice(j < 0 ? 0 : out.indexOf(def[j]) + 1, 0, k);
    });
    return out;
  }
  function clean(l) {
    var out = {};
    if (!l || typeof l !== 'object') return out;
    Object.keys(l).forEach(function (k) {
      if (!/^(home_main|home_side|tabs)$/.test(k) || !Array.isArray(l[k])) return;
      out[k] = l[k].filter(function (x) { return typeof x === 'string' && /^[A-Za-z][\w]{0,39}$/.test(x); }).slice(0, 30);
    });
    return out;
  }
  function readLocal() { try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return {}; } }
  function current() {
    var out = {};
    Object.keys(GROUPS).forEach(function (g) { GROUPS[g].regions.forEach(function (r) { var rg = region(r); if (rg) out[r.id] = items(rg).map(keyOf); }); });
    return out;
  }
  function isDefault(l) { return Object.keys(l).every(function (k) { return !defaults[k] || l[k].join() === defaults[k].join(); }); }

  function place(rg, order) {
    var els = items(rg), by = {}; els.forEach(function (el) { by[keyOf(el)] = el; });
    var anchor = els.length ? els[els.length - 1].nextSibling : null;
    order.forEach(function (k) { if (by[k]) rg.box.insertBefore(by[k], anchor); });
  }
  function apply(l) {
    Object.keys(GROUPS).forEach(function (g) { GROUPS[g].regions.forEach(function (r) {
      var rg = region(r); if (!rg || !defaults[r.id]) return;
      place(rg, merge(defaults[r.id], l[r.id]));
    }); });
  }
  function save() {
    var l = current(), plain = isDefault(l);
    try { if (plain) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* storage off */ }
    clearTimeout(timer);
    if (saveRemote) timer = setTimeout(function () { try { var p = saveRemote(plain ? null : l); if (p && p.catch) p.catch(function () {}); } catch (e) { /* offline */ } }, 600);
  }

  // ---------------------------------------------------------------- the panel
  var CSS = '.lo-open{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:6px 14px;border-radius:999px;border:1.5px solid var(--line,#e3e9f0);' +
    'background:var(--surface,#fff);color:var(--navy,#1a4584);font:inherit;font-size:.8125rem;font-weight:600;cursor:pointer}' +
    '.lo-open:hover{border-color:var(--navy,#1a4584)}.lo-open svg{width:16px;height:16px}' +
    'html:has(dialog.lo-dlg[open]){overflow:hidden}' +
    'dialog.lo-dlg{width:min(420px,calc(100vw - 24px));max-height:min(640px,calc(100dvh - 32px));padding:0;border:1px solid var(--line,#e3e9f0);border-radius:14px;' +
    'background:var(--surface,#fff);color:var(--ink,#1b2430);box-shadow:0 20px 60px rgba(8,20,40,.25);overflow:hidden}' +
    'dialog.lo-dlg[open]{display:flex;flex-direction:column}dialog.lo-dlg::backdrop{background:rgba(8,14,24,.35)}' +
    '.lo-head{padding:16px 18px 6px}.lo-head h2{margin:0;font-size:1.05rem}.lo-head p{margin:4px 0 0;font-size:.8125rem;color:var(--gray,#5a6678)}' +
    '.lo-body{overflow:auto;padding:4px 18px 8px;flex:1 1 auto}.lo-body h3{margin:12px 0 6px;font-size:.75rem;text-transform:uppercase;letter-spacing:.04em;color:var(--gray,#5a6678)}' +
    '.lo-list{list-style:none;margin:0;padding:0}.lo-item{display:flex;align-items:center;gap:6px;min-height:48px;padding:4px 6px;margin:0 0 6px;border:1px solid var(--line,#e3e9f0);' +
    'border-radius:10px;background:var(--bg,#f6f8fb);touch-action:none}.lo-item.lo-drag{border-color:var(--navy,#1a4584);box-shadow:0 6px 18px rgba(8,20,40,.18);position:relative;z-index:1}' +
    '.lo-grip{display:grid;place-items:center;width:32px;height:40px;flex:none;color:var(--gray,#5a6678);cursor:grab;touch-action:none}.lo-grip svg{width:18px;height:18px}' +
    '.lo-name{flex:1;min-width:0;font-size:.875rem;font-weight:600;overflow-wrap:anywhere}' +
    '.lo-mv{display:grid;place-items:center;width:40px;height:40px;flex:none;border:1px solid var(--line,#e3e9f0);border-radius:8px;background:var(--surface,#fff);color:var(--navy,#1a4584);cursor:pointer}' +
    '.lo-mv:disabled{opacity:.35;cursor:default}.lo-mv svg{width:16px;height:16px}' +
    '.lo-mv:focus-visible,.lo-open:focus-visible,.lo-foot button:focus-visible{outline:3px solid var(--cyan,#35c2e8);outline-offset:2px}' +
    '.lo-foot{display:flex;justify-content:space-between;gap:10px;padding:12px 18px 16px;border-top:1px solid var(--line,#e3e9f0)}' +
    '.lo-foot button{min-height:40px;padding:8px 16px;border-radius:9px;font:inherit;font-weight:600;cursor:pointer}' +
    '.lo-reset{background:none;border:1px solid var(--line,#e3e9f0);color:var(--ink,#1b2430)}.lo-done{background:var(--navy,#1a4584);border:1px solid var(--navy,#1a4584);color:#fff}' +
    '@media (prefers-reduced-motion:no-preference){.lo-item{transition:box-shadow .15s}}';
  var ICON = {
    grip: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    arrange: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/><path d="M17 14v6M14 17h6"/></svg>'
  };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function say(t) { var s = dlg && dlg.querySelector('.lo-say'); if (s) { s.textContent = ''; setTimeout(function () { s.textContent = t; }, 30); } }

  function draw(focusKey, focusDir) {
    var g = GROUPS[openGroup], html = '';
    g.regions.forEach(function (r) {
      var rg = region(r); if (!rg) return;
      var list = items(rg).filter(shown);
      if (!list.length) return;
      html += (g.regions.length > 1 ? '<h3 id="lo-' + r.id + '">' + esc(r.label) + '</h3>' : '') + '<ol class="lo-list" data-region="' + r.id + '"' + (g.regions.length > 1 ? ' aria-labelledby="lo-' + r.id + '"' : ' aria-label="' + esc(r.label) + '"') + '>';
      list.forEach(function (el, i) {
        var n = esc(nameOf(el)), k = esc(keyOf(el));
        html += '<li class="lo-item" data-key="' + k + '"><span class="lo-grip" data-grip title="Drag to move">' + ICON.grip + '</span><span class="lo-name">' + n + '</span>' +
          '<button type="button" class="lo-mv" data-mv="up" aria-label="Move ' + n + ' up"' + (i ? '' : ' disabled') + '>' + ICON.up + '</button>' +
          '<button type="button" class="lo-mv" data-mv="down" aria-label="Move ' + n + ' down"' + (i < list.length - 1 ? '' : ' disabled') + '>' + ICON.down + '</button></li>';
      });
      html += '</ol>';
    });
    dlg.querySelector('.lo-body').innerHTML = html || '<p>Nothing to arrange here yet.</p>';
    if (focusKey) {
      var b = dlg.querySelector('.lo-item[data-key="' + focusKey + '"] [data-mv="' + focusDir + '"]');
      if (!b || b.disabled) b = dlg.querySelector('.lo-item[data-key="' + focusKey + '"] .lo-mv:not(:disabled)');
      if (b) b.focus();
    }
  }
  // move a card past its next or previous visible neighbour in the page
  function move(regionId, key, dir) {
    var r = null; Object.keys(GROUPS).forEach(function (g) { GROUPS[g].regions.forEach(function (x) { if (x.id === regionId) r = x; }); });
    var rg = r && region(r); if (!rg) return;
    var vis = items(rg).filter(shown), i = vis.map(keyOf).indexOf(key), el = vis[i];
    if (!el) return;
    if (dir === 'up' && i > 0) rg.box.insertBefore(el, vis[i - 1]);
    else if (dir === 'down' && i < vis.length - 1) rg.box.insertBefore(el, vis[i + 1].nextSibling);
    else return;
    save();
    var now = items(rg).filter(shown).map(keyOf).indexOf(key);
    say(nameOf(el) + ', position ' + (now + 1) + ' of ' + vis.length);
  }

  function open(group, opener) {
    if (!GROUPS[group]) return;
    openGroup = group;
    if (!dlg) {
      dlg = doc.createElement('dialog'); dlg.className = 'lo-dlg'; dlg.setAttribute('aria-labelledby', 'loTitle');
      dlg.innerHTML = '<div class="lo-head"><h2 id="loTitle"></h2><p>Drag a handle, or use the arrows. Changes save as you go.</p></div><div class="lo-body"></div>' +
        '<div class="lo-foot"><button type="button" class="lo-reset">Reset to default</button><button type="button" class="lo-done">Done</button></div><span class="lo-say" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></span>';
      doc.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) {
        var mv = e.target.closest('[data-mv]');
        if (mv) { var li = mv.closest('.lo-item'); move(li.parentNode.getAttribute('data-region'), li.getAttribute('data-key'), mv.getAttribute('data-mv')); draw(li.getAttribute('data-key'), mv.getAttribute('data-mv')); return; }
        if (e.target.closest('.lo-reset')) {
          GROUPS[openGroup].regions.forEach(function (r) { var rg = region(r); if (rg && defaults[r.id]) place(rg, defaults[r.id]); });
          save(); draw(); say('Back to the default order'); return;
        }
        if (e.target.closest('.lo-done') || e.target === dlg) dlg.close();
      });
      dlg.addEventListener('close', function () { if (dlg._opener && dlg._opener.focus) dlg._opener.focus(); });
      dlg.addEventListener('pointerdown', startDrag);
    }
    dlg._opener = opener || null;
    dlg.querySelector('#loTitle').textContent = GROUPS[group].title;
    draw();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var first = dlg.querySelector('.lo-mv:not(:disabled)') || dlg.querySelector('.lo-done'); if (first) first.focus();
  }

  // dragging a handle: the list item follows the pointer, and the page card moves when it crosses a neighbour
  function startDrag(e) {
    var grip = e.target.closest('[data-grip]'); if (!grip || (e.button && e.button !== 0)) return;
    var li = grip.closest('.lo-item'), ol = li.parentNode; e.preventDefault();
    li.classList.add('lo-drag'); try { grip.setPointerCapture(e.pointerId); } catch (x) { /* old browser */ }
    var moved = false;
    function onMove(ev) {
      var sibs = [].slice.call(ol.children), i = sibs.indexOf(li);
      var prev = sibs[i - 1], next = sibs[i + 1];
      if (prev && ev.clientY < prev.getBoundingClientRect().top + prev.offsetHeight / 2) { ol.insertBefore(li, prev); move(ol.getAttribute('data-region'), li.getAttribute('data-key'), 'up'); moved = true; }
      else if (next && ev.clientY > next.getBoundingClientRect().top + next.offsetHeight / 2) { ol.insertBefore(next, li); move(ol.getAttribute('data-region'), li.getAttribute('data-key'), 'down'); moved = true; }
    }
    function onUp() {
      grip.removeEventListener('pointermove', onMove); grip.removeEventListener('pointerup', onUp); grip.removeEventListener('pointercancel', onUp);
      li.classList.remove('lo-drag'); if (moved) draw(li.getAttribute('data-key'), 'up');
    }
    grip.addEventListener('pointermove', onMove); grip.addEventListener('pointerup', onUp); grip.addEventListener('pointercancel', onUp);
  }

  function button(group, label) {
    var b = doc.createElement('button'); b.type = 'button'; b.className = 'lo-open'; b.setAttribute('data-arrange', group);
    b.setAttribute('aria-haspopup', 'dialog'); b.innerHTML = ICON.arrange + '<span>' + label + '</span>';
    return b;
  }
  function init() {
    Object.keys(GROUPS).forEach(function (g) { GROUPS[g].regions.forEach(function (r) { var rg = region(r); if (rg) defaults[r.id] = items(rg).map(keyOf); }); });
    if (!Object.keys(defaults).length) return;
    var st = doc.createElement('style'); st.id = 'loStyle'; st.textContent = CSS; doc.head.appendChild(st);
    var hi = doc.querySelector('.home-hi'); if (hi && defaults.home_main) hi.appendChild(button('home', 'Arrange Home'));
    var tt = doc.querySelector('.cc-tabs-tour'); if (tt && defaults.tabs) tt.appendChild(button('tabs', 'Arrange tabs'));
    doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-arrange]'); if (b) open(b.getAttribute('data-arrange'), b); });
    apply(readLocal());
  }

  win.PALayout = {
    merge: merge, clean: clean, open: open, current: current,
    /** The dashboard hands over the saved account layout and how to save one. The account wins over this device;
        with nothing on the account yet, this device's order is saved there. */
    connect: function (remote, saver) {
      saveRemote = typeof saver === 'function' ? saver : null;
      var r = clean(remote);
      if (Object.keys(r).length) { apply(r); try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) { /* storage off */ } }
      else if (Object.keys(readLocal()).length && saveRemote) save();
    }
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : null, typeof document !== 'undefined' ? document : null);
