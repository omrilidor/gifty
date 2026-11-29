import Storage from 'expo-sqlite/kv-store';
import type { GiftCard } from '@gifty/core';
import type { CardRepository, CardsListener } from './repository';

export const LOCAL_CARDS_KEY = 'cards.v1';
const KEY = LOCAL_CARDS_KEY;

/** Phase 1 storage: all cards as one JSON array in the expo-sqlite key-value store, on this phone only. */
export class LocalCardRepository implements CardRepository {
  private cards: GiftCard[] | null = null;
  private loading: Promise<GiftCard[]> | null = null;
  private listeners = new Set<CardsListener>();
  /** Serialises writes so two quick edits can't overwrite each other. */
  private queue: Promise<unknown> = Promise.resolve();

  subscribe(listener: CardsListener): () => void {
    this.listeners.add(listener);
    void this.load().then((cards) => {
      if (this.listeners.has(listener)) listener(cards);
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  save(card: GiftCard): Promise<void> {
    return this.write((cards) => {
      const i = cards.findIndex((c) => c.id === card.id);
      return i === -1 ? [...cards, card] : cards.map((c, j) => (j === i ? card : c));
    });
  }

  remove(id: string): Promise<void> {
    return this.write((cards) => cards.filter((c) => c.id !== id));
  }

  private load(): Promise<GiftCard[]> {
    if (this.cards) return Promise.resolve(this.cards);
    this.loading ??= Storage.getItemAsync(KEY).then((raw) => {
      let parsed: unknown = [];
      try {
        parsed = raw ? JSON.parse(raw) : [];
      } catch {
        // Keep the unreadable data aside instead of overwriting it on the next save.
        Storage.setItemSync(`${KEY}.corrupt.${Date.now()}`, raw ?? '');
        parsed = [];
      }
      this.cards = Array.isArray(parsed) ? (parsed as GiftCard[]) : [];
      return this.cards;
    });
    return this.loading;
  }

  private write(change: (cards: GiftCard[]) => GiftCard[]): Promise<void> {
    const run = this.queue.then(async () => {
      const next = change(await this.load());
      await Storage.setItemAsync(KEY, JSON.stringify(next));
      this.cards = next;
      for (const l of this.listeners) l(next);
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
