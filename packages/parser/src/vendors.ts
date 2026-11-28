/**
 * Known gift card issuers and brands. `names` are matched case-insensitively against the
 * message text, `domains` against links in it. Extend this list as real samples arrive.
 */
export interface Vendor {
  /** Display name stored on the card. */
  name: string;
  /** True for multi-store vouchers (BuyMe, Max…), false for a single store's own card. */
  issuer: boolean;
  names: string[];
  domains: string[];
}

export const VENDORS: Vendor[] = [
  { name: 'BuyMe', issuer: true, names: ['buyme', 'buy me', 'ביימי', 'ביי מי'], domains: ['buyme.co.il'] },
  { name: 'Max', issuer: true, names: ['max gift', 'מקס גיפט', 'כרטיס מתנה של מקס', 'max it'], domains: ['max.co.il'] },
  { name: 'Tav Hazahav', issuer: true, names: ['tav hazahav', 'תו הזהב'], domains: ['tavhazahav.co.il'] },
  { name: 'Tav Plus', issuer: true, names: ['tav plus', 'תו פלוס'], domains: ['tavplus.co.il'] },
  { name: 'DreamCard', issuer: true, names: ['dreamcard', 'dream card', 'דרים קארד', 'דרים כארד'], domains: ['dreamcard.co.il'] },
  { name: 'Nofshonit', issuer: true, names: ['nofshonit', 'נופשונית'], domains: ['nofshonit.co.il'] },
  { name: 'Isracard', issuer: true, names: ['isracard', 'ישראכרט'], domains: ['isracard.co.il'] },
  { name: 'Shufersal', issuer: false, names: ['shufersal', 'שופרסל'], domains: ['shufersal.co.il'] },
  { name: 'Rami Levy', issuer: false, names: ['rami levy', 'רמי לוי'], domains: ['rami-levy.co.il'] },
  { name: 'Amazon', issuer: false, names: ['amazon'], domains: ['amazon.com', 'amazon.co.uk', 'amazon.de'] },
  { name: 'Google Play', issuer: false, names: ['google play'], domains: ['play.google.com'] },
  { name: 'IKEA', issuer: false, names: ['ikea', 'איקאה'], domains: ['ikea.co.il', 'ikea.com'] },
];

export function findVendor(text: string, urls: string[]): Vendor | undefined {
  const lower = text.toLowerCase();
  for (const v of VENDORS) {
    if (urls.some((u) => v.domains.some((d) => hostOf(u)?.endsWith(d)))) return v;
  }
  for (const v of VENDORS) {
    if (v.names.some((n) => lower.includes(n))) return v;
  }
  return undefined;
}

function hostOf(url: string): string | undefined {
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url);
  return m?.[1].toLowerCase();
}
