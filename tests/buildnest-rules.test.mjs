// Tests for the BuildNest section of firestore.rules (families, kids, invite codes, AI credits),
// run against the local Firestore emulator. Same setup as tests/firestore-rules.test.mjs:
//   npx firebase emulators:exec --only firestore --project demo-pa "node tests/buildnest-rules.test.mjs"
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-pa-buildnest',
  firestore: { rules: fs.readFileSync(process.env.RULES_PATH || './firestore.rules', 'utf8') }
});
const day = 24 * 60 * 60 * 1000;
const inDays = (n) => Timestamp.fromDate(new Date(Date.now() + n * day));

let failures = 0;
async function check(label, promise) {
  try { await promise; console.log('ok   ' + label); } catch (err) { failures++; console.log('FAIL ' + label + '\n     ' + err.message); }
}
const allow = (label, p) => check(label, assertSucceeds(p));
const deny = (label, p) => check(label, assertFails(p));

// Who's who. Grown-ups have verified emails; kids are anonymous accounts.
const grownUp = (uid, verified = true) => env.authenticatedContext(uid, { email: uid + '@x.com', email_verified: verified, firebase: { sign_in_provider: 'google.com' } }).firestore();
const kid = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const anon = env.unauthenticatedContext().firestore();

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'platformAdmins/owner1'), { note: 'owner' });
  // An existing family (parent pB) with a kid, a live code and an expired code.
  await setDoc(doc(db, 'buildnestFamilies/pB'), { name: 'Beta', ownerUid: 'pB', aiEnabled: true, createdAt: Timestamp.now() });
  await setDoc(doc(db, 'buildnestMembers/pB'), { familyId: 'pB', role: 'parent', nickname: 'Mom', joinedAt: Timestamp.now() });
  await setDoc(doc(db, 'buildnestMembers/kB'), { familyId: 'pB', role: 'kid', nickname: 'Rex', inviteCode: 'BBBBBB', joinedAt: Timestamp.now() });
  await setDoc(doc(db, 'buildnestInvites/BBBBBB'), { familyId: 'pB', createdBy: 'pB', createdAt: Timestamp.now(), expiresAt: inDays(7) });
  await setDoc(doc(db, 'buildnestInvites/OLDXYZ'.replace('O', 'Q')), { familyId: 'pB', createdBy: 'pB', createdAt: Timestamp.now(), expiresAt: inDays(-1) });
  await setDoc(doc(db, 'buildnestAiAccess/pB'), { credits: 50, note: 'paid', grantedAt: Timestamp.now() });
});

console.log('\n--- Creating a family');
const pA = grownUp('pA');
const family = (name = 'The Robots') => ({ name, ownerUid: 'pA', aiEnabled: true, createdAt: serverTimestamp() });
const parentMember = { familyId: 'pA', role: 'parent', nickname: 'Dad', joinedAt: serverTimestamp() };
await deny('a grown-up cannot join as a parent without creating the family', setDoc(doc(pA, 'buildnestMembers/pA'), parentMember));
await deny('an anonymous kid cannot create a family', setDoc(doc(kid('kX'), 'buildnestFamilies/kX'), { ...family(), ownerUid: 'kX' }));
await deny('an unverified email cannot create a family', setDoc(doc(grownUp('pU', false), 'buildnestFamilies/pU'), { ...family(), ownerUid: 'pU' }));
await deny('a family id must be your own uid', setDoc(doc(pA, 'buildnestFamilies/someoneElse'), family()));
await deny('a family cannot carry extra fields', setDoc(doc(pA, 'buildnestFamilies/pA'), { ...family(), credits: 999 }));
{
  const b = writeBatch(pA);
  b.set(doc(pA, 'buildnestFamilies/pA'), family());
  b.set(doc(pA, 'buildnestMembers/pA'), parentMember);
  await allow('a verified grown-up creates their family and joins it as parent in one batch', b.commit());
}
await allow('the parent reads their family', getDoc(doc(pA, 'buildnestFamilies/pA')));
await allow('the parent turns AI off and renames the family', updateDoc(doc(pA, 'buildnestFamilies/pA'), { aiEnabled: false, name: 'Robot House' }));
await deny('the parent cannot change who owns it', updateDoc(doc(pA, 'buildnestFamilies/pA'), { ownerUid: 'pB' }));
await deny('a stranger cannot read the family', getDoc(doc(grownUp('pZ'), 'buildnestFamilies/pA')));
await deny('a parent cannot read another family', getDoc(doc(pA, 'buildnestFamilies/pB')));

console.log('\n--- Invite codes');
const invite = (familyId = 'pA', days = 7, by = 'pA') => ({ familyId, createdBy: by, createdAt: serverTimestamp(), expiresAt: inDays(days) });
await allow('the parent makes a 7-day invite code', setDoc(doc(pA, 'buildnestInvites/K7M2PQ'), invite()));
await deny('codes must be 6 letters/digits without 0, 1, I or O', setDoc(doc(pA, 'buildnestInvites/ABC10O'), invite()));
await deny('codes last at most 8 days', setDoc(doc(pA, 'buildnestInvites/LONGGG'), invite('pA', 30)));
await deny('a parent cannot make codes for another family', setDoc(doc(pA, 'buildnestInvites/HACKED'), invite('pB')));
await deny('a kid cannot make invite codes', setDoc(doc(kid('kB'), 'buildnestInvites/KIDKID'), invite('pB', 7, 'kB')));
await allow('a signed-in kid can look up a code', getDoc(doc(kid('kNew'), 'buildnestInvites/K7M2PQ')));
await deny('signed-out visitors cannot look up codes', getDoc(doc(anon, 'buildnestInvites/K7M2PQ')));
await allow('the parent lists their codes', getDocs(query(collection(pA, 'buildnestInvites'), where('familyId', '==', 'pA'))));
await deny('nobody can list every code', getDocs(collection(kid('kNew'), 'buildnestInvites')));

console.log('\n--- A kid joins');
const kN = kid('kNew');
const join = (extra = {}) => ({ familyId: 'pA', role: 'kid', nickname: 'Sparky', inviteCode: 'K7M2PQ', joinedAt: serverTimestamp(), ...extra });
await deny('a kid cannot join with a made-up code', setDoc(doc(kN, 'buildnestMembers/kNew'), join({ inviteCode: 'NOPE22' })));
await deny('a code only works for its own family', setDoc(doc(kN, 'buildnestMembers/kNew'), join({ familyId: 'pB' })));
await deny('an expired code does not work', setDoc(doc(kN, 'buildnestMembers/kNew'), join({ familyId: 'pB', inviteCode: 'QLDXYZ' })));
await deny('a kid cannot make themselves a parent', setDoc(doc(kN, 'buildnestMembers/kNew'), join({ role: 'parent' })));
await deny('nicknames are 1-20 characters', setDoc(doc(kN, 'buildnestMembers/kNew'), join({ nickname: 'x'.repeat(21) })));
await deny('kids give no email or other details', setDoc(doc(kN, 'buildnestMembers/kNew'), join({ email: 'kid@x.com' })));
await deny('a kid cannot join as someone else', setDoc(doc(kN, 'buildnestMembers/kOther'), join()));
await allow('a kid joins with a live code and a nickname', setDoc(doc(kN, 'buildnestMembers/kNew'), join()));
await allow('the kid reads their family', getDoc(doc(kN, 'buildnestFamilies/pA')));
await allow('the kid sees the family nicknames', getDocs(query(collection(kN, 'buildnestMembers'), where('familyId', '==', 'pA'))));
await deny('the kid cannot see other families', getDocs(query(collection(kN, 'buildnestMembers'), where('familyId', '==', 'pB'))));
await deny('the kid cannot turn AI back on', updateDoc(doc(kN, 'buildnestFamilies/pA'), { aiEnabled: true }));
await deny('the kid cannot switch to another family', updateDoc(doc(kN, 'buildnestMembers/kNew'), { familyId: 'pB' }));
await allow('the kid changes their nickname', updateDoc(doc(kN, 'buildnestMembers/kNew'), { nickname: 'Sparkle' }));
await deny('the kid cannot invite friends', setDoc(doc(kN, 'buildnestInvites/FRIEND'), invite('pA', 7, 'kNew')));

console.log('\n--- Removing and leaving');
await deny('a kid cannot remove the parent', deleteDoc(doc(kN, 'buildnestMembers/pA')));
await deny('a parent cannot remove kids of another family', deleteDoc(doc(pA, 'buildnestMembers/kB')));
await allow('the parent removes a kid', deleteDoc(doc(pA, 'buildnestMembers/kNew')));
await deny('a removed kid can no longer read the family', getDoc(doc(kN, 'buildnestFamilies/pA')));
await allow('a kid can leave a family themselves', deleteDoc(doc(kid('kB'), 'buildnestMembers/kB')));
await allow('the parent deletes an invite code', deleteDoc(doc(pA, 'buildnestInvites/K7M2PQ')));

console.log('\n--- AI credits (owner only)');
const owner = grownUp('owner1');
const credits = (n) => ({ credits: n, note: 'Paid by Venmo', grantedAt: serverTimestamp() });
await allow('the platform owner grants AI credits', setDoc(doc(owner, 'buildnestAiAccess/pA'), credits(30)));
await deny('a parent cannot give themselves credits', setDoc(doc(pA, 'buildnestAiAccess/pA'), credits(1000)));
await deny('credits must be a whole number', setDoc(doc(owner, 'buildnestAiAccess/pA'), credits(1.5)));
await allow('the parent can see their credits', getDoc(doc(pA, 'buildnestAiAccess/pA')));
await deny('other families cannot see them', getDoc(doc(grownUp('pB'), 'buildnestAiAccess/pA')));
await allow('the owner lists families to find one', getDocs(collection(owner, 'buildnestFamilies')));
await deny('a parent cannot list every family', getDocs(collection(pA, 'buildnestFamilies')));

await env.cleanup();
console.log(failures ? `\n${failures} BuildNest rule check(s) FAILED` : '\nAll BuildNest rule checks passed');
process.exit(failures ? 1 : 0);
