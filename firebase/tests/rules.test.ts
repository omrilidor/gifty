/**
 * Firestore security rules tests. They run against the local emulator (no real project, no login):
 *   npm run test:rules          (from the repo root; needs Java, e.g. Android Studio's jbr)
 * Everything here is synthetic.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

const HOUSEHOLD = 'house1';
const CODE = 'ABCDEFGH';

let env: RulesTestEnvironment;

/** A Firestore client signed in as `uid` (or signed out). */
const as = (uid?: string): Firestore =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;

/** Shaped like the app's GiftCard (packages/core/src/model.ts). */
const card = (over: Record<string, unknown> = {}) => ({
  brand: 'Test Store',
  code: '0000-1111-2222',
  amountInitial: 100,
  currency: 'ILS',
  status: 'active',
  source: 'manual',
  barcodeFormat: 'none',
  usage: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const inOneDay = () => Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000);

/** Seeds data with the rules switched off. */
async function seed(write: (db: Firestore) => Promise<void>) {
  await env.withSecurityRulesDisabled((ctx) => write(ctx.firestore() as unknown as Firestore));
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-gifty',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe('households', () => {
  it('lets you start a household with only yourself in it', async () => {
    await assertSucceeds(
      setDoc(doc(as('alice'), 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'alice', createdAt: serverTimestamp() }),
    );
  });

  it('refuses a household that already includes someone else, or claims another creator', async () => {
    await assertFails(setDoc(doc(as('alice'), 'households', HOUSEHOLD), { members: ['alice', 'bob'], createdBy: 'alice' }));
    await assertFails(setDoc(doc(as('alice'), 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'bob' }));
    await assertFails(setDoc(doc(as(), 'households', HOUSEHOLD), { members: [], createdBy: '' }));
  });

  it('shows a household only to its members', async () => {
    await seed((db) => setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'alice' }));
    await assertSucceeds(getDoc(doc(as('alice'), 'households', HOUSEHOLD)));
    await assertFails(getDoc(doc(as('mallory'), 'households', HOUSEHOLD)));
    await assertFails(getDoc(doc(as(), 'households', HOUSEHOLD)));
  });

  it('lets you look up your own household (the query the app runs) but not list everyone’s', async () => {
    await seed((db) => setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'alice' }));
    await assertSucceeds(getDocs(query(collection(as('alice'), 'households'), where('members', 'array-contains', 'alice'))));
    await assertFails(getDocs(collection(as('alice'), 'households')));
    await assertFails(getDocs(query(collection(as('mallory'), 'households'), where('members', 'array-contains', 'alice'))));
  });

  it('never lets anyone delete a household', async () => {
    await seed((db) => setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'alice' }));
    await assertFails(deleteDoc(doc(as('alice'), 'households', HOUSEHOLD)));
  });
});

describe('joining with an invite code', () => {
  beforeEach(async () => {
    await seed(async (db) => {
      await setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'alice' });
      await setDoc(doc(db, 'invites', CODE), { householdId: HOUSEHOLD, createdBy: 'alice', expiresAt: inOneDay() });
    });
  });

  it('lets the partner join with a valid code (exactly what the app sends)', async () => {
    await assertSucceeds(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob'), joinCode: CODE }));
  });

  it('refuses joining without a code, with a wrong code, or with an expired one', async () => {
    await assertFails(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob') }));
    await assertFails(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob'), joinCode: 'ZZZZZZZZ' }));
    await seed((db) =>
      setDoc(doc(db, 'invites', CODE), { householdId: HOUSEHOLD, createdBy: 'alice', expiresAt: Timestamp.fromMillis(Date.now() - 1000) }),
    );
    await assertFails(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob'), joinCode: CODE }));
  });

  it('refuses a code made for a different household', async () => {
    await seed(async (db) => {
      await setDoc(doc(db, 'households', 'house2'), { members: ['carol'], createdBy: 'carol' });
      await setDoc(doc(db, 'invites', 'CAROLXYZ'), { householdId: 'house2', createdBy: 'carol', expiresAt: inOneDay() });
    });
    await assertFails(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob'), joinCode: 'CAROLXYZ' }));
  });

  it('keeps a household at two people', async () => {
    await updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob'), joinCode: CODE });
    await assertFails(updateDoc(doc(as('mallory'), 'households', HOUSEHOLD), { members: arrayUnion('mallory'), joinCode: CODE }));
  });

  it('lets you add only yourself, and change nothing else while joining', async () => {
    await assertFails(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('mallory'), joinCode: CODE }));
    await assertFails(updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: ['bob'], joinCode: CODE }));
    await assertFails(
      updateDoc(doc(as('bob'), 'households', HOUSEHOLD), { members: arrayUnion('bob'), joinCode: CODE, createdBy: 'bob' }),
    );
  });
});

describe('invites', () => {
  beforeEach(async () => {
    await seed((db) => setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice'], createdBy: 'alice' }));
  });

  it('lets a member create an invite for their household', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'invites', CODE), { householdId: HOUSEHOLD, createdBy: 'alice', expiresAt: inOneDay() }));
  });

  it('refuses invites from non-members, in someone else’s name, or with a short code', async () => {
    await assertFails(setDoc(doc(as('mallory'), 'invites', CODE), { householdId: HOUSEHOLD, createdBy: 'mallory', expiresAt: inOneDay() }));
    await assertFails(setDoc(doc(as('alice'), 'invites', CODE), { householdId: HOUSEHOLD, createdBy: 'bob', expiresAt: inOneDay() }));
    await assertFails(setDoc(doc(as('alice'), 'invites', 'ABC'), { householdId: HOUSEHOLD, createdBy: 'alice', expiresAt: inOneDay() }));
  });

  it('lets a signed-in person open a code they know, but nobody can list codes or change one', async () => {
    await seed((db) => setDoc(doc(db, 'invites', CODE), { householdId: HOUSEHOLD, createdBy: 'alice', expiresAt: inOneDay() }));
    await assertSucceeds(getDoc(doc(as('bob'), 'invites', CODE)));
    await assertFails(getDoc(doc(as(), 'invites', CODE)));
    await assertFails(getDocs(collection(as('bob'), 'invites')));
    await assertFails(updateDoc(doc(as('alice'), 'invites', CODE), { expiresAt: inOneDay() }));
  });
});

describe('cards', () => {
  const cardRef = (db: Firestore, id = 'card1') => doc(db, 'households', HOUSEHOLD, 'cards', id);

  beforeEach(async () => {
    await seed(async (db) => {
      await setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice', 'bob'], createdBy: 'alice' });
      await setDoc(cardRef(db), card());
    });
  });

  it('lets both members read, add, change and delete cards', async () => {
    await assertSucceeds(getDoc(cardRef(as('alice'))));
    await assertSucceeds(getDocs(collection(as('bob'), 'households', HOUSEHOLD, 'cards')));
    await assertSucceeds(setDoc(cardRef(as('bob'), 'card2'), card({ places: ['Shop A', 'Shop B'] })));
    await assertSucceeds(setDoc(cardRef(as('alice')), card({ status: 'used' })));
    await assertSucceeds(deleteDoc(cardRef(as('bob'))));
  });

  it('keeps cards away from anyone outside the household', async () => {
    await assertFails(getDoc(cardRef(as('mallory'))));
    await assertFails(getDocs(collection(as('mallory'), 'households', HOUSEHOLD, 'cards')));
    await assertFails(setDoc(cardRef(as('mallory'), 'card3'), card()));
    await assertFails(deleteDoc(cardRef(as('mallory'))));
    await assertFails(getDoc(cardRef(as())));
  });

  it('refuses malformed cards', async () => {
    const bad = [
      card({ brand: '' }),
      card({ brand: 'x'.repeat(101) }),
      card({ currency: 'SHEKEL' }),
      card({ status: 'expired' }),
      card({ source: 'carrier-pigeon' }),
      card({ barcodeFormat: 'pdf417' }),
      card({ usage: 'none' }),
      card({ amountInitial: -5 }),
      card({ code: 'x'.repeat(201) }),
      card({ places: 'Shop A' }),
    ];
    for (const c of bad) await assertFails(setDoc(cardRef(as('alice'), 'bad'), c));
  });
});

describe('From Gmail review list', () => {
  const itemRef = (db: Firestore, id = 'gmail1') => doc(db, 'households', HOUSEHOLD, 'inbox', id);
  const item = { status: 'new', subject: 'קיבלת מתנה', from: 'Gifts (gifts.example)', fields: {}, links: [], snippet: '', sourceHash: 'h', receivedAt: '2026-11-20T10:00:00.000Z' };

  beforeEach(async () => {
    await seed(async (db) => {
      await setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice', 'bob'], createdBy: 'alice' });
      await setDoc(itemRef(db), item);
    });
  });

  it('lets members read the list and mark an item added or dismissed', async () => {
    await assertSucceeds(getDocs(collection(as('bob'), 'households', HOUSEHOLD, 'inbox')));
    await assertSucceeds(updateDoc(itemRef(as('alice')), { status: 'added', cardId: 'card9' }));
    await seed((db) => setDoc(itemRef(db, 'gmail2'), item));
    await assertSucceeds(updateDoc(itemRef(as('bob'), 'gmail2'), { status: 'dismissed' }));
  });

  it('keeps the list away from outsiders', async () => {
    await assertFails(getDoc(itemRef(as('mallory'))));
    await assertFails(updateDoc(itemRef(as('mallory')), { status: 'dismissed' }));
  });

  it('only the Gmail script adds items; the app can’t create, delete or rewrite them', async () => {
    await assertFails(setDoc(itemRef(as('alice'), 'gmail3'), item));
    await assertFails(deleteDoc(itemRef(as('alice'))));
    await assertFails(updateDoc(itemRef(as('alice')), { status: 'added', subject: 'changed' }));
    await assertFails(updateDoc(itemRef(as('alice')), { status: 'new' }));
  });
});

describe('phones to notify', () => {
  const deviceRef = (db: Firestore, uid: string) => doc(db, 'households', HOUSEHOLD, 'devices', uid);
  const device = (over: Record<string, unknown> = {}) => ({
    token: 'ExponentPushToken[fake-token-123]',
    lang: 'he',
    updatedAt: serverTimestamp(),
    ...over,
  });

  beforeEach(async () => {
    await seed(async (db) => {
      await setDoc(doc(db, 'households', HOUSEHOLD), { members: ['alice', 'bob'], createdBy: 'alice' });
      await setDoc(deviceRef(db, 'bob'), { token: 'ExponentPushToken[bob]', lang: 'en' });
    });
  });

  it('lets a member save and remove their own phone, and read the other one (what the app does)', async () => {
    await assertSucceeds(setDoc(deviceRef(as('alice'), 'alice'), device()));
    await assertSucceeds(setDoc(deviceRef(as('alice'), 'alice'), device({ lang: 'en' })));
    await assertSucceeds(getDocs(collection(as('alice'), 'households', HOUSEHOLD, 'devices')));
    await assertSucceeds(deleteDoc(deviceRef(as('alice'), 'alice')));
  });

  it('refuses writing the other member’s phone, or a malformed one', async () => {
    await assertFails(setDoc(deviceRef(as('alice'), 'bob'), device()));
    await assertFails(deleteDoc(deviceRef(as('alice'), 'bob')));
    await assertFails(setDoc(deviceRef(as('alice'), 'alice'), device({ token: '' })));
    await assertFails(setDoc(deviceRef(as('alice'), 'alice'), device({ lang: 'fr' })));
    await assertFails(setDoc(deviceRef(as('alice'), 'alice'), device({ extra: 'x' })));
  });

  it('keeps phones away from outsiders', async () => {
    await assertFails(getDoc(deviceRef(as('mallory'), 'bob')));
    await assertFails(setDoc(deviceRef(as('mallory'), 'mallory'), device()));
  });
});
