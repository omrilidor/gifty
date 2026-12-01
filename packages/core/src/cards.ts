import { addDays, daysBetween, parseISODate } from './dates';
import type { GiftCard, UsageEntry } from './model';

/** Cards expiring within this many days are highlighted as "soon". */
export const EXPIRING_SOON_DAYS = 30;

/** Default reminder schedule: days before expiry (0 = the expiry day itself, the last day to use it). */
export const DEFAULT_REMINDER_DAYS: readonly number[] = [30, 7, 0];
/** Reminders go out at this hour, local time. */
export const REMINDER_HOUR = 9;

export type ExpiryState = 'none' | 'ok' | 'soon' | 'expired';

/** What the card is right now, combining the stored status with the date and balance. */
export type CardState = 'active' | 'expired' | 'used' | 'archived';

export type CardFilter = 'active' | 'expired' | 'used' | 'all';

export function totalUsed(card: Pick<GiftCard, 'usage'>): number {
  return card.usage.reduce((sum, u) => sum + u.amount, 0);
}

/** Remaining balance, or undefined when the card has no known face value. Never negative. */
export function remainingAmount(card: Pick<GiftCard, 'amountInitial' | 'usage'>): number | undefined {
  if (card.amountInitial === undefined) return undefined;
  return Math.max(0, roundMoney(card.amountInitial - totalUsed(card)));
}

/** Days left until (and including) the expiry day. 0 = expires today, negative = expired. */
export function daysUntilExpiry(card: Pick<GiftCard, 'expiresOn'>, today: Date): number | undefined {
  const exp = parseISODate(card.expiresOn);
  if (!exp) return undefined;
  return daysBetween(today, exp);
}

export function expiryState(card: Pick<GiftCard, 'expiresOn'>, today: Date): ExpiryState {
  const days = daysUntilExpiry(card, today);
  if (days === undefined) return 'none';
  if (days < 0) return 'expired';
  if (days <= EXPIRING_SOON_DAYS) return 'soon';
  return 'ok';
}

export function cardState(card: GiftCard, today: Date): CardState {
  if (card.status === 'archived') return 'archived';
  if (card.status === 'used') return 'used';
  const remaining = remainingAmount(card);
  if (remaining !== undefined && remaining <= 0) return 'used';
  if (expiryState(card, today) === 'expired') return 'expired';
  return 'active';
}

export function matchesFilter(card: GiftCard, filter: CardFilter, today: Date): boolean {
  const state = cardState(card, today);
  if (filter === 'all') return state !== 'archived';
  return state === filter;
}

/**
 * Soonest expiry first; cards without an expiry date go last; ties by brand.
 * For used/expired lists the same order still reads naturally (oldest first).
 */
export function compareByExpiry(a: GiftCard, b: GiftCard): number {
  const ea = a.expiresOn;
  const eb = b.expiresOn;
  if (ea && eb && ea !== eb) return ea < eb ? -1 : 1;
  if (ea && !eb) return -1;
  if (!ea && eb) return 1;
  return a.brand.localeCompare(b.brand);
}

export function sortByExpiry(cards: readonly GiftCard[]): GiftCard[] {
  return [...cards].sort(compareByExpiry);
}

export function visibleCards(cards: readonly GiftCard[], filter: CardFilter, today: Date): GiftCard[] {
  return sortByExpiry(cards.filter((c) => matchesFilter(c, filter, today)));
}

/** Sum of remaining balances of active cards, per currency. */
export function activeTotals(cards: readonly GiftCard[], today: Date): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const c of cards) {
    if (cardState(c, today) !== 'active') continue;
    const r = remainingAmount(c);
    if (r === undefined) continue;
    totals[c.currency] = roundMoney((totals[c.currency] ?? 0) + r);
  }
  return totals;
}

/** Returns a copy of the card with a usage entry added. Marks it used when the balance hits 0. */
export function recordUsage(card: GiftCard, entry: UsageEntry, now: Date = new Date()): GiftCard {
  const next: GiftCard = { ...card, usage: [...card.usage, entry], updatedAt: now.toISOString() };
  const remaining = remainingAmount(next);
  if (remaining !== undefined && remaining <= 0) next.status = 'used';
  return next;
}

/**
 * When to remind about a card: `daysBefore` each expiry at `hour`:00 local time,
 * only the ones still in the future.
 */
export function reminderTimes(
  card: Pick<GiftCard, 'expiresOn'>,
  now: Date,
  daysBefore: readonly number[] = DEFAULT_REMINDER_DAYS,
  hour = REMINDER_HOUR,
): { daysBefore: number; at: Date }[] {
  const exp = parseISODate(card.expiresOn);
  if (!exp) return [];
  const result: { daysBefore: number; at: Date }[] = [];
  for (const d of daysBefore) {
    const at = addDays(exp, -d);
    at.setHours(hour, 0, 0, 0);
    if (at.getTime() > now.getTime()) result.push({ daysBefore: d, at });
  }
  return result.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Lower-case and drop spaces, hyphens and quote marks, so "Super-Pharm" matches "super pharm". */
function normalizeForSearch(s: string): string {
  return s.toLowerCase().replace(/[\s\-–—'"`׳״.]/g, '');
}

/** True when the query matches the card's name, issuer or one of the places it can be used. */
export function matchesSearch(card: Pick<GiftCard, 'brand' | 'issuer' | 'places'>, query: string): boolean {
  const q = normalizeForSearch(query);
  if (!q) return true;
  return [card.brand, card.issuer, ...(card.places ?? [])].some((s) => !!s && normalizeForSearch(s).includes(q));
}

/** Splits "Fox, Castro\nGolf" into ['Fox', 'Castro', 'Golf'], dropping blanks and duplicates. */
export function splitPlaces(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n،;]/)) {
    const p = raw.trim();
    const key = p.toLowerCase();
    if (p && !seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

/** What a balance read from the gift page means for the card. */
export type BalanceCheck =
  /** The page agrees with the app. */
  | { kind: 'same'; balance: number }
  /** The page shows less: `used` was spent somewhere the app didn't hear about. */
  | { kind: 'lower'; balance: number; used: number }
  /** The page shows more than the app (the site may not have caught up yet): leave the card alone. */
  | { kind: 'higher'; balance: number }
  /** The card had no amount: the page's balance becomes its value. */
  | { kind: 'initial'; balance: number };

/** Compares the balance the gift page shows with what the app has for the card. */
export function compareBalance(card: Pick<GiftCard, 'amountInitial' | 'usage'>, balance: number): BalanceCheck {
  const remaining = remainingAmount(card);
  if (remaining === undefined) return { kind: 'initial', balance };
  const diff = roundMoney(remaining - balance);
  if (Math.abs(diff) < 0.01) return { kind: 'same', balance };
  return diff > 0 ? { kind: 'lower', balance, used: diff } : { kind: 'higher', balance };
}
