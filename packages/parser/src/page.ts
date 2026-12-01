import { fingerprint, toISODate } from '@gifty/core';
import { extractAmount, extractBalance, extractDates, parseGiftMessage, type ParsedFields, type ParseResult } from './parse';
import { displayName, findVendors, vendorByName, type Lang } from './vendors';

/** What the app's hidden browser collects from a gift card page. */
export interface PageSnapshot {
  url: string;
  title?: string;
  /** <meta> name/property → content, e.g. "og:title". */
  meta?: Record<string, string>;
  /** The page's visible text (document.body.innerText). */
  text?: string;
  /** Raw contents of JSON <script> tags (ld+json, __NEXT_DATA__, app state…). */
  json?: string[];
}

// Keys in embedded JSON that usually hold each field (compared lower-case, without _ and -).
const KEY_EXPIRY = /^(expir\w*|validuntil|validto|validthru|validity\w*|enddate|expdate|duedate|tokef)$/;
const KEY_AMOUNT = /^(amount|sum|facevalue|cardvalue|voucheramount|giftamount|initialamount|originalamount)$/;
/** What's left on the card now (also the face value when nothing else gives one). */
const KEY_BALANCE = /^(balance|voucherbalance|cardbalance|remainingbalance|currentbalance|availablebalance|remainingamount|availableamount|amountleft|balanceamount|yitra)$/;
const KEY_CODE = /^(code|vouchercode|voucherno|vouchernumber|cardnumber|cardno|giftcode|couponcode|redeemcode|redemptioncode|barcode|barcodevalue|coupon|serialnumber|serialno|serial)$/;
const KEY_PIN = /^(pin|pincode|cvv|securitycode)$/;
const KEY_BRAND = /^(brand|brandname|supplier|suppliername|storename|businessname|merchant|merchantname|vendorname|shopname)$/;
const KEY_CURRENCY = /^(currency|currencycode|cc|iso)$/;
/** What the sender paid: only used when nothing says what the card is worth. */
const KEY_PRICE = /^(chargeamount|price|paidamount|purchaseamount|totalprice|cost)$/;
/** Free text about the gift ("pick a book up to ₪108"), read for its value. */
const KEY_TEXT = /^(description|fulldescription|shortdescription|details|terms|title|subtitle|productname|benefit)$/;

interface JsonFields {
  expiresOn?: string;
  amount?: number;
  balance?: number;
  price?: number;
  /** Descriptions found in the data, HTML removed. */
  texts: string[];
  code?: string;
  pin?: string;
  brand?: string;
  currency?: string;
}

function normKey(k: string): string {
  return k.toLowerCase().replace(/[_\-\s]/g, '');
}

function toDate(v: unknown): string | undefined {
  if (typeof v === 'number' && v > 1e9) {
    const d = new Date(v > 1e12 ? v : v * 1000); // ms or seconds since 1970
    return Number.isNaN(d.getTime()) ? undefined : toISODate(d);
  }
  if (typeof v !== 'string') return undefined;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return extractDates(v, new Date())[0]?.iso;
}

function toAmount(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v.replace(/[^\d.]/g, '')) : v;
  return typeof n === 'number' && n > 0 && n < 100000 ? n : undefined;
}

/** Like toAmount, but 0 is a real answer ("nothing left"). */
function toBalance(v: unknown): number | undefined {
  const n = typeof v === 'string' && v.trim() ? Number(v.replace(/[^\d.]/g, '')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 100000 ? n : undefined;
}

/** "<li>&nbsp;עד 108 ש&quot;ח</li>" → "עד 108 ש"ח". */
function stripHtml(s: string): string {
  return s
    .replace(/<(br|\/li|\/p|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** Walks embedded JSON and picks the first plausible value for each field. */
function searchJson(blobs: string[]): JsonFields {
  const out: JsonFields = { texts: [] };
  let visited = 0;
  const walk = (node: unknown, depth: number) => {
    if (depth > 12 || visited++ > 20000 || node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    for (const [rawKey, v] of Object.entries(node as Record<string, unknown>)) {
      const k = normKey(rawKey);
      if (!out.expiresOn && KEY_EXPIRY.test(k)) out.expiresOn = toDate(v);
      else if (out.amount === undefined && KEY_AMOUNT.test(k)) out.amount = toAmount(v);
      else if (out.balance === undefined && KEY_BALANCE.test(k)) out.balance = toBalance(v);
      else if (out.price === undefined && KEY_PRICE.test(k)) out.price = toAmount(v);
      else if (KEY_TEXT.test(k) && typeof v === 'string' && v.length <= 5000 && out.texts.length < 10) {
        out.texts.push(stripHtml(v));
      } else if (!out.code && KEY_CODE.test(k) && (typeof v === 'string' || typeof v === 'number')) {
        const s = String(v).trim();
        if (s.length >= 4 && s.length <= 40 && /\d/.test(s) && !/^https?:/i.test(s)) out.code = s;
      } else if (!out.pin && KEY_PIN.test(k) && (typeof v === 'string' || typeof v === 'number')) {
        const s = String(v).trim();
        if (/^\d{3,8}$/.test(s)) out.pin = s;
      } else if (!out.brand && KEY_BRAND.test(k) && typeof v === 'string' && v.trim().length >= 2 && v.length <= 60) {
        out.brand = v.trim();
      } else if (!out.currency && KEY_CURRENCY.test(k) && typeof v === 'string' && /^[A-Z]{3}$/i.test(v.trim())) {
        out.currency = v.trim().toUpperCase();
      }
      if (typeof v === 'object') walk(v, depth + 1);
    }
  };
  for (const blob of blobs) {
    try {
      walk(JSON.parse(blob), 0);
    } catch {
      // Not valid JSON (e.g. a JS assignment); skip it.
    }
  }
  return out;
}

/**
 * Turns what the hidden browser saw on a gift card page into card fields.
 * Structured data in the page wins over guesses from its text; the page URL is the redeem link.
 */
export function parseGiftPage(page: PageSnapshot, options: { now?: Date; lang?: Lang } = {}): ParseResult {
  const { now = new Date(), lang = 'en' } = options;
  const meta = page.meta ?? {};
  const headline = [page.title, meta['og:title'], meta['og:description'], meta['description'], meta['twitter:title']]
    .filter((s): s is string => !!s)
    .join('\n');
  const text = [headline, page.text ?? ''].join('\n');
  const fromText = parseGiftMessage(text, { source: 'share', now, lang });
  const fromJson = searchJson(page.json ?? []);

  const fields: ParsedFields = { ...fromText.fields, redeemUrl: page.url };
  if (fromJson.expiresOn) fields.expiresOn = fromJson.expiresOn;
  if (fromJson.amount !== undefined) fields.amount = fromJson.amount;
  // The current balance: from the data, else from words like "יתרה: ₪120" on the page.
  const balance = fromJson.balance ?? extractBalance(text);
  if (balance !== undefined) fields.balance = balance;
  // Only a balance on the page: for a new card that's the best guess at its value.
  if (fields.amount === undefined && balance) fields.amount = balance;
  // Every card gets a money value. Voucher for a product ("a book up to ₪108"): use what it's
  // worth at the store; failing that, what the sender paid.
  if (fields.amount === undefined) {
    const worth = extractAmount(fromJson.texts.join('\n'));
    if (worth) {
      fields.amount = worth.amount;
      if (worth.currency) fields.currency ??= worth.currency;
    } else if (fromJson.price !== undefined) {
      fields.amount = fromJson.price;
    }
  }
  if (fromJson.currency) fields.currency = fromJson.currency;
  if (fromJson.code) fields.code = fromJson.code;
  if (fromJson.pin) fields.pin = fromJson.pin;
  if (fromJson.brand) {
    const v = vendorByName(fromJson.brand);
    if (v?.issuer) fields.issuer ??= displayName(v, lang);
    else fields.brand = v ? displayName(v, lang) : fromJson.brand;
  }
  // The site itself tells us the issuer (buyme.co.il → BuyMe).
  const site = findVendors('', [page.url])[0]?.vendor;
  if (site?.issuer) fields.issuer = displayName(site, lang);
  else if (site && !fields.brand) fields.brand = displayName(site, lang);
  if (fields.brand && fields.brand === fields.issuer) delete fields.brand;

  const found = ['code', 'amount', 'expiresOn', 'brand'].filter((k) => fields[k as keyof ParsedFields] !== undefined);
  return {
    // The user gave us this link as a gift card, so any real detail counts.
    isGiftCard: found.length > 0,
    confidence: Math.min(1, fromText.confidence + found.length * 0.1),
    fields,
    // Same link = same card, however the page text changes.
    sourceHash: fingerprint('link', page.url),
  };
}
