import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cardState, compareBalance, type GiftCard } from '@gifty/core';
import { parseGiftPage, type PageSnapshot } from '@gifty/parser';
import { formatMoney } from '../lib/format';
import { lang, t } from '../lib/i18n';
import { useCards } from '../state/CardsContext';
import { LinkReader } from './LinkReader';

/** Opening a card re-reads its gift page at most this often (a check after a use always runs). */
const AUTO_EVERY_MS = 10 * 60 * 1000;
/** When each card's page was last read, on this phone, since the app started. */
const lastRead = new Map<string, number>();

export interface BalanceMessage {
  text: string;
  tone: 'muted' | 'ok' | 'warn';
}

interface Reading {
  url: string;
  /** Tapped by the user: say so when the page can't be read or shows no balance. */
  manual: boolean;
  n: number;
}

/**
 * Reads the balance from a card's gift page (redeem link) in the hidden browser and brings the
 * card up to date: money spent elsewhere becomes a usage entry, so the history shows it.
 * Runs when the card opens (throttled), after a use is recorded, and on demand.
 */
export function useBalanceCheck(card: GiftCard): {
  checking: boolean;
  message: BalanceMessage | null;
  check(manual: boolean): void;
  reader: ReactNode;
} {
  const { getCard, recordUsage, updateCard } = useCards();
  const [reading, setReading] = useState<Reading | null>(null);
  const [message, setMessage] = useState<BalanceMessage | null>(null);
  const count = useRef(0);
  const url = card.redeemUrl;

  const check = useCallback(
    (manual: boolean) => {
      if (!url) return;
      lastRead.set(card.id, Date.now());
      setReading({ url, manual, n: ++count.current });
      setMessage({ text: t('balanceChecking'), tone: 'muted' });
    },
    [card.id, url],
  );

  // On open: active cards with a link, unless read a moment ago.
  const active = cardState(card, new Date()) === 'active';
  useEffect(() => {
    if (active && url && Date.now() - (lastRead.get(card.id) ?? 0) > AUTO_EVERY_MS) check(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  const onDone = (page: PageSnapshot | null) => {
    const r = reading;
    setReading(null);
    const current = getCard(card.id);
    if (!r || !current) return setMessage(null);
    const balance = page ? parseGiftPage(page, { lang }).fields.balance : undefined;
    if (balance === undefined) {
      return setMessage(r.manual ? { text: t(page ? 'balanceNotShown' : 'balanceFailed'), tone: 'muted' } : null);
    }
    const money = formatMoney(balance, current.currency);
    const result = compareBalance(current, balance);
    const fail = (e: unknown) => console.warn('Updating the balance failed', e);
    switch (result.kind) {
      case 'lower':
        recordUsage(current.id, result.used, t('balanceUsageNote')).catch(fail);
        return setMessage({ text: t('balanceUpdated', { amount: money }), tone: 'ok' });
      case 'initial':
        updateCard(current.id, { amountInitial: balance }).catch(fail);
        return setMessage({ text: t('balanceUpdated', { amount: money }), tone: 'ok' });
      case 'same':
        return setMessage({ text: t('balanceSame', { amount: money }), tone: 'ok' });
      case 'higher':
        return setMessage({ text: t('balanceHigher', { amount: money }), tone: 'warn' });
    }
  };

  return {
    checking: !!reading,
    message,
    check,
    reader: reading ? <LinkReader key={reading.n} url={reading.url} onDone={onDone} /> : null,
  };
}
