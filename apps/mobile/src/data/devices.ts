import { collection, deleteDoc, doc, getDocs, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';
import type { Recipient } from '../lib/push';
import type { Lang } from '../lib/i18n';

/**
 * Each member's phone, so the other one can notify it: `households/{id}/devices/{uid}` =
 * { token, lang, updatedAt }. One phone per person; signing in on another phone replaces it.
 * Only members can read them (firebase/firestore.rules), and each person writes only their own.
 */
const devices = (householdId: string) => collection(getFirestore(), 'households', householdId, 'devices');

/** Not awaited by callers: Firestore only settles the promise when the server answers. */
export function saveDevice(householdId: string, uid: string, token: string, lang: Lang): Promise<void> {
  return setDoc(doc(devices(householdId), uid), { token, lang, updatedAt: serverTimestamp() });
}

export function removeDevice(householdId: string, uid: string): Promise<void> {
  return deleteDoc(doc(devices(householdId), uid));
}

/** The other members' phones. */
export async function otherDevices(householdId: string, uid: string): Promise<Recipient[]> {
  const snap = await getDocs(devices(householdId));
  return snap.docs
    .filter((d) => d.id !== uid)
    .map((d) => d.data() as { token?: unknown; lang?: unknown })
    .filter((d): d is { token: string; lang: unknown } => typeof d.token === 'string')
    .map((d) => ({ token: d.token, lang: d.lang === 'he' ? 'he' : 'en' }));
}
