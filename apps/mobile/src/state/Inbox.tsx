import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { cardFromInboxItem, fillFromPage, planInboxImport, type InboxItem } from '@gifty/core';
import { parseGiftPage, type PageSnapshot } from '@gifty/parser';
import { LinkReader } from '../components/LinkReader';
import { lang } from '../lib/i18n';
import { useAccount } from './Account';
import { useCards } from './CardsContext';

interface InboxApi {
  /** Cards this phone added from Gmail since the banner was last closed. */
  added: number;
  clearAdded(): void;
}

const InboxContext = createContext<InboxApi>({ added: 0, clearAdded: () => {} });

// Firestore is only loaded when sharing is set up (see Account.tsx).
const data = () => require('../data/inbox') as typeof import('../data/inbox');

/** A card added from a link-only email: its gift page is read next, to fill in the code. */
interface PageToRead {
  cardId: string;
  url: string;
  brandIsGuess: boolean;
}

/**
 * Gmail import: turns each new gift email the Gmail script found into a card (owner decision:
 * no review step), skipping gifts already in the wallet, then reads the gift link of cards whose
 * email had no code. Does nothing unless signed in and in a household.
 */
export function InboxProvider({ children }: { children: ReactNode }) {
  const { householdId } = useAccount();
  const { cards, loaded, addCard, getCard, updateCard } = useCards();
  const [snapshot, setSnapshot] = useState<{ householdId: string; items: InboxItem[] } | null>(null);
  const [added, setAdded] = useState(0);
  const [toRead, setToRead] = useState<PageToRead[]>([]);
  // Items already handled on this phone (the Firestore status change can take a moment to show).
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!householdId) return;
    return data().watchInbox(householdId, (items) => setSnapshot({ householdId, items }));
  }, [householdId]);

  useEffect(() => {
    // Wait for the wallet, so gifts already in it are recognised.
    if (!householdId || !loaded || snapshot?.householdId !== householdId) return;
    const fresh = snapshot.items.filter((i) => !handled.current.has(i.id));
    if (!fresh.length) return;
    fresh.forEach((i) => handled.current.add(i.id));

    const plan = planInboxImport(fresh, cards);
    for (const { item, cardId } of plan.duplicates) {
      data().markInboxItem(householdId, item.id, { status: 'added', cardId });
    }
    const adding = plan.add.filter(({ cardId }) => !getCard(cardId));
    const pages: PageToRead[] = [];
    void Promise.all(
      adding.map(async ({ item, cardId }) => {
        const input = cardFromInboxItem(item);
        await addCard(input, cardId);
        data().markInboxItem(householdId, item.id, { status: 'added', cardId });
        if (!input.code && input.redeemUrl) pages.push({ cardId, url: input.redeemUrl, brandIsGuess: !item.fields.brand });
      }),
    )
      .catch((e) => console.warn('Gmail import failed', e))
      .then(() => {
        if (adding.length) setAdded((n) => n + adding.length);
        if (pages.length) setToRead((q) => [...q, ...pages]);
      });
  }, [householdId, loaded, snapshot, cards, addCard, getCard]);

  const reading = toRead[0];
  const onPageRead = (page: PageSnapshot | null) => {
    if (!reading) return;
    setToRead((q) => q.slice(1));
    const result = page ? parseGiftPage(page, { lang }) : null;
    const card = getCard(reading.cardId);
    if (!result?.isGiftCard || !card) return;
    const changes = fillFromPage(card, result.fields, reading.brandIsGuess);
    if (Object.keys(changes).length) {
      updateCard(card.id, changes).catch((e) => console.warn('Filling a Gmail card from its link failed', e));
    }
  };

  return (
    <InboxContext.Provider value={{ added, clearAdded: () => setAdded(0) }}>
      {children}
      {reading ? <LinkReader key={reading.cardId} url={reading.url} onDone={onPageRead} /> : null}
    </InboxContext.Provider>
  );
}

export function useInbox(): InboxApi {
  return useContext(InboxContext);
}
