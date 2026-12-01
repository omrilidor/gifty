import { describe, expect, it } from 'vitest';
import {
  activeTotals,
  cardState,
  compareBalance,
  createCard,
  daysUntilExpiry,
  expiryState,
  fingerprint,
  makeDate,
  parseISODate,
  recordUsage,
  reminderTimes,
  remainingAmount,
  toISODate,
  visibleCards,
  type GiftCard,
} from './index';

const today = new Date(2026, 10, 28, 15, 30); // 28 Nov 2026, 15:30 local

function card(partial: Partial<GiftCard> & { id: string }): GiftCard {
  return createCard(
    { brand: partial.id, currency: 'ILS', barcodeFormat: 'none', source: 'manual', ...partial },
    partial.id,
    today,
  );
}

describe('dates', () => {
  it('round-trips ISO dates in local time', () => {
    expect(toISODate(parseISODate('2026-02-28')!)).toBe('2026-02-28');
  });
  it('rejects impossible dates', () => {
    expect(makeDate(2026, 2, 31)).toBeUndefined();
    expect(parseISODate('2026-13-01')).toBeUndefined();
    expect(parseISODate('not a date')).toBeUndefined();
  });
});

describe('expiry', () => {
  it('counts calendar days regardless of time of day', () => {
    expect(daysUntilExpiry({ expiresOn: '2026-11-28' }, today)).toBe(0);
    expect(daysUntilExpiry({ expiresOn: '2026-11-29' }, today)).toBe(1);
    expect(daysUntilExpiry({ expiresOn: '2026-11-27' }, today)).toBe(-1);
  });
  it('classifies expiry state', () => {
    expect(expiryState({ expiresOn: undefined }, today)).toBe('none');
    expect(expiryState({ expiresOn: '2026-11-28' }, today)).toBe('soon');
    expect(expiryState({ expiresOn: '2026-12-28' }, today)).toBe('soon');
    expect(expiryState({ expiresOn: '2026-12-29' }, today)).toBe('ok');
    expect(expiryState({ expiresOn: '2026-11-01' }, today)).toBe('expired');
  });
});

describe('balance and state', () => {
  it('tracks remaining balance and marks fully used cards', () => {
    let c = card({ id: 'a', amountInitial: 100 });
    c = recordUsage(c, { id: 'u1', at: today.toISOString(), amount: 40.5 }, today);
    expect(remainingAmount(c)).toBe(59.5);
    expect(cardState(c, today)).toBe('active');
    c = recordUsage(c, { id: 'u2', at: today.toISOString(), amount: 59.5 }, today);
    expect(remainingAmount(c)).toBe(0);
    expect(c.status).toBe('used');
    expect(cardState(c, today)).toBe('used');
  });
  it('treats cards without an amount as having unknown balance', () => {
    expect(remainingAmount(card({ id: 'b' }))).toBeUndefined();
  });
  it('derives expired from the date', () => {
    expect(cardState(card({ id: 'c', expiresOn: '2026-01-01' }), today)).toBe('expired');
  });
});

describe('sorting and filtering', () => {
  const cards = [
    card({ id: 'no-expiry' }),
    card({ id: 'later', expiresOn: '2027-06-01' }),
    card({ id: 'expired', expiresOn: '2026-01-01' }),
    card({ id: 'soon', expiresOn: '2026-12-05' }),
    card({ id: 'used', expiresOn: '2026-12-01', status: 'used' }),
    card({ id: 'archived', status: 'archived' }),
  ];

  it('shows active cards soonest-expiry first, no-expiry last', () => {
    expect(visibleCards(cards, 'active', today).map((c) => c.id)).toEqual(['soon', 'later', 'no-expiry']);
  });
  it('filters used and expired', () => {
    expect(visibleCards(cards, 'used', today).map((c) => c.id)).toEqual(['used']);
    expect(visibleCards(cards, 'expired', today).map((c) => c.id)).toEqual(['expired']);
  });
  it('"all" hides archived cards', () => {
    expect(visibleCards(cards, 'all', today).map((c) => c.id)).not.toContain('archived');
  });
  it('sums active balances per currency', () => {
    const list = [
      card({ id: 'x', amountInitial: 100 }),
      card({ id: 'y', amountInitial: 50.25 }),
      card({ id: 'z', amountInitial: 20, currency: 'USD' }),
      card({ id: 'old', amountInitial: 999, expiresOn: '2025-01-01' }),
    ];
    expect(activeTotals(list, today)).toEqual({ ILS: 150.25, USD: 20 });
  });
});

describe('reminders', () => {
  it('reminds 30 and 7 days before and on the expiry day, at 09:00, skipping past ones', () => {
    const times = reminderTimes({ expiresOn: '2026-12-06' }, today);
    // 30 days before (6 Nov) is past
    expect(times.map((t) => t.daysBefore)).toEqual([7, 0]);
    expect(times[0].at.getDate()).toBe(29);
    expect(times[0].at.getHours()).toBe(9);
    expect(times[0].at.getMinutes()).toBe(0);
    expect(times[1].at.getMonth()).toBe(11);
    expect(times[1].at.getDate()).toBe(6);
    expect(times[1].at.getHours()).toBe(9);
    // 7 days before 5 Dec is 28 Nov 09:00, already past at 15:30, so it is dropped
    const sameWeek = reminderTimes({ expiresOn: '2026-12-05' }, today);
    expect(sameWeek.map((t) => t.daysBefore)).toEqual([0]);
  });

  it('reminds on the expiry day only before 09:00 that day', () => {
    const early = new Date(2026, 11, 6, 8, 59);
    expect(reminderTimes({ expiresOn: '2026-12-06' }, early).map((t) => t.daysBefore)).toEqual([0]);
    const late = new Date(2026, 11, 6, 9, 0);
    expect(reminderTimes({ expiresOn: '2026-12-06' }, late)).toEqual([]);
  });
});

describe('fingerprint', () => {
  it('ignores whitespace and case differences', () => {
    expect(fingerprint('Your Code:  ABC 123')).toBe(fingerprint('your code: abc 123'));
    expect(fingerprint('a')).not.toBe(fingerprint('b'));
  });
});

describe('compareBalance', () => {
  const base = card({ id: 'bal', amountInitial: 200 });
  it('spots money spent outside the app', () => {
    expect(compareBalance(base, 120)).toEqual({ kind: 'lower', balance: 120, used: 80 });
    const used = recordUsage(base, { id: 'u', at: today.toISOString(), amount: 50 }, today);
    expect(compareBalance(used, 150)).toEqual({ kind: 'same', balance: 150 });
    expect(compareBalance(used, 149.995)).toEqual({ kind: 'same', balance: 149.995 });
    expect(compareBalance(used, 0)).toEqual({ kind: 'lower', balance: 0, used: 150 });
  });
  it('leaves the card alone when the page shows more', () => {
    expect(compareBalance(base, 250)).toEqual({ kind: 'higher', balance: 250 });
  });
  it('gives a card without an amount the page balance', () => {
    expect(compareBalance(card({ id: 'none' }), 75)).toEqual({ kind: 'initial', balance: 75 });
  });
});
