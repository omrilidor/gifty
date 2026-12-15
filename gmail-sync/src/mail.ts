/**
 * Turning a Gmail message into a "From Gmail" review item. Pure code (no Apps Script calls), so
 * it's tested on the PC with vitest.
 */
import { fingerprint, type InboxItem } from '@gifty/core';
import { VENDORS, extractUrls, parseGiftMessage, type Lang } from '@gifty/parser';

/** The parts of a Gmail API message we use (users.messages.get, format=full). */
export interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name?: string; value?: string }[];
  /** `data`: base64url text from the REST API; the Apps Script advanced service may give a byte array. */
  body?: { data?: string | number[]; attachmentId?: string };
  parts?: GmailPart[];
}

export interface GmailMessage {
  id?: string;
  internalDate?: string;
  payload?: GmailPart;
}

/** Decodes a part's body (base64url text or bytes) using its charset (Apps Script does the actual decoding). */
export type Decode = (data: string | number[], charset: string) => string;

const KEYWORDS = [
  'מתנה', 'שובר', '"תו קנייה"', '"תווי קנייה"', '"כרטיס מתנה"', '"גיפט קארד"', '"קוד מימוש"',
  '"gift card"', 'giftcard', 'voucher', '"e-gift"', 'egift',
];

/**
 * The Gmail search. Only mail you received: the inbox (which includes the Promotions and Updates
 * tabs), never anything you sent, and never Spam or Trash. Then gift words or known gift senders.
 */
export function buildQuery(days: number): string {
  const domains = [...new Set(VENDORS.flatMap((v) => v.domains))];
  const any = [...KEYWORDS, ...domains.map((d) => `from:${d}`)].join(' ');
  return `in:inbox -from:me newer_than:${days}d {${any}}`;
}

export function header(part: GmailPart | undefined, name: string): string {
  const h = part?.headers?.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h?.value ?? '';
}

function charsetOf(part: GmailPart): string {
  return /charset="?([\w-]+)/i.exec(header(part, 'Content-Type'))?.[1] ?? 'UTF-8';
}

/** The plain-text and HTML bodies (attachments skipped). */
export function extractBodies(payload: GmailPart | undefined, decode: Decode): { text: string; html: string } {
  const out = { text: '', html: '' };
  const walk = (part: GmailPart | undefined) => {
    if (!part) return;
    if (part.parts?.length) {
      part.parts.forEach(walk);
      return;
    }
    if (part.filename || !part.body?.data) return;
    if (part.mimeType === 'text/plain') out.text += decode(part.body.data, charsetOf(part)) + '\n';
    else if (part.mimeType === 'text/html') out.html += decode(part.body.data, charsetOf(part)) + '\n';
  };
  walk(payload);
  return out;
}

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', shy: '' };

/** HTML email → readable text, plus every link target in it. */
export function htmlToText(html: string): { text: string; links: string[] } {
  const links = [...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
  const text = html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d|td|table)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    // Invisible direction marks and zero-width characters.
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n[ ]+/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
  return { text, links };
}

/** Links worth keeping: the gift, not unsubscribe pages, images, social media or mailto. */
function usefulLinks(links: string[]): string[] {
  const seen = new Set<string>();
  return links
    .map((l) => l.trim())
    .filter((l) => /^https?:\/\//i.test(l))
    // A site's home page ("http://www.mailer.example") is never the gift.
    .filter((l) => !/^https?:\/\/[^/?#]+\/?([?#]|$)/i.test(l))
    .filter((l) => !/unsubscribe|removerequest|optout|opt-out|privacy|terms|facebook|instagram|twitter|linkedin|youtube|wa\.me|\.(png|jpe?g|gif|svg)(\?|$)|\/img\d*\//i.test(l))
    .filter((l) => (seen.has(l) ? false : (seen.add(l), true)));
}

/** "GoGift <noreply@gogift.co.il>" → "GoGift (gogift.co.il)". The address itself isn't kept. */
export function senderLabel(from: string): string {
  const m = /^\s*"?([^"<]*?)"?\s*<[^@>]*@([^>]+)>/.exec(from);
  if (m) return m[1] ? `${m[1].trim()} (${m[2].trim()})` : m[2].trim();
  const domain = /@([\w.-]+)/.exec(from)?.[1];
  return domain ?? from.trim();
}

/** Wording that only a gift you received uses (unlike "a gift with every purchase"). */
const GIFT_WORDING =
  /קיבלת מתנה|קיבלת שובר|קיבלת כרטיס|שלחו לך|שובר דיגיטלי|שובר מתנה|כרטיס מתנה|כרטיס שי|גיפט ?קארד|גיפט ?כארד|תו(?:ו)? קנייה|תו שי|קוד מימוש|קוד השובר|קוד שובר|מימוש השובר|למימוש המתנה|לקבלת המתנה|gift ?card|e-?gift|gift voucher|you(?:'ve| have) (?:received|got) a gift|sent you a gift|your gift/i;
/** Shop promotions, which also say "gift" and "₪". */
const PROMOTION =
  /בקני(?:י)?ה מעל|לכל רוכש|במתנה ב(?:קנייה|רכישה)|\d+\s?%|מבצע|הנחה|משלוח חינם|קופון הנחה|\bsale\b|% off|free shipping|discount|limited time/i;

/** Stricter than the parser alone: Gmail is full of promotions that mention gifts and prices. */
export function looksLikeReceivedGift(text: string, hasCode: boolean): boolean {
  if (!GIFT_WORDING.test(text)) return false;
  return hasCode || !PROMOTION.test(text);
}

export interface ToItemOptions {
  decode: Decode;
  /** Today as YYYY-MM-DD: cards that already expired are skipped. */
  today: string;
  now?: Date;
  lang?: Lang;
  receivedBy?: string;
}

/** A review item for a gift card email, or null if it isn't one (or already expired). */
export function toInboxItem(msg: GmailMessage, opts: ToItemOptions): Omit<InboxItem, 'id'> | null {
  const subject = header(msg.payload, 'Subject');
  const { text, html } = extractBodies(msg.payload, opts.decode);
  const fromHtml = html ? htmlToText(html) : { text: '', links: [] };
  const body = text.trim() || fromHtml.text;
  const links = usefulLinks([...extractUrls(text), ...fromHtml.links]);
  const all = [subject, body, ...links].join('\n');
  const parsed = parseGiftMessage(all, { source: 'gmail', lang: opts.lang ?? 'he', now: opts.now });
  if (!looksLikeReceivedGift(`${subject}\n${body}`, !!parsed.fields.code)) return null;
  // A discount coupon ("40% הנחה", a code, no money on it) is added only by pasting it (owner decision).
  if (parsed.fields.discount !== undefined && parsed.fields.amount === undefined) return null;
  // Clear gift wording plus a link is enough even from an unknown sender: someone reviews it anyway.
  if (!parsed.isGiftCard && !parsed.fields.code && !parsed.fields.redeemUrl) return null;
  const fields = { ...parsed.fields };
  if (fields.expiresOn && fields.expiresOn < opts.today) return null;
  if (fields.redeemUrl && !links.includes(fields.redeemUrl)) links.unshift(fields.redeemUrl);
  else if (fields.redeemUrl) links.sort((a, b) => (a === fields.redeemUrl ? -1 : b === fields.redeemUrl ? 1 : 0));
  const received = Number(msg.internalDate);
  return {
    status: 'new',
    receivedAt: new Date(Number.isFinite(received) && received > 0 ? received : Date.now()).toISOString(),
    from: senderLabel(header(msg.payload, 'From')).slice(0, 120),
    subject: subject.slice(0, 200),
    fields,
    links: links.slice(0, 5),
    snippet: body.slice(0, 1500),
    // The code, or else the gift link, identifies the gift better than the email text does.
    sourceHash: fingerprint('gmail', fields.code ?? fields.redeemUrl ?? msg.id ?? subject),
    ...(opts.receivedBy ? { receivedBy: opts.receivedBy } : {}),
  };
}
