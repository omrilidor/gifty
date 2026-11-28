/** Where a card came from. */
export type CardSource = 'manual' | 'sms' | 'gmail' | 'scan' | 'share';

/** What the user decided about the card. "expired" is derived from the date, never stored. */
export type CardStatus = 'active' | 'used' | 'archived';

/** Barcode symbologies the app can render at the register. */
export type BarcodeFormat = 'none' | 'qrcode' | 'code128' | 'ean13';

export const BARCODE_FORMATS: readonly BarcodeFormat[] = ['none', 'qrcode', 'code128', 'ean13'];

/** One redemption: "we spent ₪50 at the store". */
export interface UsageEntry {
  id: string;
  /** ISO timestamp. */
  at: string;
  amount: number;
  /** Display name of who used it. */
  by?: string;
  note?: string;
}

export interface GiftCard {
  id: string;
  /** Where it can be spent, e.g. "Fox Home". */
  brand: string;
  /** Who issued it, e.g. "BuyMe". */
  issuer?: string;
  /** Other stores or chains where the card can be used, besides `brand`. */
  places?: string[];
  code?: string;
  pin?: string;
  barcodeFormat: BarcodeFormat;
  /** Defaults to `code` when empty. */
  barcodeValue?: string;
  redeemUrl?: string;
  /** Face value. Undefined when the card has no known amount (e.g. "one free coffee"). */
  amountInitial?: number;
  /** ISO 4217 code, e.g. "ILS". */
  currency: string;
  /** Calendar date YYYY-MM-DD (the last day the card can be used). */
  expiresOn?: string;
  /** Calendar date YYYY-MM-DD. */
  receivedOn?: string;
  /** Display name of who received it. */
  receivedBy?: string;
  source: CardSource;
  /** Fingerprint of the original message, used to avoid importing the same card twice. */
  sourceHash?: string;
  status: CardStatus;
  notes?: string;
  usage: UsageEntry[];
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

/** Fields a user (or the parser) provides; the rest is filled in by `createCard`. */
export type GiftCardInput = Omit<GiftCard, 'id' | 'usage' | 'createdAt' | 'updatedAt' | 'status'> &
  Partial<Pick<GiftCard, 'status' | 'usage'>>;

export const DEFAULT_CURRENCY = 'ILS';

export function createCard(input: GiftCardInput, id: string, now: Date = new Date()): GiftCard {
  const ts = now.toISOString();
  return {
    status: 'active',
    usage: [],
    ...input,
    id,
    createdAt: ts,
    updatedAt: ts,
  };
}
