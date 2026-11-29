import { collection, doc, getFirestore, onSnapshot, query, updateDoc, where } from '@react-native-firebase/firestore';
import type { InboxItem } from '@gifty/core';

/**
 * The "From Gmail" review list (`households/{id}/inbox`), filled by each person's Gmail script.
 * The app only reads it and marks items added or dismissed (firebase/firestore.rules).
 */
const inbox = (householdId: string) => collection(getFirestore(), 'households', householdId, 'inbox');

/** Items waiting for review. */
export function watchInbox(householdId: string, onChange: (items: InboxItem[]) => void): () => void {
  return onSnapshot(
    query(inbox(householdId), where('status', '==', 'new')),
    (snap) => onChange(snap.docs.map((d) => ({ ...(d.data() as Omit<InboxItem, 'id'>), id: d.id }))),
    () => onChange([]),
  );
}

/** Like card writes, doesn't wait for the server (works offline). */
export function markInboxItem(householdId: string, id: string, change: { status: 'added'; cardId: string } | { status: 'dismissed' }) {
  updateDoc(doc(inbox(householdId), id), change).catch((e) => console.warn('Inbox update failed', e));
}
