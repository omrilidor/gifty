/**
 * "From Gmail" review list: gift card emails found by the Gmail script
 * (`households/{id}/inbox/{gmailMessageId}`). Nothing becomes a card until someone taps Add.
 */

/** new = waiting for review; added / dismissed are kept so the script never re-adds the email. */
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

/** Items still to review, newest first. */
export function pendingInbox(items: InboxItem[]): InboxItem[] {
  return items.filter((i) => i.status === 'new').sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}
