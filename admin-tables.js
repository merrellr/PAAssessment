// admin-tables.js: list tables on the admin pages (owner console, company dashboard, reports, tool roadmap, pilot
// tracker) read well on a phone. Each table.data with a header row gets every cell labelled with its column name
// (data-label) and the class "stackable"; admin-tables.css then shows each row as a card under 640px wide, so
// nothing (the action buttons above all) is hidden off the side. Desktop is unchanged. Tables are drawn and
// redrawn by the pages' own code, so new ones are labelled as they appear.
(function () {
  'use strict';
  function label(table) {
    var heads = table.tHead && table.tHead.rows[0] ? Array.prototype.map.call(table.tHead.rows[0].cells, function (c) { return c.textContent.replace(/\s+/g, ' ').trim(); }) : null;
    if (!heads) return;
    table.classList.add('stackable');
    Array.prototype.forEach.call(table.tBodies, function (tb) {
      Array.prototype.forEach.call(tb.rows, function (tr) {
        var i = 0;
        Array.prototype.forEach.call(tr.cells, function (td) {
          if (!td.hasAttribute('data-label')) td.setAttribute('data-label', heads[i] || '');
          i += td.colSpan || 1;
        });
      });
    });
  }
  function all(root) { Array.prototype.forEach.call((root || document).querySelectorAll('table.data'), label); }
  function start() {
    all();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      (window.requestAnimationFrame || setTimeout)(function () { pending = false; all(); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.AdminTables = { label: label, all: all };
})();
