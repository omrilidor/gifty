import { splitPlaces } from './cards';
import { toISODate } from './dates';
import { DEFAULT_CURRENCY, type GiftCard, type GiftCardInput } from './model';

/**
 * Gift card emails found by the Gmail script (`households/{id}/inbox/{gmailMessageId}`).
 * The app turns each new one into a card by itself (owner decision) and marks it added.
 */

/** new = not handled yet; added / dismissed are kept so the script never re-adds the email. */
export type InboxStatus = 'new' | 'added' | 'dismissed';

/** What the parser found in the email (same shape as the parser's ParsedFields). */
export interface InboxFields {
  brand?: string;
  issuer?: string;
  places?: string[];
  code?: string;
  pin?: string;
  amount?: number;
  currency?: string;
  /** YYYY-MM-DD */
  expiresOn?: string;
  redeemUrl?: string;
}

export interface InboxItem {
  /** The Gmail message ID. */
  id: string;
  status: InboxStatus;
  /** ISO timestamp when the email arrived. */
  receivedAt: string;
  /** Sender's display name and domain, e.g. "GoGift (gogift.co.il)". Never the full address. */
  from: string;
  subject: string;
  fields: InboxFields;
  /** Links from the email, best guess first. The code is often only behind one of them. */
  links: string[];
  /** The start of the email's text, to show in the review list. */
  snippet: string;
  /** Same idea as GiftCard.sourceHash: spots the same gift arriving twice. */
  sourceHash: string;
  /** Whose Gmail it came from (the name set in the script's config). */
  receivedBy?: string;
  /** Set when added: the card it became. */
  cardId?: string;
}

/** Items not handled yet, newest first. */
export function pendingInbox(items: InboxItem[]): InboxItem[] {
  return items.filter((i) => i.status === 'new').sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** The card made from an inbox item. Fixed, so two phones adding the same email write the same card. */
export function inboxCardId(item: Pick<InboxItem, 'id'>): string {
  return `gmail-${item.id}`;
}

/** "GoGift (gogift.co.il)" → "GoGift". */
function senderName(from: string): string | undefined {
  return from.replace(/\s*\([^)]*\)\s*$/, '').trim() || undefined;
}

/** The card for a gift email. A link-only email (code behind the link) keeps the link to read later. */
export function cardFromInboxItem(item: InboxItem): GiftCardInput {
  const f = item.fields;
  const places = splitPlaces((f.places ?? []).join(','));
  // A store card names the brand; a multi-store voucher may only name a list of places or the issuer.
  const brand = f.brand ?? places.shift() ?? f.issuer ?? senderName(item.from) ?? (item.subject.trim() || 'Gift card');
  const received = new Date(item.receivedAt);
  return {
    brand,
    issuer: f.issuer,
    places: places.filter((p) => p !== brand).length ? places.filter((p) => p !== brand) : undefined,
    code: f.code,
    pin: f.pin,
    barcodeFormat: f.code ? 'code128' : 'none',
    redeemUrl: f.redeemUrl ?? (f.code ? undefined : item.links[0]),
    amountInitial: f.amount,
    // All cards are in shekels.
    currency: DEFAULT_CURRENCY,
    expiresOn: f.expiresOn,
    receivedOn: Number.isNaN(received.getTime()) ? undefined : toISODate(received),
    receivedBy: item.receivedBy,
    source: 'gmail',
    sourceHash: item.sourceHash,
  };
}

export interface InboxImportPlan {
  /** New gifts to add, oldest first, with the card ID to use. */
  add: { item: InboxItem; cardId: string }[];
  /** The same gift already in the wallet or earlier in this batch (e.g. forwarded to the other person). */
  duplicates: { item: InboxItem; cardId: string }[];
}

/** Which new inbox items become cards. Duplicates are matched by message fingerprint, link or code. */
export function planInboxImport(
  items: InboxItem[],
  cards: Pick<GiftCard, 'id' | 'sourceHash' | 'redeemUrl' | 'code'>[],
): InboxImportPlan {
  const known = new Map<string, string>();
  const remember = (keys: (string | undefined)[], cardId: string) => {
    for (const k of keys) if (k && !known.has(k)) known.set(k, cardId);
  };
  for (const c of cards) remember([c.sourceHash, c.redeemUrl, c.code], c.id);

  const plan: InboxImportPlan = { add: [], duplicates: [] };
  const oldestFirst = items
    .filter((i) => i.status === 'new')
    .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.id.localeCompare(b.id));
  for (const item of oldestFirst) {
    const keys = [item.sourceHash, item.fields.redeemUrl, item.fields.code];
    const existing = keys.map((k) => (k ? known.get(k) : undefined)).find(Boolean);
    if (existing) {
      plan.duplicates.push({ item, cardId: existing });
      continue;
    }
    const cardId = inboxCardId(item);
    plan.add.push({ item, cardId });
    remember(keys, cardId);
  }
  return plan;
}

/**
 * Fills a card's empty fields from what its gift page showed (usually the code). `brandIsGuess`:
 * the email didn't name the store, so the page's store name replaces the sender's name.
 */
export function fillFromPage(
  card: GiftCard,
  page: InboxFields,
  brandIsGuess: boolean,
): Partial<GiftCardInput> {
  const changes: Partial<GiftCardInput> = {};
  if (page.brand && brandIsGuess && page.brand !== card.brand) changes.brand = page.brand;
  if (page.issuer && !card.issuer) changes.issuer = page.issuer;
  if (page.code && !card.code) {
    changes.code = page.code;
    if (card.barcodeFormat === 'none') changes.barcodeFormat = 'code128';
  }
  if (page.pin && !card.pin) changes.pin = page.pin;
  if (page.amount !== undefined && card.amountInitial === undefined) changes.amountInitial = page.amount;
  if (page.expiresOn && !card.expiresOn) changes.expiresOn = page.expiresOn;
  if (page.places?.length && !card.places?.length) {
    const brand = changes.brand ?? card.brand;
    const places = splitPlaces(page.places.join(',')).filter((p) => p !== brand);
    if (places.length) changes.places = places;
  }
  return changes;
}
