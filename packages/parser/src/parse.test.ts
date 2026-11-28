/**
 * All messages here are SYNTHETIC: invented layouts with fake codes. Real samples belong in
 * the git-ignored /samples folder and must never be committed.
 */
import { describe, expect, it } from 'vitest';
import { extractAmount, extractDates, parseGiftMessage } from './index';

const now = new Date(2026, 10, 28, 12, 0);

describe('Hebrew SMS', () => {
  it('parses a multi-store voucher SMS', () => {
    const sms =
      'היי! קיבלת כרטיס מתנה BuyMe על סך 250 ש"ח מדנה. קוד שובר: 7731-4402-9915 בתוקף עד 31/12/2027. למימוש: https://buyme.co.il/v/abc123';
    const r = parseGiftMessage(sms, { source: 'sms', now });
    expect(r.isGiftCard).toBe(true);
    expect(r.fields).toEqual({
      issuer: 'BuyMe',
      code: '7731-4402-9915',
      amount: 250,
      currency: 'ILS',
      expiresOn: '2027-12-31',
      redeemUrl: 'https://buyme.co.il/v/abc123',
    });
  });

  it('parses a store card with PIN and a 2-digit year', () => {
    const sms = 'שופרסל: תו קנייה בסך ₪100 נטען עבורך. מספר כרטיס 6001 2345 6789 0123 קוד סודי: 4821. תוקף: 15.06.28';
    const r = parseGiftMessage(sms, { source: 'sms', now });
    expect(r.isGiftCard).toBe(true);
    expect(r.fields.brand).toBe('Shufersal');
    expect(r.fields.code).toBe('6001 2345 6789 0123');
    expect(r.fields.pin).toBe('4821');
    expect(r.fields.amount).toBe(100);
    expect(r.fields.expiresOn).toBe('2028-06-15');
  });

  it('ignores a regular bank SMS', () => {
    const sms = 'בוצעה עסקה בכרטיס 1234 בסך 89.90 ש"ח בתאריך 27/11/26 בסופרמרקט. לפרטים: https://bank.example/tx';
    const r = parseGiftMessage(sms, { source: 'sms', now });
    expect(r.isGiftCard).toBe(false);
  });

  it('ignores a one-time login code', () => {
    const r = parseGiftMessage('קוד האימות שלך הוא 483920. אין למסור קוד זה לאף אחד', { source: 'sms', now });
    expect(r.isGiftCard).toBe(false);
  });
});

describe('Hebrew free text', () => {
  it('reads store, amount, expiry and code from a casual sentence', () => {
    const r = parseGiftMessage('קיבלתי כרטיס מתנה לפוקס בשווי 200 שקל, בתוקף עד 31.12.2027. הקוד שלך הוא: 55512345', { now });
    expect(r.fields).toMatchObject({
      brand: 'Fox',
      amount: 200,
      currency: 'ILS',
      expiresOn: '2027-12-31',
      code: '55512345',
    });
    expect(r.isGiftCard).toBe(true);
  });

  it('keeps an unknown store name as written', () => {
    const r = parseGiftMessage('שובר מתנה למסעדת הדג הכחול על סך 150 ש\'\'ח', { now });
    expect(r.fields.brand).toBe('מסעדת הדג הכחול');
    expect(r.fields.amount).toBe(150);
    expect(r.fields.currency).toBe('ILS');
  });

  it('reads Hebrew month names', () => {
    const r = parseGiftMessage('תו קנייה לקסטרו, ניתן לממש עד 15 במרץ 2028', { now });
    expect(r.fields.brand).toBe('Castro');
    expect(r.fields.expiresOn).toBe('2028-03-15');
  });

  it('reads an amount without a currency after an amount word', () => {
    expect(parseGiftMessage('גיפט קארד בשווי 300', { now }).fields).toMatchObject({ amount: 300 });
    expect(parseGiftMessage('גיפט קארד בשווי 300', { now }).fields.currency).toBeUndefined();
  });

  it('lists several places a voucher can be used', () => {
    const r = parseGiftMessage(
      'כרטיס מתנה של BuyMe על סך 400 ₪. ניתן לממש ברשתות: פוקס, קסטרו, גולף ורנואר. קוד: 9988-7766',
      { now },
    );
    expect(r.fields.issuer).toBe('BuyMe');
    expect(r.fields.brand).toBe('Fox');
    expect(r.fields.places).toEqual(['Castro', 'Golf', 'Renuar']);
    expect(r.fields.code).toBe('9988-7766');
  });

  it('keeps store names in Hebrew for a Hebrew app and finds several stores', () => {
    const r = parseGiftMessage('300 שקלים בסופר פארם ופוקס ללא תוקף', { now, lang: 'he' });
    expect(r.fields).toMatchObject({ brand: 'סופר-פארם', places: ['פוקס'], amount: 300, currency: 'ILS' });
    expect(r.fields.expiresOn).toBeUndefined();
  });

  it('prefers a known chain when several phrases could name the store', () => {
    const r = parseGiftMessage('שובר לספר מתנה ברשת צומת ספרים', { now, lang: 'he' });
    expect(r.fields.brand).toBe('צומת ספרים');
  });

  it('reads the "ניתן להנות עד" expiry wording', () => {
    expect(parseGiftMessage('השובר שלך ב פוקס. ניתן להנות עד 01.02.2028', { now }).fields).toMatchObject({
      brand: 'Fox',
      expiresOn: '2028-02-01',
    });
  });

  it('does not see "ace" inside other words', () => {
    expect(parseGiftMessage('Gift card for a place you love, code 12345678', { now }).fields.brand).not.toBe('ACE');
  });
});

describe('English email', () => {
  it('parses a gift card email with labelled expiry and PIN code', () => {
    const email = `Hi there,
You've received an e-gift card from Sam!
Amount: $50.00
Gift code: X7KQ-92PL-55MZ
PIN code: 1234
Purchased 01/11/2026. Valid until 2027-11-01.
Redeem online: https://shop.example.com/redeem?c=X7KQ
Unsubscribe: https://shop.example.com/unsubscribe`;
    const r = parseGiftMessage(email, { source: 'gmail', now });
    expect(r.isGiftCard).toBe(true);
    expect(r.fields.code).toBe('X7KQ-92PL-55MZ');
    expect(r.fields.pin).toBe('1234');
    expect(r.fields.amount).toBe(50);
    expect(r.fields.currency).toBe('USD');
    expect(r.fields.expiresOn).toBe('2027-11-01');
    expect(r.fields.redeemUrl).toBe('https://shop.example.com/redeem?c=X7KQ');
  });

  it('ignores a newsletter that mentions gift cards but has no card', () => {
    const r = parseGiftMessage('Holiday sale! Gift cards make the perfect present. Shop now.', { now });
    expect(r.isGiftCard).toBe(false);
  });
});

describe('helpers', () => {
  it('reads amounts with thousands separators and symbols on either side', () => {
    expect(extractAmount('סך של 1,500 ₪')).toEqual({ amount: 1500, currency: 'ILS' });
    expect(extractAmount('worth €25.5')).toEqual({ amount: 25.5, currency: 'EUR' });
    expect(extractAmount('no money here')).toBeUndefined();
  });

  it('reads English month names', () => {
    expect(extractDates('Valid until December 31, 2027', now).map((d) => d.iso)).toEqual(['2027-12-31']);
    expect(extractDates('expires 5 Jan 2028', now).map((d) => d.iso)).toEqual(['2028-01-05']);
  });

  it('reads dates day-first and rejects impossible ones', () => {
    expect(extractDates('05/03/2027 and 31/02/2027', now).map((d) => d.iso)).toEqual(['2027-03-05']);
  });

  it('gives the same fingerprint for the same message', () => {
    const a = parseGiftMessage('Gift card code ABC12345', { source: 'sms', sender: 'Shop', now });
    const b = parseGiftMessage('gift card  code abc12345', { source: 'sms', sender: 'Shop', now });
    expect(a.sourceHash).toBe(b.sourceHash);
  });
});
