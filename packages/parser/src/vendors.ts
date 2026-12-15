/**
 * Known gift card issuers and brands. `names` are matched against the message text (Latin names as
 * whole words, Hebrew names also with a prefix letter like ב/ל/מ), `domains` against links in it.
 * Extend this list as real samples arrive.
 */
export interface Vendor {
  /** Display name stored on the card. */
  name: string;
  /** Hebrew display name; defaults to the first Hebrew entry in `names`. */
  he?: string;
  /** True for multi-store vouchers (BuyMe, Max…), false for a single store's own card. */
  issuer: boolean;
  names: string[];
  domains: string[];
}

const brand = (name: string, names: string[], domains: string[] = [], he?: string): Vendor => ({ name, he, issuer: false, names, domains });
const issuer = (name: string, names: string[], domains: string[] = [], he?: string): Vendor => ({ name, he, issuer: true, names, domains });

export const VENDORS: Vendor[] = [
  // Multi-store vouchers
  issuer('BuyMe', ['buyme', 'buy me', 'ביימי', 'ביי מי'], ['buyme.co.il'], 'BuyMe'),
  issuer('GoGift', ['gogift', 'go gift', 'גו גיפט'], ['gogift.co.il'], 'GoGift'),
  issuer('Max', ['max gift', 'מקס גיפט', 'כרטיס מתנה של מקס', 'max it'], ['max.co.il']),
  issuer('Tav Hazahav', ['tav hazahav', 'תו הזהב'], ['tavhazahav.co.il']),
  issuer('Tav Plus', ['tav plus', 'תו פלוס'], ['tavplus.co.il']),
  issuer('DreamCard', ['dreamcard', 'dream card', 'דרים קארד', 'דרים כארד'], ['dreamcard.co.il']),
  issuer('Nofshonit', ['nofshonit', 'נופשונית'], ['nofshonit.co.il']),
  issuer('Isracard', ['isracard', 'ישראכרט'], ['isracard.co.il']),
  issuer('Hever', ['hever', 'מועדון חבר'], ['hvr.co.il'], 'חבר'),
  issuer('Cibus', ['cibus', 'סיבוס'], ['cibus.co.il', 'mysodexo.co.il']),
  issuer('10bis', ['10bis', 'תן ביס'], ['10bis.co.il']),
  // Single chains
  brand('Shufersal', ['shufersal', 'שופרסל'], ['shufersal.co.il']),
  brand('Rami Levy', ['rami levy', 'רמי לוי'], ['rami-levy.co.il']),
  brand('Victory', ['victory', 'ויקטורי'], ['victoryonline.co.il']),
  brand('Yochananof', ['yochananof', 'יוחננוף'], ['yochananof.co.il']),
  brand('Osher Ad', ['osher ad', 'אושר עד'], ['osherad.co.il']),
  brand('Super-Pharm', ['super-pharm', 'super pharm', 'superpharm', 'סופר-פארם', 'סופר פארם', 'סופרפארם'], ['super-pharm.co.il']),
  brand('Be Pharm', ['be pharm', 'בי פארם'], ['bestore.co.il']),
  brand('Fox', ['fox', 'פוקס'], ['fox.co.il']),
  brand('Fox Home', ['fox home', 'פוקס הום'], ['foxhome.co.il']),
  brand('Castro', ['castro', 'קסטרו'], ['castro.com']),
  brand('Golf', ['golf', 'גולף'], ['golf-il.co.il']),
  brand('Renuar', ['renuar', 'רנואר'], ['renuar.co.il']),
  brand('Zara', ['zara', 'זארה'], ['zara.com']),
  // No domain: the Gmail search would then fetch every Nike promotion just to skip it.
  brand('Nike', ['nike', 'נייקי']),
  brand('H&M', ['h&m', 'אייץ אנד אם', 'אייץ׳ אנד אם'], ['hm.com'], 'H&M'),
  brand('Terminal X', ['terminal x', 'terminalx', 'טרמינל איקס', 'טרמינל x'], ['terminalx.com']),
  brand('Adika', ['adika', 'עדיקה'], ['adikastyle.com']),
  brand('American Eagle', ['american eagle', 'אמריקן איגל'], ['ae.co.il']),
  brand('Hamashbir', ['hamashbir', 'המשביר לצרכן', 'המשביר'], ['hamashbir.co.il']),
  brand('Max Stock', ['max stock', 'מקס סטוק'], ['maxstock.co.il']),
  brand('ACE', ['ace', 'אייס'], ['ace.co.il']),
  brand('Home Center', ['home center', 'הום סנטר'], ['homecenter.co.il']),
  brand('IKEA', ['ikea', 'איקאה'], ['ikea.co.il', 'ikea.com']),
  brand('KSP', ['ksp', 'קיי אס פי'], ['ksp.co.il'], 'KSP'),
  brand('Ivory', ['ivory', 'אייבורי'], ['ivory.co.il']),
  brand('Bug', ['באג'], ['bug.co.il']),
  brand('Steimatzky', ['steimatzky', 'סטימצקי'], ['steimatzky.co.il']),
  brand('Tzomet Sfarim', ['tzomet sfarim', 'צומת ספרים'], ['booknet.co.il']),
  brand('Yes Planet', ['yes planet', 'יס פלאנט'], ['yesplanet.co.il']),
  brand('Cinema City', ['cinema city', 'סינמה סיטי'], ['cinema-city.co.il']),
  brand('Amazon', ['amazon', 'אמזון'], ['amazon.com', 'amazon.co.uk', 'amazon.de']),
  brand('Google Play', ['google play'], ['play.google.com']),
];

const HEBREW_PREFIX = '[בלמוהשכ]{0,2}[-־]?';
const patternCache = new Map<string, RegExp>();

function namePattern(name: string): RegExp {
  let re = patternCache.get(name);
  if (!re) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = /[֐-׿]/.test(name)
      ? new RegExp(`(?<![\\u0590-\\u05FF])${HEBREW_PREFIX}${escaped}(?![\\u0590-\\u05FF])`, 'i')
      : new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i');
    patternCache.set(name, re);
  }
  return re;
}

export type Lang = 'he' | 'en';

/** The name to show for a vendor in the app's language. */
export function displayName(v: Vendor, lang: Lang = 'en'): string {
  if (lang !== 'he') return v.name;
  return v.he ?? v.names.find((n) => /[֐-׿]/.test(n)) ?? v.name;
}

/** Every way a vendor is written (English, Hebrew, aliases), for search. */
export function vendorAliases(v: Vendor): string[] {
  return [v.name, displayName(v, 'he'), ...v.names];
}

export interface VendorHit {
  vendor: Vendor;
  /** Position in the text, or -1 when found through a link. */
  index: number;
}

/** Every known vendor mentioned in the text or its links, in order of appearance (links first). */
export function findVendors(text: string, urls: string[] = []): VendorHit[] {
  const hits: VendorHit[] = [];
  for (const v of VENDORS) {
    if (urls.some((u) => v.domains.some((d) => isHostOrSub(hostOf(u), d)))) {
      hits.push({ vendor: v, index: -1 });
      continue;
    }
    let best = -1;
    for (const n of v.names) {
      const m = namePattern(n).exec(text);
      if (m && (best < 0 || m.index < best)) best = m.index;
    }
    if (best >= 0) hits.push({ vendor: v, index: best });
  }
  hits.sort((a, b) => a.index - b.index);
  // "Fox Home" also contains "Fox": keep only the longer name when both match at the same place.
  return hits.filter(
    (h) =>
      !hits.some(
        (o) => o !== h && o.index === h.index && h.index >= 0 && o.vendor.name.length > h.vendor.name.length,
      ),
  );
}

export function findVendor(text: string, urls: string[] = []): Vendor | undefined {
  return findVendors(text, urls)[0]?.vendor;
}

/** Finds a vendor by a store name typed or extracted from a page, e.g. "פוקס" → Fox. */
export function vendorByName(name: string): Vendor | undefined {
  const hit = findVendors(name)[0];
  return hit && hit.index <= 2 ? hit.vendor : undefined;
}

export function hostOf(url: string): string | undefined {
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url);
  return m?.[1].toLowerCase();
}

function isHostOrSub(host: string | undefined, domain: string): boolean {
  return !!host && (host === domain || host.endsWith(`.${domain}`));
}
