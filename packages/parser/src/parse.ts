import { fingerprint, makeDate, toISODate, type CardSource } from '@gifty/core';
import { findVendor } from './vendors';

export interface ParsedFields {
  brand?: string;
  issuer?: string;
  code?: string;
  pin?: string;
  amount?: number;
  currency?: string;
  /** YYYY-MM-DD */
  expiresOn?: string;
  redeemUrl?: string;
}

export interface ParseResult {
  /** True when we're confident enough to create a card (or offer it for review). */
  isGiftCard: boolean;
  /** 0..1 */
  confidence: number;
  fields: ParsedFields;
  /** Fingerprint of the message, for dedupe. */
  sourceHash: string;
}

export interface ParseOptions {
  source?: CardSource;
  /** Sender address / phone, folded into the fingerprint. */
  sender?: string;
  /** Used to resolve 2-digit years and to prefer future dates. Defaults to now. */
  now?: Date;
}

// ---------- keyword tables (lower-case; Hebrew has no case) ----------

const GIFT_KEYWORDS = [
  'gift card', 'giftcard', 'gift voucher', 'e-gift', 'egift', 'voucher', 'gift code', 'store credit',
  'כרטיס מתנה', 'כרטיס מתנה דיגיטלי', 'שובר', 'שובר מתנה', 'תו קנייה', 'תווי קנייה', 'גיפט קארד', 'גיפטקארד',
  'קיבלת מתנה', 'שלחו לך מתנה', 'מתנה מ',
];

const EXPIRY_LABELS = [
  'valid until', 'valid thru', 'valid through', 'expires on', 'expires', 'expiry date', 'expiration date',
  'expiry', 'exp.', 'exp:', 'use by',
  'בתוקף עד', 'תוקף עד', 'תוקף:', 'תוקף השובר', 'תאריך תפוגה', 'תאריך תוקף', 'ניתן לממש עד', 'למימוש עד', 'עד לתאריך',
];

const CODE_LABELS = [
  'voucher code', 'gift code', 'redemption code', 'claim code', 'card number', 'card no', 'coupon code',
  'voucher number', 'code',
  'קוד שובר', 'קוד מימוש', 'קוד הטבה', 'קוד קופון', 'מספר שובר', "מס' שובר", 'מספר כרטיס', "מס' כרטיס", 'מספר השובר', 'קוד',
];

const PIN_LABELS = ['pin code', 'pin', 'cvv', 'security code', 'קוד סודי', 'קוד אבטחה', 'סיסמה', 'סיסמא', 'pin:'];

// ---------- extractors ----------

const URL_RE = /https?:\/\/[^\s<>"'()]+/gi;

export function extractUrls(text: string): string[] {
  return (text.match(URL_RE) ?? []).map((u) => u.replace(/[.,;:!?]+$/, ''));
}

function pickRedeemUrl(urls: string[]): string | undefined {
  const scored = urls
    .filter((u) => !/unsubscribe|privacy|terms|facebook|instagram|twitter|linkedin|youtube|wa\.me/i.test(u))
    .map((u) => ({ u, s: /gift|voucher|redeem|coupon|card|claim|buyme|שובר/i.test(u) ? 2 : 1 }));
  scored.sort((a, b) => b.s - a.s);
  return scored[0]?.u;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  '₪': 'ILS', 'ש"ח': 'ILS', 'ש״ח': 'ILS', 'שח': 'ILS', 'שקל': 'ILS', 'שקלים': 'ILS', 'nis': 'ILS', 'ils': 'ILS',
  '$': 'USD', 'usd': 'USD', '€': 'EUR', 'eur': 'EUR', '£': 'GBP', 'gbp': 'GBP',
};

const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?`;
const CUR_BEFORE = String.raw`(₪|\$|€|£|NIS|ILS|USD|EUR|GBP)`;
const CUR_AFTER = String.raw`(₪|ש["״]ח|שח|שקלים|שקל|NIS|ILS|USD|EUR|GBP|\$|€|£)`;

export function extractAmount(text: string): { amount: number; currency: string } | undefined {
  const candidates: { amount: number; currency: string; index: number }[] = [];
  const before = new RegExp(`${CUR_BEFORE}\\s?${NUM}`, 'gi');
  const after = new RegExp(`${NUM}\\s?${CUR_AFTER}`, 'gi');
  for (const m of text.matchAll(before)) {
    candidates.push({ amount: toNumber(m[2], m[3]), currency: currencyOf(m[1]), index: m.index ?? 0 });
  }
  for (const m of text.matchAll(after)) {
    candidates.push({ amount: toNumber(m[1], m[2]), currency: currencyOf(m[3]), index: m.index ?? 0 });
  }
  const valid = candidates.filter((c) => c.amount > 0 && c.amount < 100000);
  if (!valid.length) return undefined;
  // The face value is almost always the first amount mentioned.
  valid.sort((a, b) => a.index - b.index);
  return { amount: valid[0].amount, currency: valid[0].currency };
}

function toNumber(intPart: string, frac?: string): number {
  return Number(intPart.replace(/,/g, '') + (frac ? `.${frac}` : ''));
}

function currencyOf(sym: string): string {
  return CURRENCY_SYMBOLS[sym.toLowerCase()] ?? CURRENCY_SYMBOLS[sym] ?? 'ILS';
}

const DATE_RE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g;

interface FoundDate {
  iso: string;
  index: number;
}

/** All dates in the text, day-first (Israeli/European format) unless written YYYY-MM-DD. */
export function extractDates(text: string, now: Date): FoundDate[] {
  const found: FoundDate[] = [];
  for (const m of text.matchAll(DATE_RE)) {
    let date: Date | undefined;
    if (m[1]) {
      date = makeDate(Number(m[1]), Number(m[2]), Number(m[3]));
    } else {
      let year = Number(m[6]);
      if (m[6].length === 2) year += Math.floor(now.getFullYear() / 100) * 100;
      date = makeDate(year, Number(m[5]), Number(m[4]));
    }
    if (date) found.push({ iso: toISODate(date), index: m.index ?? 0 });
  }
  return found;
}

function extractExpiry(text: string, lower: string, now: Date): { iso: string; labelled: boolean } | undefined {
  const dates = extractDates(text, now);
  if (!dates.length) return undefined;
  // A date that comes shortly after an expiry label wins.
  for (const label of EXPIRY_LABELS) {
    let from = 0;
    for (;;) {
      const i = lower.indexOf(label, from);
      if (i < 0) break;
      const d = dates.find((x) => x.index >= i && x.index - i <= label.length + 25);
      if (d) return { iso: d.iso, labelled: true };
      from = i + label.length;
    }
  }
  // Otherwise the latest date: vouchers usually mention the purchase date and the expiry.
  const latest = dates.reduce((a, b) => (a.iso > b.iso ? a : b));
  return { iso: latest.iso, labelled: false };
}

/** A token that looks like a gift card code: 4+ alphanumerics, optionally in groups. */
const CODE_TOKEN = /^[\s:：#\-–—.]*([A-Z0-9](?:[A-Z0-9]|[- ](?=[A-Z0-9])){3,39})/i;

function looksLikeCode(token: string): boolean {
  const compact = token.replace(/[- ]/g, '');
  if (compact.length < 4) return false;
  if (!/\d/.test(compact)) return false; // real codes almost always contain digits
  if (/^\d{1,2}[./-]\d{1,2}/.test(token)) return false; // a date
  return true;
}

function extractLabelled(text: string, lower: string, labels: string[], max: number): string | undefined {
  for (const label of labels) {
    let from = 0;
    for (;;) {
      const i = lower.indexOf(label, from);
      if (i < 0) break;
      // "PIN code" / "security code" label the PIN, not the card code.
      if (/(pin|security)\s?$/.test(lower.slice(Math.max(0, i - 10), i))) {
        from = i + label.length;
        continue;
      }
      const rest = text.slice(i + label.length, i + label.length + max + 10);
      const m = CODE_TOKEN.exec(rest);
      if (m) {
        const token = m[1].trim().replace(/\s+/g, ' ');
        if (looksLikeCode(token)) return token.slice(0, max);
      }
      from = i + label.length;
    }
  }
  return undefined;
}

function extractPin(text: string, lower: string): string | undefined {
  for (const label of PIN_LABELS) {
    const i = lower.indexOf(label);
    if (i < 0) continue;
    const m = /^[\s:：#\-]*(\d{3,8})\b/.exec(text.slice(i + label.length, i + label.length + 20));
    if (m) return m[1];
  }
  return undefined;
}

// ---------- main entry ----------

export function parseGiftMessage(text: string, options: ParseOptions = {}): ParseResult {
  const now = options.now ?? new Date();
  const lower = text.toLowerCase();
  const urls = extractUrls(text);
  const textNoUrls = text.replace(URL_RE, ' ');
  const lowerNoUrls = textNoUrls.toLowerCase();

  const hasKeyword = GIFT_KEYWORDS.some((k) => lower.includes(k));
  const vendor = findVendor(text, urls);
  const amount = extractAmount(textNoUrls);
  const expiry = extractExpiry(textNoUrls, lowerNoUrls, now);
  const pin = extractPin(textNoUrls, lowerNoUrls);
  let code = extractLabelled(textNoUrls, lowerNoUrls, CODE_LABELS, 40);
  if (code && pin && code.replace(/\D/g, '') === pin) code = undefined;
  const redeemUrl = pickRedeemUrl(urls);

  let confidence = 0;
  if (hasKeyword) confidence += 0.4;
  if (vendor) confidence += vendor.issuer ? 0.2 : 0.1;
  if (code) confidence += 0.25;
  if (amount) confidence += 0.1;
  if (expiry) confidence += expiry.labelled ? 0.15 : 0.05;
  if (redeemUrl && !code) confidence += 0.05;
  confidence = Math.min(1, Math.round(confidence * 100) / 100);

  const fields: ParsedFields = {
    brand: vendor && !vendor.issuer ? vendor.name : undefined,
    issuer: vendor?.issuer ? vendor.name : undefined,
    code,
    pin,
    amount: amount?.amount,
    currency: amount?.currency,
    expiresOn: expiry?.iso,
    redeemUrl,
  };
  for (const k of Object.keys(fields) as (keyof ParsedFields)[]) {
    if (fields[k] === undefined) delete fields[k];
  }

  return {
    isGiftCard: hasKeyword ? confidence >= 0.5 : confidence >= 0.6,
    confidence,
    fields,
    sourceHash: fingerprint(options.source, options.sender, text),
  };
}
