import type { GiftCard } from '@gifty/core';

export type CardsListener = (cards: GiftCard[]) => void;

/**
 * Where cards are stored. Screens only talk to this interface (through CardsContext),
 * so the local store can later be swapped for Firestore without touching them.
 */
export interface CardRepository {
  /** Calls `listener` with the full list now and after every change. Returns an unsubscribe function. */
  subscribe(listener: CardsListener): () => void;
  /** Inserts or replaces a card by id. */
  save(card: GiftCard): Promise<void>;
  remove(id: string): Promise<void>;
}
