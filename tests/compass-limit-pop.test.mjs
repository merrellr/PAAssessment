// Tests for compass-limit-pop.js ("Need more questions?" beside Compass's daily counter).
// Run:  node --experimental-default-type=module tests/compass-limit-pop.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../compass-limit-pop.js');

let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const DASH = /[-\u2013\u2014]/;

console.log('--- rendering ---');
const h = P.html('cpLimitPop');
t('the link reads "Need more questions?"', h.includes('>Need more questions?</button>'));
t('it is a button that says it opens a dialog, closed at first', /class="cp-lp-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="cpLimitPop"/.test(h));
t('the popover is a labelled, non modal dialog, hidden at first', /id="cpLimitPop" role="dialog" aria-modal="false" aria-labelledby="cpLimitPopH" hidden/.test(h) && h.includes('id="cpLimitPopH"'));
t('it explains the limit in the agreed words', h.includes('Every free account includes 25 questions each day so Compass stays fast and reliable for everyone. For higher daily limits, team workspace context, and shared playbooks, explore Enterprise options.'));
t('the primary link goes to the Teams contact page', h.includes('<a class="cp-lp-cta" href="/request-info?who=org&src=compass_limit">View Enterprise options</a>'));
t('a Close button with a name', h.includes('class="cp-lp-x" aria-label="Close"'));
t('a bad id falls back to the default', P.html('"><script>').includes('id="cpLimitPop"') && !P.html('"><script>').includes('<script>'));
const visible = [P.TEXT.trigger, P.TEXT.title, P.TEXT.body, P.TEXT.cta, P.TEXT.close];
t('no hyphens, en dashes or em dashes in anything people see or hear', visible.every((w) => !DASH.test(w)), visible.filter((w) => DASH.test(w)).join(' | '));

console.log('--- a small fake DOM ---');
function el(cls, parent) {
  const e = { cls, parent, kids: [], attrs: {}, hidden: false, focused: 0,
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
    focus() { doc.active = this; this.focused++; },
    closest(sel) { const want = sel.replace('.', ''); let n = this; while (n) { if (n.cls === want) return n; n = n.parent; } return null; },
    querySelector(sel) { const want = sel.replace('.', ''); const walk = (n) => { for (const k of n.kids) { if (k.cls === want) return k; const f = walk(k); if (f) return f; } return null; }; return walk(this); },
    listeners: {}, addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); } };
  if (parent) parent.kids.push(e);
  return e;
}
const doc = { active: null, listeners: {}, addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); } };
const page = el('page'), foot = el('cp-foot', page), wrap = el('cp-lp', foot), btn = el('cp-lp-btn', wrap), pop = el('cp-lp-pop', wrap);
const cta = el('cp-lp-cta', pop), x = el('cp-lp-x', pop), elsewhere = el('cp-log', page);
pop.hidden = true; btn.setAttribute('aria-expanded', 'false');
let opened = 0;
const c = P.control(foot, doc, () => { opened++; });
const fire = (target, type, extra = {}) => { let stopped = false, prevented = false;
  const e = Object.assign({ target, preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } }, extra);
  (type === 'click' ? foot.listeners.click : doc.listeners[type]).forEach((fn) => fn(e)); return { stopped, prevented }; };

t('it listens for Escape and outside presses on the document', doc.listeners.keydown.length === 1 && doc.listeners.pointerdown.length === 1);
fire(btn, 'click');
t('clicking the link opens the popover', c.isOpen() && pop.hidden === false && btn.getAttribute('aria-expanded') === 'true' && opened === 1);
t('and moves focus to View Enterprise options', doc.active === cta);

console.log('--- keyboard dismissal ---');
const k1 = fire(cta, 'keydown', { key: 'Escape' });
t('Escape closes it', !c.isOpen() && pop.hidden === true && btn.getAttribute('aria-expanded') === 'false');
t('and returns focus to the link', doc.active === btn);
t('Escape is used up, so it does not also close the Compass panel', k1.stopped && k1.prevented);
const k2 = fire(btn, 'keydown', { key: 'Escape' });
t('Escape when it is closed is left for the panel', !k2.stopped && !k2.prevented);
fire(btn, 'click'); fire(cta, 'keydown', { key: 'Esc' });
t('the old "Esc" key name works too', !c.isOpen());
fire(btn, 'click'); fire(cta, 'keydown', { key: 'Tab' });
t('other keys leave it open', c.isOpen());
fire(btn, 'click');
t('clicking the link again closes it', !c.isOpen() && doc.active === btn);

console.log('--- other ways to close ---');
fire(btn, 'click'); fire(x, 'click');
t('the Close button closes it and returns focus', !c.isOpen() && doc.active === btn);
fire(btn, 'click'); fire(pop, 'pointerdown');
t('a press inside the popover keeps it open', c.isOpen());
fire(elsewhere, 'pointerdown');
t('a press outside closes it, leaving focus where the person pressed', !c.isOpen() && pop.hidden && doc.active === cta);

console.log('--- surviving a redraw ---');
fire(btn, 'click'); pop.hidden = true; btn.setAttribute('aria-expanded', 'false');   // the panel redrew its footer
c.sync();
t('sync puts the open state back after the footer is redrawn', pop.hidden === false && btn.getAttribute('aria-expanded') === 'true');
foot.kids.length = 0; c.sync();
t('with no counter shown (signed out, or a company account) it simply stays closed', !c.isOpen());

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
