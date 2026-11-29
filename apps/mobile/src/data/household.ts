import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import { getRandomBytes } from 'expo-crypto';
import { INVITE_TTL_MS, makeInviteCode } from '@gifty/core';

/**
 * Household = the two of you sharing one list of cards. Layout and permissions are in
 * firebase/firestore.rules: only members can read the household and its cards.
 */
export interface Household {
  id: string;
  members: string[];
}

const households = () => collection(getFirestore(), 'households');

/** The household this user belongs to, if any. */
export async function findHousehold(uid: string): Promise<Household | null> {
  const snap = await getDocs(query(households(), where('members', 'array-contains', uid), limit(1)));
  const d = snap.docs[0];
  return d ? { id: d.id, members: (d.data().members as string[]) ?? [] } : null;
}

/** Live member list, to show when the partner has joined. */
export function watchHousehold(id: string, onChange: (h: Household | null) => void): () => void {
  return onSnapshot(
    doc(households(), id),
    (d) => onChange(d.exists() ? { id: d.id, members: (d.data().members as string[]) ?? [] } : null),
    () => onChange(null),
  );
}

export async function createHousehold(uid: string): Promise<Household> {
  const ref = doc(households());
  await setDoc(ref, { members: [uid], createdBy: uid, createdAt: serverTimestamp() });
  return { id: ref.id, members: [uid] };
}

/** A fresh one-day invite code for the partner to type in. */
export async function createInvite(uid: string, householdId: string): Promise<{ code: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  // A clash with an existing code is astronomically unlikely, but the rules refuse to overwrite
  // an invite, so just try another one.
  for (let attempt = 0; ; attempt++) {
    const code = makeInviteCode(getRandomBytes(8));
    try {
      await setDoc(doc(getFirestore(), 'invites', code), {
        householdId,
        createdBy: uid,
        expiresAt: Timestamp.fromDate(expiresAt),
      });
      return { code, expiresAt };
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
}

export type JoinResult = 'joined' | 'invalid' | 'expired' | 'full';

/** Joins the household behind an invite code (already normalised). */
export async function joinHousehold(uid: string, code: string): Promise<JoinResult> {
  const invite = await getDoc(doc(getFirestore(), 'invites', code));
  if (!invite.exists()) return 'invalid';
  const { householdId, expiresAt } = invite.data() as { householdId: string; expiresAt: Timestamp };
  if (expiresAt.toMillis() < Date.now()) return 'expired';
  try {
    // A non-member can't read the household, so add ourselves without reading the member list.
    // The rules check the invite and that the household stays at two people.
    await updateDoc(doc(households(), householdId), { members: arrayUnion(uid), joinCode: code });
    return 'joined';
  } catch (e) {
    if (String((e as { code?: string }).code).endsWith('permission-denied')) return 'full';
    throw e;
  }
}
