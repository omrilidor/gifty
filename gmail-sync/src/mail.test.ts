/** SYNTHETIC emails only: invented senders, links and codes, laid out like real gift emails. */
import { describe, expect, it } from 'vitest';
import { toFields } from './firestore';
import { buildQuery, htmlToText, looksLikeReceivedGift, senderLabel, toInboxItem, type GmailMessage, type GmailPart } from './mail';

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');
const decode = (data: string | number[]) =>
  (Array.isArray(data) ? Buffer.from(data) : Buffer.from(data, 'base64url')).toString('utf8');
const now = new Date(2026, 10, 29, 12, 0);
const opts = { decode, today: '2026-11-29', now, lang: 'he' as const };

const part = (mimeType: string, body: string, extra: Partial<GmailPart> = {}): GmailPart => ({
  mimeType,
  headers: [{ name: 'Content-Type', value: `${mimeType}; charset="UTF-8"` }],
  body: { data: b64(body) },
  ...extra,
});

const message = (from: string, subject: string, parts: GmailPart[]): GmailMessage => ({
  id: 'msg1',
  internalDate: String(new Date(2026, 10, 20).getTime()),
  payload: {
    mimeType: 'multipart/alternative',
    headers: [
      { name: 'From', value: from },
      { name: 'Subject', value: subject },
    ],
    parts,
  },
});

describe('Gmail search', () => {
  it('only looks at received mail in the inbox, for gift words or known gift senders', () => {
    const q = buildQuery(3);
    expect(q.startsWith('in:inbox -from:me newer_than:3d {')).toBe(true);
    expect(q).toContain('"gift card"');
    expect(q).toContain('from:gogift.co.il');
  });
});

describe('reading an email', () => {
  it('reads a body handed over as bytes (the Apps Script Gmail service does that)', () => {
    const bytes = [...Buffer.from('דנה כהן קיבלת מתנה!\nhttps://giftcard.gogift.co.il/FakeTok2', 'utf8')];
    const msg = message('Matrix <noreply@gogift.co.il>', 'קיבלת מתנה!', [part('text/plain', '', { body: { data: bytes } })]);
    const item = toInboxItem(msg, opts);
    expect(item?.links[0]).toBe('https://giftcard.gogift.co.il/FakeTok2');
  });

  it('keeps a gift email that only has a link (the code is behind it)', () => {
    const msg = message('Matrix <noreply@gogift.co.il>', 'דנה כהן קיבלת מתנה!', [
      part('text/plain', 'דנה כהן קיבלת מתנה!\nלצפייה במתנה [https://giftcard.gogift.co.il/FakeTok1]\nBuilt in Tel Aviv [https://x.mjt.lu/img2/abc/content]'),
      part('text/html', '<p>here\'s your gift</p><a href="https://x.mjt.lu/lnk/FAKE">לצפייה במתנה</a>'),
    ]);
    const item = toInboxItem(msg, opts);
    expect(item).toMatchObject({
      status: 'new',
      from: 'Matrix (gogift.co.il)',
      subject: 'דנה כהן קיבלת מתנה!',
      fields: { issuer: 'GoGift', redeemUrl: 'https://giftcard.gogift.co.il/FakeTok1' },
      receivedAt: new Date(2026, 10, 20).toISOString(),
    });
    expect(item!.links[0]).toBe('https://giftcard.gogift.co.il/FakeTok1');
    expect(item!.links).toContain('https://x.mjt.lu/lnk/FAKE');
    // Tracking images aren't links worth keeping.
    expect(item!.links.some((l) => l.includes('/img2/'))).toBe(false);
  });

  it('reads the code, PIN, amount and expiry from an HTML-only email', () => {
    const msg = message('Shop <orders@shop.example>', 'הקוד שלך', [
      part(
        'text/html',
        '<div>הקוד למימוש תו קנייה בשווי 200&nbsp;&#8362; הינו:</div><div>קוד: 5555-6666-7777-8888,</div><div>קוד אימות: 123,</div><div>תוקף: 03/30</div>',
      ),
    ]);
    expect(toInboxItem(msg, opts)?.fields).toMatchObject({
      code: '5555-6666-7777-8888',
      pin: '123',
      amount: 200,
      expiresOn: '2030-03-31',
    });
  });

  it('skips promotions that mention gifts and prices', () => {
    const msg = message('Fashion <news@fashion.example>', 'מתנה מחכה לך!', [
      part('text/html', '<p>מבצע סוף עונה: מתנה בקנייה מעל 300 ₪ ו-20% הנחה על הכל!</p>'),
    ]);
    expect(toInboxItem(msg, opts)).toBeNull();
  });

  it('skips discount coupons (those are added only by pasting them)', () => {
    const body =
      'הקוד האישי שלכם 90000012345678 להנחה של 40% בכל הסניפים, עד 31/12/2026.\nההטבה אינה תקפה ברכישת כרטיס מתנה.';
    expect(toInboxItem(message('Shop <news@shop.example>', 'הטבה אישית', [part('text/plain', body)]), opts)).toBeNull();
  });

  it('skips cards that already expired', () => {
    const msg = message('Gifts <no-reply@gifts.example>', 'קיבלת כרטיס מתנה', [
      part('text/plain', 'קיבלת כרטיס מתנה בשווי 100 ₪. קוד שובר: 9999-0000-1111 בתוקף עד 01/01/2025'),
    ]);
    expect(toInboxItem(msg, opts)).toBeNull();
  });

  it('ignores attachments and never keeps the sender’s address', () => {
    const msg = message('"Dana" <dana.private@mail.example>', 'Fwd: קבלת שובר דיגיטלי מתנה', [
      part('text/plain', 'שלום, לקבלת המתנה יש למסור את הקוד שמופיע בלינק: https://gifts.example/u/Zz9'),
      { mimeType: 'application/pdf', filename: 'x.pdf', body: { attachmentId: 'att1' } },
    ]);
    const item = toInboxItem(msg, opts)!;
    expect(item.from).toBe('Dana (mail.example)');
    expect(JSON.stringify(item)).not.toContain('dana.private');
    expect(item.fields.redeemUrl).toBe('https://gifts.example/u/Zz9');
  });
});

describe('helpers', () => {
  it('turns HTML into text and collects links', () => {
    const r = htmlToText('<style>p{}</style><p>שלום&nbsp;&amp; ברוכים&#x21;</p><a href="https://a.example/?x=1&amp;y=2">x</a>');
    expect(r.text).toBe('שלום & ברוכים!\nx');
    expect(r.links).toEqual(['https://a.example/?x=1&y=2']);
  });

  it('labels senders by name and domain', () => {
    expect(senderLabel('GoGift <noreply@gogift.co.il>')).toBe('GoGift (gogift.co.il)');
    expect(senderLabel('noreply@shop.example')).toBe('shop.example');
  });

  it('tells a received gift from a promotion', () => {
    expect(looksLikeReceivedGift('קיבלת מתנה! לצפייה במתנה', false)).toBe(true);
    expect(looksLikeReceivedGift('מתנה בקנייה מעל 200 ₪', false)).toBe(false);
    expect(looksLikeReceivedGift('כרטיס מתנה במבצע', true)).toBe(true);
  });

  it('encodes values for Firestore', () => {
    expect(toFields({ a: 'x', n: 3, d: 1.5, b: true, z: null, u: undefined, l: ['y'], m: { k: 1 } })).toEqual({
      a: { stringValue: 'x' },
      n: { integerValue: '3' },
      d: { doubleValue: 1.5 },
      b: { booleanValue: true },
      z: { nullValue: null },
      l: { arrayValue: { values: [{ stringValue: 'y' }] } },
      m: { mapValue: { fields: { k: { integerValue: '1' } } } },
    });
  });
});
