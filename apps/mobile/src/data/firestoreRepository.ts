import { collection, deleteDoc, doc, getFirestore, onSnapshot, setDoc } from '@react-native-firebase/firestore';
import { withoutUndefined, type GiftCard } from '@gifty/core';
import type { CardRepository, CardsListener } from './repository';

/**
 * Shared storage: the household's cards in Firestore (`households/{id}/cards/{cardId}`).
 * Both phones listen to the same collection, so a change on one shows up on the other.
 *
 * Firestore keeps a copy on the phone, so this works offline too: changes show up at once and
 * are sent when the phone is back online. That's why writes don't wait for the server (they'd
 * hang until then); a rejected write is reported through `onError` instead.
 */
export class FirestoreCardRepository implements CardRepository {
  constructor(
    private readonly householdId: string,
    private readonly onError: (error: unknown) => void = () => undefined,
  ) {}

  private get cards() {
    return collection(getFirestore(), 'households', this.householdId, 'cards');
  }

  subscribe(listener: CardsListener): () => void {
    return onSnapshot(
      this.cards,
      (snap) => listener(snap.docs.map((d) => ({ ...(d.data() as Omit<GiftCard, 'id'>), id: d.id }))),
      (error) => this.onError(error),
    );
  }

  save(card: GiftCard): Promise<void> {
    const { id, ...data } = card;
    setDoc(doc(this.cards, id), withoutUndefined(data)).catch(this.onError);
    return Promise.resolve();
  }

  remove(id: string): Promise<void> {
    deleteDoc(doc(this.cards, id)).catch(this.onError);
    return Promise.resolve();
  }
}
