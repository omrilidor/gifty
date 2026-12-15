import { fingerprint, makeDate, toISODate, type CardSource } from '@gifty/core';
import { displayName, findVendors, vendorByName, type Lang } from './vendors';

export interface ParsedFields {
  brand?: string;
  issuer?: string;
  /** Other places the card can be used. */
  places?: string[];
  code?: string;
  pin?: string;
  amount?: number;
  /** What's left on the card now, only when a gift page says so (e.g. "Balance: ₪120"). */
  balance?: number;
  /** Only set when the text names a currency. */
  currency?: string;
  /** YYYY-MM-DD */
  expiresOn?: string;
  redeemUrl?: string;
  /** Percent off, when the text is a discount coupon ("40% הנחה") rather than money on a card. */
  discount?: number;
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
  /** Language for known store names ("סופר-פארם" vs "Super-Pharm"). Defaults to English. */
  lang?: Lang;
}

// ---------- keyword tables (lower-case; Hebrew has no case) ----------

const GIFT_KEYWORDS = [
  'gift card', 'giftcard', 'gift voucher', 'e-gift', 'egift', 'voucher', 'gift code', 'store credit',
  'כרטיס מתנה', 'כרטיס מתנה דיגיטלי', 'כרטיס נטען', 'שובר', 'שובר מתנה', 'תו קנייה', 'תווי קנייה', 'תו שי',
  'גיפט קארד', 'גיפטקארד', 'גיפט כארד', 'קיבלת מתנה', 'שלחו לך מתנה', 'מתנה מ', 'כרטיס שי',
];

const EXPIRY_LABELS = [
  'valid until', 'valid thru', 'valid through', 'valid till', 'expires on', 'expires', 'expiry date',
  'expiration date', 'expiry', 'exp.', 'exp:', 'use by',
  'בתוקף עד', 'בתוקף לגבי', 'תוקף עד', 'תוקף:', 'תוקף השובר', 'תוקף הכרטיס', 'תאריך תפוגה', 'תאריך תוקף',
  'ניתן לממש עד', 'ניתן להשתמש עד', 'ניתן להנות עד', 'ניתן ליהנות עד', 'להנות עד', 'ליהנות עד',
  'תוקף למימוש השובר', 'תוקף למימוש', 'למימוש עד', 'עד לתאריך', 'עד תאריך', 'פג תוקף', 'יפוג', 'תוקף',
];

const CODE_LABELS = [
  'voucher code', 'gift code', 'redemption code', 'claim code', 'card number', 'card no', 'coupon code',
  'voucher number', 'code',
  'קוד שובר', 'קוד השובר', 'קוד מימוש', 'קוד המימוש', 'קוד הטבה', 'קוד קופון', 'קוד הכרטיס', 'קוד מתנה',
  'מספר שובר', "מס' שובר", 'מספר כרטיס', "מס' כרטיס", 'מספר השובר', 'מספר הכרטיס', 'ברקוד', 'קוד',
];

const PIN_LABELS = [
  'pin code', 'pin', 'cvv', 'security code', 'verification code',
  'קוד סודי', 'קוד אבטחה', 'קוד אימות', 'ספרות אבטחה', 'סיסמה', 'סיסמא', 'pin:',
];

// ---------- extractors ----------

// Brackets end a link too: plain-text emails write links as "[https://…]".
const URL_RE = /https?:\/\/[^\s<>"'()[\]]+/gi;

export function extractUrls(text: string): string[] {
  return (text.match(URL_RE) ?? []).map((u) => u.replace(/[.,;:!?]+$/, ''));
}

/** Words before a link to a branch list or the terms, never the gift: "לרשימת הסניפים >> https://…". */
const NOT_GIFT_LINK_BEFORE = /(?:סניפ|חנויות|תקנון|תנאי|branches|store\s+list|store\s+locator|stores|terms)[^\n]{0,15}$/i;

/** Links in the text that aren't introduced as a branch list or terms. */
function giftLinks(text: string, urls: string[]): string[] {
  return urls.filter((u) => {
    const i = text.indexOf(u);
    return i < 0 || !NOT_GIFT_LINK_BEFORE.test(text.slice(Math.max(0, i - 40), i));
  });
}

function pickRedeemUrl(urls: string[]): string | undefined {
  const scored = urls
    .filter((u) => !/unsubscribe|privacy|terms|facebook|instagram|twitter|linkedin|youtube|wa\.me/i.test(u))
    .map((u) => ({ u, s: /gift|voucher|redeem|coupon|card|claim|buyme|שובר/i.test(u) ? 2 : 1 }));
  scored.sort((a, b) => b.s - a.s);
  return scored[0]?.u;
}

const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?`;
const SHEKEL = String.raw`ש(?:["״”]|'{1,2}|׳{1,2})?ח`;
const CUR_BEFORE = String.raw`(₪|\$|€|£|NIS|ILS|USD|EUR|GBP)`;
const CUR_AFTER = String.raw`(₪|${SHEKEL}|שקלים|שקל|NIS|ILS|USD|EUR|GBP|\$|€|£)`;
/** Words that introduce an amount even without a currency: "בשווי 200", "Amount: 50". */
const AMOUNT_LABEL = String.raw`(?:על\s+סך|בסך|סך|בשווי|שווי|סכום|בסכום|ערך|amount|value|worth|balance)(?:\s+של)?\s*[:：]?\s*`;

function currencyOf(sym: string): string {
  const s = sym.toLowerCase();
  if (s.startsWith('ש') || s === '₪' || s === 'nis' || s === 'ils') return 'ILS';
  if (s === '$' || s === 'usd') return 'USD';
  if (s === '€' || s === 'eur') return 'EUR';
  if (s === '£' || s === 'gbp') return 'GBP';
  return 'ILS';
}

/**
 * A purchase limit or condition, not the card's value: "לקנייה אחת עד 5,000 ₪", "בקנייה מעל 300 ₪".
 * "Up to" alone may still be the value ("ספר עד 99 ש"ח"), so it counts only after a purchase word.
 */
const SPEND_LIMIT_BEFORE =
  /(?:(?:קנייה|קניה|רכישה|עסקה|purchase|order)[^\n]{0,15}(?:עד|up\s+to)|מעל|לפחות|מינימום|over|above|at\s+least|minimum|spend)\s*[-־]?\s*$/i;

export function extractAmount(text: string): { amount: number; currency?: string } | undefined {
  const candidates: { amount: number; currency?: string; index: number }[] = [];
  const before = new RegExp(`${CUR_BEFORE}\\s?${NUM}`, 'gi');
  const after = new RegExp(`${NUM}\\s?${CUR_AFTER}`, 'gi');
  for (const m of text.matchAll(before)) {
    candidates.push({ amount: toNumber(m[2], m[3]), currency: currencyOf(m[1]), index: m.index ?? 0 });
  }
  for (const m of text.matchAll(after)) {
    candidates.push({ amount: toNumber(m[1], m[2]), currency: currencyOf(m[3]), index: m.index ?? 0 });
  }
  const valid = candidates.filter(
    (c) => c.amount > 0 && c.amount < 100000 && !SPEND_LIMIT_BEFORE.test(text.slice(Math.max(0, c.index - 30), c.index)),
  );
  if (!valid.length) {
    // No currency anywhere: accept a number right after an amount word.
    const m = new RegExp(`${AMOUNT_LABEL}${NUM}(?![\\d./-])`, 'i').exec(text);
    if (m) {
      const amount = toNumber(m[1], m[2]);
      if (amount > 0 && amount < 100000) return { amount };
    }
    return undefined;
  }
  // The face value is almost always the first amount mentioned.
  valid.sort((a, b) => a.index - b.index);
  return { amount: valid[0].amount, currency: valid[0].currency };
}

/** "יתרה: ₪120", "יתרה לניצול 120 ש"ח", "Remaining balance: 120.50". */
const BALANCE_LABEL = String.raw`(?:יתרה(?:\s+(?:לניצול|לשימוש|נוכחית|עדכנית|בכרטיס|בשובר))?|(?:current\s+|remaining\s+|available\s+)?balance)\s*[:：]?\s*`;

/** The card's current balance, when the text names it. A bare number right after the label counts. */
export function extractBalance(text: string): number | undefined {
  const label = new RegExp(BALANCE_LABEL, 'gi');
  for (const m of text.matchAll(label)) {
    const rest = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 30);
    const withCurrency = new RegExp(String.raw`^(?:${CUR_BEFORE}\s?${NUM}|${NUM}\s?${CUR_AFTER})`, 'i').exec(rest);
    const bare = new RegExp(String.raw`^${NUM}(?![\d./-])`).exec(rest);
    let amount: number | undefined;
    if (withCurrency) {
      amount = withCurrency[2] !== undefined ? toNumber(withCurrency[2], withCurrency[3]) : toNumber(withCurrency[4], withCurrency[5]);
    } else if (bare) {
      amount = toNumber(bare[1], bare[2]);
    }
    if (amount !== undefined && amount >= 0 && amount < 100000) return amount;
  }
  return undefined;
}

/** A discount coupon's percent: "40% הנחה", "הנחה של 40%", "40% off". */
export function extractDiscount(text: string): number | undefined {
  const m = /(?<![\d.])(\d{1,2})\s?%\s*(?:הנחה|off|discount)|(?:הנחה\s+של|discount\s+of)\s*(\d{1,2})\s?%/i.exec(text);
  const pct = m ? Number(m[1] ?? m[2]) : undefined;
  return pct && pct > 0 && pct < 100 ? pct : undefined;
}

function toNumber(intPart: string, frac?: string): number {
  return Number(intPart.replace(/,/g, '') + (frac ? `.${frac}` : ''));
}

// ---------- dates ----------

const MONTHS: [RegExp, number][] = [
  [/^(ינואר|jan(uary)?)$/i, 1],
  [/^(פברואר|feb(ruary)?)$/i, 2],
  [/^(מרץ|מרס|mar(ch)?)$/i, 3],
  [/^(אפריל|apr(il)?)$/i, 4],
  [/^(מאי|may)$/i, 5],
  [/^(יוני|jun(e)?)$/i, 6],
  [/^(יולי|jul(y)?)$/i, 7],
  [/^(אוגוסט|aug(ust)?)$/i, 8],
  [/^(ספטמבר|sep(t|tember)?)$/i, 9],
  [/^(אוקטובר|oct(ober)?)$/i, 10],
  [/^(נובמבר|nov(ember)?)$/i, 11],
  [/^(דצמבר|dec(ember)?)$/i, 12],
];
const MONTH_WORD = String.raw`(ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;

function monthNumber(word: string): number | undefined {
  return MONTHS.find(([re]) => re.test(word))?.[1];
}

const DATE_RE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g;
/** "31 בדצמבר 2026", "31 December 2026", "ה-31 לדצמבר 2026". */
const DAY_MONTH_YEAR_RE = new RegExp(String.raw`(?<!\d)(\d{1,2})\s*[בל]?[-־]?\s*${MONTH_WORD}\.?,?\s+(\d{4})`, 'gi');
/** "December 31, 2026". */
const MONTH_DAY_YEAR_RE = new RegExp(String.raw`${MONTH_WORD}\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})`, 'gi');
/** The same without a year: "17 בדצמבר", "December 17". */
const DAY_MONTH_RE = new RegExp(String.raw`(?<!\d)(\d{1,2})\s*[בל]?[-־]?\s*${MONTH_WORD}(?![a-z֐-׿])`, 'gi');
const MONTH_DAY_RE = new RegExp(String.raw`(?<![a-z])${MONTH_WORD}\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?![\d:])`, 'gi');

interface FoundDate {
  iso: string;
  index: number;
}

/** All dates in the text, day-first (Israeli/European format) unless written YYYY-MM-DD. */
export function extractDates(text: string, now: Date): FoundDate[] {
  const found: FoundDate[] = [];
  const push = (date: Date | undefined, index: number) => {
    if (date && !found.some((f) => f.index === index)) found.push({ iso: toISODate(date), index });
  };
  for (const m of text.matchAll(DATE_RE)) {
    if (m[1]) {
      push(makeDate(Number(m[1]), Number(m[2]), Number(m[3])), m.index ?? 0);
    } else {
      let year = Number(m[6]);
      if (m[6].length === 2) year += Math.floor(now.getFullYear() / 100) * 100;
      push(makeDate(year, Number(m[5]), Number(m[4])), m.index ?? 0);
    }
  }
  for (const m of text.matchAll(DAY_MONTH_YEAR_RE)) {
    const month = monthNumber(m[2]);
    if (month) push(makeDate(Number(m[3]), month, Number(m[1])), m.index ?? 0);
  }
  for (const m of text.matchAll(MONTH_DAY_YEAR_RE)) {
    const month = monthNumber(m[1]);
    if (month) push(makeDate(Number(m[3]), month, Number(m[2])), m.index ?? 0);
  }
  // "בין 14 ל־17 בדצמבר" (short offers often skip the year): only when no date has one.
  if (!found.length) {
    for (const m of text.matchAll(DAY_MONTH_RE)) {
      const month = monthNumber(m[2]);
      if (month) push(nearestYear(month, Number(m[1]), now), m.index ?? 0);
    }
    for (const m of text.matchAll(MONTH_DAY_RE)) {
      const month = monthNumber(m[1]);
      if (month) push(nearestYear(month, Number(m[2]), now), m.index ?? 0);
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

/** A day and month with no year: this year, unless that was long ago (then it's next year's). */
function nearestYear(month: number, day: number, now: Date): Date | undefined {
  const thisYear = makeDate(now.getFullYear(), month, day);
  if (!thisYear) return undefined;
  const longAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
  return thisYear < longAgo ? makeDate(now.getFullYear() + 1, month, day) : thisYear;
}

/** Deadlines that aren't the card's expiry: "you can change your choice until 15/05/22". */
const NOT_EXPIRY_BEFORE = /(לשנות|לבחור|בחירת|בחירתך|להזמין|change|choose|order)[^\n]{0,30}$/i;
/** Lines that carry the email's own date, e.g. a forwarded message's header. */
const HEADER_LINE = /^\s*(date|sent|on .+ wrote|תאריך|נשלח|בתאריך)\b|wrote:|כתב\/ה:|^\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*,/i;
/** Card expiry written as month/year only, like on a credit card: "תוקף: 11/31". */
const MONTH_YEAR_RE = /^[\s:：\-–]*(0?[1-9]|1[0-2])\s*[/.\-]\s*(\d{4}|\d{2})(?![\d/.\-])/;

function lineAt(text: string, index: number): string {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  const end = text.indexOf('\n', index);
  return text.slice(start, end < 0 ? undefined : end);
}

function extractExpiry(text: string, lower: string, now: Date): { iso: string; labelled: boolean } | undefined {
  const dates = extractDates(text, now);
  // A date that comes shortly after an expiry label wins.
  for (const label of EXPIRY_LABELS) {
    let from = 0;
    for (;;) {
      const i = lower.indexOf(label, from);
      if (i < 0) break;
      from = i + label.length;
      if (NOT_EXPIRY_BEFORE.test(lower.slice(Math.max(0, i - 40), i))) continue;
      const d = dates.find((x) => x.index >= i && x.index - i <= label.length + 25);
      if (d) return { iso: d.iso, labelled: true };
      // "תוקף: 11/31" → the card works until the end of November 2031.
      const my = MONTH_YEAR_RE.exec(text.slice(i + label.length, i + label.length + 15));
      if (my) {
        let year = Number(my[2]);
        if (my[2].length === 2) year += Math.floor(now.getFullYear() / 100) * 100;
        return { iso: toISODate(new Date(year, Number(my[1]), 0)), labelled: true };
      }
    }
  }
  // Otherwise the latest date (vouchers usually mention the purchase date and the expiry),
  // leaving out email header dates and other deadlines.
  const candidates = dates.filter(
    (d) => !HEADER_LINE.test(lineAt(text, d.index)) && !NOT_EXPIRY_BEFORE.test(lower.slice(Math.max(0, d.index - 40), d.index)),
  );
  if (!candidates.length) return undefined;
  const latest = candidates.reduce((a, b) => (a.iso > b.iso ? a : b));
  return { iso: latest.iso, labelled: false };
}

// ---------- code / PIN ----------

/**
 * Filler words allowed between a label and the code: "הקוד שלך הוא: 1234", "your code is 1234",
 * "הקוד האישי שלכם 1234", "קוד ההטבה האישי: 1234".
 */
const FILLER = String.raw`(?:(?:שלך|שלכם|שלכן|הוא|היא|הינו|הנו|הינה|האישי|אישי|ההטבה|הקופון|is|for|personal)[\s:：\-–]*)*`;
/**
 * A token that looks like a gift card code: 4+ alphanumerics, optionally in groups. Marks some
 * senders put in front of the code ("$$61230011…") aren't part of it.
 */
const CODE_TOKEN = new RegExp(String.raw`^[\s:：#\-–—.]*${FILLER}[$*]*([A-Z0-9](?:[A-Z0-9]|[- ](?=[A-Z0-9])){3,39})`, 'i');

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
      const rest = text.slice(i + label.length, i + label.length + max + 30);
      const m = CODE_TOKEN.exec(rest);
      if (m) {
        // A code stops at a line break, and "1234 בתוקף" shouldn't pull in following words.
        const token = m[1].split(/\n/)[0].trim().replace(/\s+/g, ' ');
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
    const m = new RegExp(String.raw`^[\s:：#\-]*${FILLER}(\d{3,8})\b`).exec(text.slice(i + label.length, i + label.length + 30));
    if (m) return m[1];
  }
  return undefined;
}

// ---------- where it can be used ----------

/** Words that end a store name: "לפוקס בסך 200", "for Fox valid until". */
const NAME_STOP = new Set([
  'בסך', 'על', 'סך', 'בשווי', 'שווי', 'עד', 'בתוקף', 'תוקף', 'קוד', 'מספר', 'מאת', 'ממני', 'שנטען', 'נטען',
  'שקיבלת', 'קיבלת', 'מתנה', 'ברשת', 'בסניפי', 'ללא', 'בלי', 'ש"ח', 'ש״ח', 'שח', 'בלבד', 'ניתן', 'למימוש', 'לשימוש', 'וניתן', 'הכרטיס', 'השובר',
  'worth', 'valid', 'code', 'from', 'with', 'of', 'expires', 'until', 'is', 'and', 'the', 'pin',
]);
/** Phrases that are not a store: "לשימוש באתר", "תו קנייה לכל הרשתות". */
const NOT_A_NAME = /^(?:ה?אתר|ה?אפליקציה|כל|ה?רשת|ה?רשתות|ה?חנות|ה?חנויות|ה?קופה|שימוש|מימוש|קנייה|רכישה|מתנה|you|your|use|online|store|stores)$/i;
/** "רכישת כרטיס מתנה", "קניית מוצרים": an action, not a store. */
const NOT_A_NAME_START = /^(?:ה?רכישת|ה?קניית|ה?רכישה|ה?קנייה|ה?כרטיס|ה?שובר|ה?מתנה|ה?הנחה|ה?מוצרי?)(?:\s|$)/;

const SINGLE_CUES = [
  // "השובר שלך בצומת ספרים" (how gift pages label the store)
  String.raw`(?:השובר|הכרטיס|המתנה|הזיכוי)\s+(?:שלך|שלכם|שלכן)\s+ב[-־]?\s*`,
  String.raw`(?:כרטיס\s+מתנה|כרטיס\s+שי|שובר\s+מתנה|שובר|תו\s+קנייה|תו\s+שי|גיפט\s*קארד)\s+(?:ל|של|ב)[-־]?`,
  // Not "ההטבה אינה תקפה ברכישת כרטיס מתנה" (where it can't be used).
  String.raw`(?<!(?:אינה|אינו|אינם|לא|not)\s+)(?:לשימוש|למימוש|לממש|להשתמש|לרכישה|לרכישות|תקף|תקפה|ניתן\s+לממש|ניתן\s+להשתמש)\s+ב(?:רשת|חנות|סניפי)?\s*[-־]?`,
  String.raw`(?:valid|redeemable|usable|to\s+use|use\s+it)\s+at\s+`,
  String.raw`(?:gift\s+card|voucher|e-?gift)\s+(?:for|to|at)\s+`,
  // "שובר לספר מתנה ברשת צומת ספרים"
  String.raw`(?<![֐-׿])ברשת\s+`,
];
/** "ניתן לממש ברשתות: פוקס, קסטרו וגולף" → a list of places. */
const LIST_CUE = String.raw`(?:ברשתות|בחנויות|בבתי\s+העסק|ברשתות\s+הבאות|בחנויות\s+הבאות|valid\s+at\s+the\s+following\s+stores|participating\s+stores)\s*[:：]?\s*`;

function cleanName(raw: string): string | undefined {
  const words: string[] = [];
  for (const w of raw.trim().split(/\s+/)) {
    const bare = w.replace(/[.,;:!?()"״]+$/, '');
    if (!bare || NAME_STOP.has(bare.toLowerCase()) || /^\d/.test(bare)) break;
    words.push(bare);
    if (words.length === 3 || bare !== w) break; // punctuation ends the name
  }
  const name = words.join(' ').replace(/^[-־]/, '').trim();
  if (name.length < 2 || NOT_A_NAME.test(name) || NOT_A_NAME_START.test(name)) return undefined;
  return name;
}

function canonical(name: string, lang: Lang): string {
  const v = vendorByName(name);
  return v ? displayName(v, lang) : name;
}

function extractPlaces(text: string, lang: Lang): { brand?: string; places: string[] } {
  const list = new RegExp(`${LIST_CUE}([^\\n.!?]{2,200})`, 'i').exec(text);
  if (list) {
    const parts = list[1]
      .split(/\s*(?:,|،|\/|\s+and\s+|\s+ו(?=[֐-׿]{2}))\s*/i)
      .map((p) => cleanName(p))
      .filter((p): p is string => !!p)
      .map((p) => canonical(p, lang));
    if (parts.length) return { brand: parts[0], places: parts.slice(1) };
  }
  // Several phrases may name a store; a known chain beats a guess.
  const names: string[] = [];
  for (const cue of SINGLE_CUES) {
    const m = new RegExp(`${cue}([^\\n]{2,60})`, 'i').exec(text);
    const name = m && cleanName(m[1]);
    if (name) names.push(name);
  }
  const best = names.find((n) => vendorByName(n)) ?? names[0];
  return best ? { brand: canonical(best, lang), places: [] } : { places: [] };
}

// ---------- main entry ----------

export function parseGiftMessage(text: string, options: ParseOptions = {}): ParseResult {
  const now = options.now ?? new Date();
  const lang = options.lang ?? 'en';
  const lower = text.toLowerCase();
  const urls = extractUrls(text);
  const textNoUrls = text.replace(URL_RE, ' ');
  const lowerNoUrls = textNoUrls.toLowerCase();

  const hasKeyword = GIFT_KEYWORDS.some((k) => lower.includes(k));
  const vendors = findVendors(textNoUrls, urls);
  const issuerVendor = vendors.find((v) => v.vendor.issuer)?.vendor;
  const issuerName = issuerVendor && displayName(issuerVendor, lang);
  const brandVendors = vendors.filter((v) => !v.vendor.issuer).map((v) => displayName(v.vendor, lang));
  const phrase = extractPlaces(textNoUrls, lang);
  const amount = extractAmount(textNoUrls);
  const expiry = extractExpiry(textNoUrls, lowerNoUrls, now);
  const pin = extractPin(textNoUrls, lowerNoUrls);
  let code = extractLabelled(textNoUrls, lowerNoUrls, CODE_LABELS, 40);
  if (code && pin && code.replace(/\D/g, '') === pin) code = undefined;
  const redeemUrl = pickRedeemUrl(giftLinks(text, urls));
  const discount = extractDiscount(textNoUrls);

  // A store named in a phrase ("לפוקס") beats one merely mentioned; other known chains become places.
  let brand: string | undefined = phrase.brand ?? brandVendors[0];
  if (brand && brand === issuerName) brand = undefined;
  const places = [...phrase.places, ...brandVendors].filter(
    (p, i, all) => p !== brand && p !== issuerName && all.indexOf(p) === i,
  );

  let confidence = 0;
  if (hasKeyword) confidence += 0.4;
  if (issuerVendor) confidence += 0.2;
  else if (brand) confidence += 0.1;
  if (code) confidence += 0.25;
  if (amount) confidence += 0.1;
  if (expiry) confidence += expiry.labelled ? 0.15 : 0.05;
  if (redeemUrl && !code) confidence += 0.05;
  confidence = Math.min(1, Math.round(confidence * 100) / 100);

  const fields: ParsedFields = {
    brand,
    issuer: issuerName,
    places: places.length ? places : undefined,
    code,
    pin,
    amount: amount?.amount,
    currency: amount?.currency,
    expiresOn: expiry?.iso,
    redeemUrl,
    discount,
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
