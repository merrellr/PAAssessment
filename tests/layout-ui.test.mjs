// layout-ui.js: the pure parts (merge a saved order with the default, clean what was saved)
import assert from 'node:assert/strict';
import fs from 'node:fs';
const win = {}; new Function('window', 'document', fs.readFileSync(new URL('../layout-ui.js', import.meta.url), 'utf8').replace(/\}\)\(typeof window[\s\S]*$/, '})(window, { readyState: "complete", querySelector: () => null });'))(win);
const { merge, clean } = win.PALayout;
let pass = 0; const ok = (name, fn) => { fn(); pass++; };
const D = ['a', 'b', 'c', 'd'];
ok('no save keeps the default', () => assert.deepEqual(merge(D, undefined), D));
ok('a full save wins', () => assert.deepEqual(merge(D, ['d', 'c', 'b', 'a']), ['d', 'c', 'b', 'a']));
ok('unknown and repeated names are dropped', () => assert.deepEqual(merge(D, ['x', 'b', 'b', 'a', 'c', 'd']), ['b', 'a', 'c', 'd']));
ok('a new card goes after the card it follows by default', () => assert.deepEqual(merge(D, ['c', 'a', 'd']), ['c', 'a', 'b', 'd']));
ok('a new first card stays first', () => assert.deepEqual(merge(D, ['c', 'b', 'd']), ['a', 'c', 'b', 'd']));
ok('clean keeps only known groups and plain names', () => assert.deepEqual(clean({ tabs: ['coach', '<b>', 'x y', 7], other: ['a'], home_side: 'nope' }), { tabs: ['coach'] }));
ok('clean handles junk', () => { assert.deepEqual(clean(null), {}); assert.deepEqual(clean('x'), {}); });
ok('clean caps a group at 30 names', () => assert.equal(clean({ tabs: Array.from({ length: 50 }, (_, i) => 'n' + i) }).tabs.length, 30));
console.log(pass + ' passed, 0 failed');
