import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { pendingInbox, type InboxItem } from '@gifty/core';
import { useAccount } from './Account';
import { useCards } from './CardsContext';

interface InboxApi {
  /** Gift emails waiting for review, newest first (ones already in the wallet left out). */
  items: InboxItem[];
  get(id: string): InboxItem | undefined;
  markAdded(id: string, cardId: string): void;
  dismiss(id: string): void;
}

const InboxContext = createContext<InboxApi>({ items: [], get: () => undefined, markAdded: () => {}, dismiss: () => {} });

// Firestore is only loaded when sharing is set up (see Account.tsx).
const data = () => require('../data/inbox') as typeof import('../data/inbox');

/** The "From Gmail" review list. Empty unless signed in and in a household. */
export function InboxProvider({ children }: { children: ReactNode }) {
  const { householdId } = useAccount();
  const { cards } = useCards();
  const [snapshot, setSnapshot] = useState<{ householdId: string; items: InboxItem[] } | null>(null);

  useEffect(() => {
    if (!householdId) return;
    return data().watchInbox(householdId, (items) => setSnapshot({ householdId, items }));
  }, [householdId]);

  const items = useMemo(() => {
    if (!householdId || snapshot?.householdId !== householdId) return [];
    // The same gift can arrive twice (e.g. forwarded to the other person) or be in the wallet already.
    const known = new Set(cards.flatMap((c) => [c.sourceHash, c.redeemUrl, c.code]).filter(Boolean));
    const seen = new Set<string>();
    return pendingInbox(snapshot.items).filter((i) => {
      const keys = [i.sourceHash, i.fields.redeemUrl, i.fields.code].filter((k): k is string => !!k);
      if (keys.some((k) => known.has(k) || seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    });
  }, [householdId, snapshot, cards]);

  const api = useMemo<InboxApi>(
    () => ({
      items,
      get: (id) => snapshot?.items.find((i) => i.id === id),
      markAdded: (id, cardId) => householdId && data().markInboxItem(householdId, id, { status: 'added', cardId }),
      dismiss: (id) => householdId && data().markInboxItem(householdId, id, { status: 'dismissed' }),
    }),
    [items, snapshot, householdId],
  );

  return <InboxContext.Provider value={api}>{children}</InboxContext.Provider>;
}

export function useInbox(): InboxApi {
  return useContext(InboxContext);
}
