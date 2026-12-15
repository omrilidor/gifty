import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { randomUUID } from 'expo-crypto';
import {
  createCard,
  recordUsage as addUsage,
  type GiftCard,
  type GiftCardInput,
} from '@gifty/core';
import type { CardRepository } from '../data/repository';
import { LocalCardRepository } from '../data/localRepository';
import { syncReminders } from '../lib/notifications';

interface CardsApi {
  cards: GiftCard[];
  loaded: boolean;
  getCard(id: string): GiftCard | undefined;
  /** `id`: a fixed ID (Gmail import), so the same email always makes the same card. */
  addCard(input: GiftCardInput, id?: string): Promise<GiftCard>;
  updateCard(id: string, changes: Partial<GiftCardInput>): Promise<void>;
  setStatus(id: string, status: GiftCard['status']): Promise<void>;
  recordUsage(id: string, amount: number, note?: string): Promise<void>;
  removeCard(id: string): Promise<void>;
}

const CardsContext = createContext<CardsApi | null>(null);

export function CardsProvider({
  children,
  repository,
  onCardAdded,
}: {
  children: ReactNode;
  repository?: CardRepository;
  /** After a card is added on this phone (by hand, pasted, from a link or from Gmail). */
  onCardAdded?: (card: GiftCard) => void;
}) {
  const repo = useMemo(() => repository ?? new LocalCardRepository(), [repository]);
  const onCardAddedRef = useRef(onCardAdded);
  useEffect(() => {
    onCardAddedRef.current = onCardAdded;
  }, [onCardAdded]);
  // Remember which storage the list came from: after switching between this phone's cards and the
  // household's, the old list isn't shown while the new one loads.
  const [snapshot, setSnapshot] = useState<{ repo: CardRepository; cards: GiftCard[] } | null>(null);
  const loaded = snapshot?.repo === repo;
  const cards = useMemo(() => (loaded ? snapshot.cards : []), [loaded, snapshot]);
  const cardsRef = useRef(cards);
  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  useEffect(
    () =>
      repo.subscribe((next) => {
        setSnapshot({ repo, cards: next });
        void syncReminders(next).catch(() => undefined);
      }),
    [repo],
  );

  const getCard = useCallback((id: string) => cards.find((c) => c.id === id), [cards]);

  const mustGet = (id: string): GiftCard => {
    const card = cardsRef.current.find((c) => c.id === id);
    if (!card) throw new Error(`Card ${id} not found`);
    return card;
  };

  const api: CardsApi = {
    cards,
    loaded,
    getCard,
    async addCard(input, id) {
      const card = createCard(input, id ?? randomUUID());
      await repo.save(card);
      onCardAddedRef.current?.(card);
      return card;
    },
    async updateCard(id, changes) {
      const card = mustGet(id);
      await repo.save({ ...card, ...changes, updatedAt: new Date().toISOString() });
    },
    async setStatus(id, status) {
      const card = mustGet(id);
      await repo.save({ ...card, status, updatedAt: new Date().toISOString() });
    },
    async recordUsage(id, amount, note) {
      const card = mustGet(id);
      await repo.save(addUsage(card, { id: randomUUID(), at: new Date().toISOString(), amount, note }));
    },
    async removeCard(id) {
      await repo.remove(id);
    },
  };

  return <CardsContext.Provider value={api}>{children}</CardsContext.Provider>;
}

export function useCards(): CardsApi {
  const ctx = useContext(CardsContext);
  if (!ctx) throw new Error('useCards must be used inside <CardsProvider>');
  return ctx;
}
