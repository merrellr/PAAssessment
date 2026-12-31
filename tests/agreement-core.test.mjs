// agreement-core.js: the version a sign up saves, and who must accept again
import assert from 'node:assert/strict';
import * as A from '../agreement-core.js';
let pass = 0; const ok = (n, f) => { f(); pass++; };
const old = { metadata: { creationTime: new Date(Date.now() - 864e5).toUTCString() } }, fresh = { metadata: { creationTime: new Date().toUTCString() } };
ok('Version 4, effective December 31, 2026', () => { assert.equal(A.AGREEMENT_VERSION, 'Version 4'); assert.equal(A.AGREEMENT_EFFECTIVE_DATE, 'December 31, 2026'); });
ok('links to the Agreement and Subprocessors on www', () => { assert.equal(A.AGREEMENT_URL, 'https://www.productadvisory.co/agreement'); assert.equal(A.SUBPROCESSORS_URL, 'https://www.productadvisory.co/subprocessors'); });
ok('a sign up saves the version and the time twice (old and new fields)', () => { const f = A.agreementFields(Date.UTC(2026, 11, 31)); assert.deepEqual(f, { acceptedAgreementVersion: 'Version 4', acceptedAgreementAt: '2026-12-31T00:00:00.000Z', agreedToTermsAt: '2026-12-31T00:00:00.000Z' }); });
ok('missing record or version asks', () => { assert.equal(A.agreementNeeded(null, old, Date.now()), true); assert.equal(A.agreementNeeded({}, old, Date.now()), true); });
ok('an older version asks, even with a recent old style date', () => assert.equal(A.agreementNeeded({ acceptedAgreementVersion: 'Version 3', agreedToTermsAt: new Date().toISOString() }, old, Date.now()), true));
ok('the current version does not ask', () => assert.equal(A.agreementNeeded({ acceptedAgreementVersion: 'Version 4' }, old, Date.now()), false));
ok('a brand new account is left alone for a few minutes', () => assert.equal(A.agreementNeeded(null, fresh, Date.now()), false));
ok('the changes have no dashes', () => assert.ok(A.AGREEMENT_CHANGES.length >= 3 && A.AGREEMENT_CHANGES.every((c) => !/[\u2010-\u2015-]/.test(c))));
console.log(pass + ' passed, 0 failed');
