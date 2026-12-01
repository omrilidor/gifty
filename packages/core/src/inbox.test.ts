import { describe, expect, it } from 'vitest';
import { cardFromInboxItem, createCard, fillFromPage, inboxCardId, planInboxImport, type InboxItem } from './index';

// Synthetic data only.
function item(over: Partial<InboxItem> & { id: string }): InboxItem {
  return {
    status: 'new',
    receivedAt: '2026-11-20T10:00:00.000Z',
    from: 'Example Gifts (example.test)',
    subject: 'You got a gift!',
    fields: {},
    links: [],
    snippet: '',
    sourceHash: `hash-${over.id}`,
    ...over,
  };
}

describe('cardFromInboxItem', () => {
  it('copies the parsed fields into a gmail card', () => {
    const card = cardFromInboxItem(
      item({
        id: 'm1',
        receivedBy: 'Dana',
        fields: { brand: 'Toy Shop', issuer: 'GiftCo', code: '1111222233334444', pin: '1234', amount: 150, expiresOn: '2027-11-20' },
      }),
    );
    expect(card).toMatchObject({
      brand: 'Toy Shop',
      issuer: 'GiftCo',
      code: '1111222233334444',
      pin: '1234',
      barcodeFormat: 'code128',
      amountInitial: 150,
      currency: 'ILS',
      expiresOn: '2027-11-20',
      receivedOn: '2026-11-20',
      receivedBy: 'Dana',
      source: 'gmail',
      sourceHash: 'hash-m1',
    });
    expect(card.redeemUrl).toBeUndefined();
  });

  it('keeps the first link when the code is only behind it, and names the sender', () => {
    const card = cardFromInboxItem(item({ id: 'm2', links: ['https://gift.example.test/g/abc', 'https://example.test/help'] }));
    expect(card.brand).toBe('Example Gifts');
    expect(card.redeemUrl).toBe('https://gift.example.test/g/abc');
    expect(card.barcodeFormat).toBe('none');
    expect(card.code).toBeUndefined();
  });

  it('uses the first place as the brand for a multi-store voucher', () => {
    const card = cardFromInboxItem(item({ id: 'm3', fields: { places: ['Shoe Store', 'Book Store'], issuer: 'GiftCo' } }));
    expect(card.brand).toBe('Shoe Store');
    expect(card.places).toEqual(['Book Store']);
  });
});

describe('planInboxImport', () => {
  it('adds new items oldest first, with fixed card IDs', () => {
    const plan = planInboxImport(
      [
        item({ id: 'b', receivedAt: '2026-11-21T00:00:00.000Z' }),
        item({ id: 'a', receivedAt: '2026-11-20T00:00:00.000Z' }),
        item({ id: 'c', status: 'added' }),
      ],
      [],
    );
    expect(plan.add.map((x) => x.item.id)).toEqual(['a', 'b']);
    expect(plan.add[0].cardId).toBe(inboxCardId({ id: 'a' }));
    expect(plan.duplicates).toEqual([]);
  });

  it('skips gifts already in the wallet or twice in the batch', () => {
    const plan = planInboxImport(
      [
        item({ id: 'x', fields: { code: 'CODE-1' } }),
        item({ id: 'y', receivedAt: '2026-11-22T00:00:00.000Z', fields: { redeemUrl: 'https://gift.example.test/g/1' } }),
        item({ id: 'z', receivedAt: '2026-11-23T00:00:00.000Z', fields: { redeemUrl: 'https://gift.example.test/g/1' } }),
      ],
      [{ id: 'card-1', code: 'CODE-1' }],
    );
    expect(plan.add.map((x) => x.item.id)).toEqual(['y']);
    expect(plan.duplicates.map((d) => [d.item.id, d.cardId])).toEqual([
      ['x', 'card-1'],
      ['z', 'gmail-y'],
    ]);
  });
});

describe('fillFromPage', () => {
  const linkOnly = createCard(cardFromInboxItem(item({ id: 'p', links: ['https://gift.example.test/g/p'] })), 'gmail-p');

  it('fills the empty fields and replaces a guessed brand', () => {
    expect(fillFromPage(linkOnly, { brand: 'Toy Shop', code: '9999', pin: '12', amount: 100, expiresOn: '2027-01-31' }, true)).toEqual({
      brand: 'Toy Shop',
      code: '9999',
      barcodeFormat: 'code128',
      pin: '12',
      amountInitial: 100,
      expiresOn: '2027-01-31',
    });
  });

  it('never overwrites what the card already has', () => {
    const full = { ...linkOnly, brand: 'Real Store', code: '1', pin: '2', amountInitial: 50, expiresOn: '2027-02-01' };
    expect(fillFromPage(full, { brand: 'Other', code: '9', pin: '8', amount: 7, expiresOn: '2030-01-01' }, false)).toEqual({});
  });
});
