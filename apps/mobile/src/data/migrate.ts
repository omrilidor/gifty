import Storage from 'expo-sqlite/kv-store';
import { doc, getFirestore, writeBatch } from '@react-native-firebase/firestore';
import { withoutUndefined, type GiftCard } from '@gifty/core';
import { LOCAL_CARDS_KEY } from './localRepository';

const UPLOADED_KEY = `${LOCAL_CARDS_KEY}.uploadedTo`;

/**
 * Copies the cards saved on this phone (before sharing was set up) into the household, once.
 * The local copy stays on the phone untouched, as a backup. Card IDs are random, so cards from
 * both phones just add up; nothing is overwritten.
 */
export async function uploadLocalCards(householdId: string): Promise<number> {
  if ((await Storage.getItemAsync(UPLOADED_KEY)) === householdId) return 0;
  let cards: GiftCard[] = [];
  try {
    const parsed: unknown = JSON.parse((await Storage.getItemAsync(LOCAL_CARDS_KEY)) ?? '[]');
    if (Array.isArray(parsed)) cards = parsed as GiftCard[];
  } catch {
    // Unreadable local data: nothing to upload (LocalCardRepository keeps a copy aside).
  }
  const db = getFirestore();
  // A batch holds at most 500 writes.
  for (let i = 0; i < cards.length; i += 400) {
    const batch = writeBatch(db);
    for (const { id, ...data } of cards.slice(i, i + 400)) {
      batch.set(doc(db, 'households', householdId, 'cards', id), withoutUndefined(data));
    }
    await batch.commit();
  }
  await Storage.setItemAsync(UPLOADED_KEY, householdId);
  return cards.length;
}
