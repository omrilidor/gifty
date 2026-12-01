import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { cardState, compareBalance, type GiftCard } from '@gifty/core';
import { parseGiftPage, type PageSnapshot } from '@gifty/parser';
import { lang, t } from '../lib/i18n';
import { useCards } from '../state/CardsContext';
import { LinkReader } from './LinkReader';

/**
 * After a card is used, its gift page is read this long later (shops and sites need a moment
 * to take the payment off), and once more if the page didn't show it yet.
 */
const CHECK_AFTER_MS = [2 * 60 * 1000, 15 * 60 * 1000];
const TICK_MS = 30 * 1000;

interface Pending {
  cardId: string;
  url: string;
  /** Usage entries when the card was used: a new entry means the user recorded it by hand. */
  usageCount: number;
  attempt: number;
  dueAt: number;
}

const BalanceWatchContext = createContext<{ cardUsed(card: GiftCard): void }>({ cardUsed: () => {} });

/**
 * Gift cards from a link: after one is used (shown at the register, its code copied, or its link
 * opened), reads the balance from the gift page and, when the page shows less, takes the
 * difference off the card as a usage entry ("Per the gift page"). Skipped when the user
 * recorded the use by hand in the meantime. Runs only while the app is open; forgotten on restart.
 */
export function BalanceWatchProvider({ children }: { children: ReactNode }) {
  const { getCard, recordUsage } = useCards();
  const [reading, setReading] = useState<Pending | null>(null);
  const queue = useRef<Pending[]>([]);
  const busy = useRef(false);
  const latestGetCard = useRef(getCard);
  useEffect(() => {
    latestGetCard.current = getCard;
  }, [getCard]);

  /** Starts the next check that's due: one page at a time, only while the app is in front. */
  const pump = useCallback(() => {
    if (busy.current || AppState.currentState !== 'active') return;
    const now = Date.now();
    for (const due of queue.current.filter((p) => p.dueAt <= now)) {
      queue.current = queue.current.filter((p) => p !== due);
      const card = latestGetCard.current(due.cardId);
      const stillWanted =
        card &&
        card.redeemUrl === due.url &&
        card.usage.length === due.usageCount &&
        cardState(card, new Date()) === 'active';
      if (stillWanted) {
        busy.current = true;
        setReading(due);
        return;
      }
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(pump, TICK_MS);
    const sub = AppState.addEventListener('change', pump);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [pump]);

  const cardUsed = useCallback((card: GiftCard) => {
    if (!card.redeemUrl) return;
    // Using it again restarts the wait.
    queue.current = [
      ...queue.current.filter((p) => p.cardId !== card.id),
      { cardId: card.id, url: card.redeemUrl, usageCount: card.usage.length, attempt: 0, dueAt: Date.now() + CHECK_AFTER_MS[0] },
    ];
  }, []);

  const onDone = (page: PageSnapshot | null) => {
    const r = reading;
    busy.current = false;
    setReading(null);
    const card = r && getCard(r.cardId);
    // Recorded by hand while the page loaded: the user's number wins.
    if (!r || !card || card.usage.length !== r.usageCount) return;
    const balance = page ? parseGiftPage(page, { lang }).fields.balance : undefined;
    const result = balance === undefined ? undefined : compareBalance(card, balance);
    if (result?.kind === 'lower') {
      recordUsage(card.id, result.used, t('balanceUsageNote')).catch((e) => console.warn('Updating the balance failed', e));
      return;
    }
    // Not taken off yet (or the page couldn't be read): try once more later.
    const next = r.attempt + 1;
    if (next < CHECK_AFTER_MS.length) {
      queue.current = [...queue.current, { ...r, attempt: next, dueAt: Date.now() + CHECK_AFTER_MS[next] - CHECK_AFTER_MS[r.attempt] }];
    }
  };

  return (
    <BalanceWatchContext.Provider value={{ cardUsed }}>
      {children}
      {reading ? <LinkReader key={`${reading.cardId}-${reading.attempt}`} url={reading.url} onDone={onDone} /> : null}
    </BalanceWatchContext.Provider>
  );
}

export function useBalanceWatch() {
  return useContext(BalanceWatchContext);
}
