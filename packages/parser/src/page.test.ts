/** SYNTHETIC pages only: invented markup and fake codes. */
import { describe, expect, it } from 'vitest';
import { parseGiftPage } from './index';

const now = new Date(2026, 10, 28, 12, 0);

describe('parseGiftPage', () => {
  it('reads a page rendered as plain text', () => {
    const r = parseGiftPage(
      {
        url: 'https://buyme.co.il/gift/abc-fake',
        title: 'קיבלת מתנה!',
        text: 'דנה שלחה לך כרטיס מתנה לפוקס הום\nסכום: 250 ₪\nבתוקף עד 01/06/2028\nקוד שובר: 4455-6677-8899',
      },
      { now },
    );
    expect(r.isGiftCard).toBe(true);
    expect(r.fields).toMatchObject({
      issuer: 'BuyMe',
      brand: 'Fox Home',
      amount: 250,
      currency: 'ILS',
      expiresOn: '2028-06-01',
      code: '4455-6677-8899',
      redeemUrl: 'https://buyme.co.il/gift/abc-fake',
    });
  });

  it('prefers structured data embedded in the page', () => {
    const state = JSON.stringify({
      props: {
        pageProps: {
          voucher: {
            voucher_code: 'ZX81-0042',
            Balance: '180.00',
            currency: 'ils',
            expiration_date: '2029-02-28T23:59:59Z',
            supplierName: 'קסטרו',
          },
        },
      },
    });
    const r = parseGiftPage(
      { url: 'https://gifts.example.com/v/1', text: 'Loading…', json: ['not json {', state] },
      { now },
    );
    expect(r.fields).toMatchObject({
      code: 'ZX81-0042',
      amount: 180,
      currency: 'ILS',
      expiresOn: '2029-02-28',
      brand: 'Castro',
    });
  });

  it('reads the og: meta tags of a page that hides its body', () => {
    const r = parseGiftPage(
      {
        url: 'https://shop.example.com/egift/9',
        meta: { 'og:title': 'Gift card for Zara', 'og:description': 'Worth $75, valid until 31/12/2027' },
      },
      { now },
    );
    expect(r.fields).toMatchObject({ brand: 'Zara', amount: 75, currency: 'USD', expiresOn: '2027-12-31' });
  });

  it('reads a gift page whose details arrive from its API (GoGift-style), in Hebrew', () => {
    // Shape modelled on a real response; every value here is invented.
    const api = JSON.stringify({
      status: 'SUCCESS',
      response: {
        balance: null,
        chargeAmount: '₪55',
        fullDescription: '<ul><li>&nbsp;יש לבחור ספר עד 99 ש&quot;ח&nbsp;</li><li>מימוש של שובר אחד בעסקה</li></ul>',
        currency: { cc: 'ILS', symbol: '₪' },
        customerSupport: { phoneNumber: null },
        cvv: '321',
        description: 'שובר לספר מתנה ברשת צומת ספרים',
        serialNumber: '9900112233445',
        supplierName: 'צומת ספרים',
        title: 'שובר לספר מתנה ברשת צומת ספרים',
        type: 'product',
        validUntil: '30.04.2028',
      },
    });
    const r = parseGiftPage(
      // The page itself hides the code behind "tap to reveal", so the text has no code.
      { url: 'https://giftcard.gogift.co.il/fakeToken', title: 'Go Gift', text: 'השובר שלך ב צומת ספרים\nלחצו לפתיחה', json: [api] },
      { now, lang: 'he' },
    );
    expect(r.isGiftCard).toBe(true);
    expect(r.fields).toMatchObject({
      issuer: 'GoGift',
      brand: 'צומת ספרים',
      code: '9900112233445',
      pin: '321',
      // A product voucher still gets a money value: what it's worth at the store, not what was paid.
      amount: 99,
      currency: 'ILS',
      expiresOn: '2028-04-30',
      redeemUrl: 'https://giftcard.gogift.co.il/fakeToken',
    });
  });

  it('falls back to the price paid when nothing says what a voucher is worth', () => {
    const api = JSON.stringify({ response: { balance: null, chargeAmount: '₪70', supplierName: 'Zara', description: 'Gift voucher' } });
    const r = parseGiftPage({ url: 'https://gifts.example.com/v/2', json: [api] }, { now });
    expect(r.fields).toMatchObject({ brand: 'Zara', amount: 70 });
  });

  it('gives the same fingerprint for the same link and reports an empty page as not found', () => {
    const a = parseGiftPage({ url: 'https://x.example/g/1', text: '' }, { now });
    const b = parseGiftPage({ url: 'https://x.example/g/1', text: 'other text' }, { now });
    expect(a.sourceHash).toBe(b.sourceHash);
    expect(a.isGiftCard).toBe(false);
  });
});
