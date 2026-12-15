// Gifty Gmail import. GENERATED from gmail-sync/src — don't edit here; see docs/GMAIL_IMPORT.md.
// Reads only mail you received (read-only access). Never sends, changes or deletes anything.
"use strict";
var GiftyGmail = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/main.ts
  var main_exports = {};
  __export(main_exports, {
    scan: () => scan,
    setup: () => setup,
    stop: () => stop
  });

  // src/firestore.ts
  function toValue(v) {
    if (v === null) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "string") return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.filter((x) => x !== void 0).map(toValue) } };
    if (typeof v === "object") return { mapValue: { fields: toFields(v) } };
    throw new Error(`Can't store ${typeof v} in Firestore`);
  }
  function toFields(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) if (v !== void 0) out[k] = toValue(v);
    return out;
  }
  function createUrl(projectId, collectionPath, documentId) {
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collectionPath.split("/").map(encodeURIComponent).join("/")}?documentId=${encodeURIComponent(documentId)}`;
  }

  // ../packages/core/src/dates.ts
  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function makeDate(year, month, day) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return void 0;
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return void 0;
    }
    return date;
  }
  var MS_PER_DAY = 24 * 60 * 60 * 1e3;

  // ../packages/core/src/fingerprint.ts
  function fingerprint(...parts) {
    const text = parts.filter((p) => !!p).join("\0").replace(/\s+/g, " ").trim().toLowerCase();
    let h1 = 2166136261;
    let h2 = 16777619;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ c, 2166136261 | 1) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  // ../packages/core/src/household.ts
  var INVITE_TTL_MS = 24 * 60 * 60 * 1e3;

  // ../packages/core/src/apkRelease.ts
  var APK_REPO = "omrilidor/gifty";
  var APK_MANIFEST_URL = `https://github.com/${APK_REPO}/releases/latest/download/gifty-update.json`;
  var ALLOWED_URL_PREFIX = `https://github.com/${APK_REPO}/releases/download/`;

  // ../packages/parser/src/vendors.ts
  var brand = (name, names, domains = [], he) => ({ name, he, issuer: false, names, domains });
  var issuer = (name, names, domains = [], he) => ({ name, he, issuer: true, names, domains });
  var VENDORS = [
    // Multi-store vouchers
    issuer("BuyMe", ["buyme", "buy me", "ביימי", "ביי מי"], ["buyme.co.il"], "BuyMe"),
    issuer("GoGift", ["gogift", "go gift", "גו גיפט"], ["gogift.co.il"], "GoGift"),
    issuer("Max", ["max gift", "מקס גיפט", "כרטיס מתנה של מקס", "max it"], ["max.co.il"]),
    issuer("Tav Hazahav", ["tav hazahav", "תו הזהב"], ["tavhazahav.co.il"]),
    issuer("Tav Plus", ["tav plus", "תו פלוס"], ["tavplus.co.il"]),
    issuer("DreamCard", ["dreamcard", "dream card", "דרים קארד", "דרים כארד"], ["dreamcard.co.il"]),
    issuer("Nofshonit", ["nofshonit", "נופשונית"], ["nofshonit.co.il"]),
    issuer("Isracard", ["isracard", "ישראכרט"], ["isracard.co.il"]),
    issuer("Hever", ["hever", "מועדון חבר"], ["hvr.co.il"], "חבר"),
    issuer("Cibus", ["cibus", "סיבוס"], ["cibus.co.il", "mysodexo.co.il"]),
    issuer("10bis", ["10bis", "תן ביס"], ["10bis.co.il"]),
    // Single chains
    brand("Shufersal", ["shufersal", "שופרסל"], ["shufersal.co.il"]),
    brand("Rami Levy", ["rami levy", "רמי לוי"], ["rami-levy.co.il"]),
    brand("Victory", ["victory", "ויקטורי"], ["victoryonline.co.il"]),
    brand("Yochananof", ["yochananof", "יוחננוף"], ["yochananof.co.il"]),
    brand("Osher Ad", ["osher ad", "אושר עד"], ["osherad.co.il"]),
    brand("Super-Pharm", ["super-pharm", "super pharm", "superpharm", "סופר-פארם", "סופר פארם", "סופרפארם"], ["super-pharm.co.il"]),
    brand("Be Pharm", ["be pharm", "בי פארם"], ["bestore.co.il"]),
    brand("Fox", ["fox", "פוקס"], ["fox.co.il"]),
    brand("Fox Home", ["fox home", "פוקס הום"], ["foxhome.co.il"]),
    brand("Castro", ["castro", "קסטרו"], ["castro.com"]),
    brand("Golf", ["golf", "גולף"], ["golf-il.co.il"]),
    brand("Renuar", ["renuar", "רנואר"], ["renuar.co.il"]),
    brand("Zara", ["zara", "זארה"], ["zara.com"]),
    // No domain: the Gmail search would then fetch every Nike promotion just to skip it.
    brand("Nike", ["nike", "נייקי"]),
    brand("H&M", ["h&m", "אייץ אנד אם", "אייץ׳ אנד אם"], ["hm.com"], "H&M"),
    brand("Terminal X", ["terminal x", "terminalx", "טרמינל איקס", "טרמינל x"], ["terminalx.com"]),
    brand("Adika", ["adika", "עדיקה"], ["adikastyle.com"]),
    brand("American Eagle", ["american eagle", "אמריקן איגל"], ["ae.co.il"]),
    brand("Hamashbir", ["hamashbir", "המשביר לצרכן", "המשביר"], ["hamashbir.co.il"]),
    brand("Max Stock", ["max stock", "מקס סטוק"], ["maxstock.co.il"]),
    brand("ACE", ["ace", "אייס"], ["ace.co.il"]),
    brand("Home Center", ["home center", "הום סנטר"], ["homecenter.co.il"]),
    brand("IKEA", ["ikea", "איקאה"], ["ikea.co.il", "ikea.com"]),
    brand("KSP", ["ksp", "קיי אס פי"], ["ksp.co.il"], "KSP"),
    brand("Ivory", ["ivory", "אייבורי"], ["ivory.co.il"]),
    brand("Bug", ["באג"], ["bug.co.il"]),
    brand("Steimatzky", ["steimatzky", "סטימצקי"], ["steimatzky.co.il"]),
    brand("Tzomet Sfarim", ["tzomet sfarim", "צומת ספרים"], ["booknet.co.il"]),
    brand("Yes Planet", ["yes planet", "יס פלאנט"], ["yesplanet.co.il"]),
    brand("Cinema City", ["cinema city", "סינמה סיטי"], ["cinema-city.co.il"]),
    brand("Amazon", ["amazon", "אמזון"], ["amazon.com", "amazon.co.uk", "amazon.de"]),
    brand("Google Play", ["google play"], ["play.google.com"])
  ];
  var HEBREW_PREFIX = "[בלמוהשכ]{0,2}[-־]?";
  var patternCache = /* @__PURE__ */ new Map();
  function namePattern(name) {
    let re = patternCache.get(name);
    if (!re) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      re = /[֐-׿]/.test(name) ? new RegExp(`(?<![\\u0590-\\u05FF])${HEBREW_PREFIX}${escaped}(?![\\u0590-\\u05FF])`, "i") : new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
      patternCache.set(name, re);
    }
    return re;
  }
  function displayName(v, lang = "en") {
    var _a, _b;
    if (lang !== "he") return v.name;
    return (_b = (_a = v.he) != null ? _a : v.names.find((n) => /[֐-׿]/.test(n))) != null ? _b : v.name;
  }
  function findVendors(text, urls = []) {
    const hits = [];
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
    return hits.filter(
      (h) => !hits.some(
        (o) => o !== h && o.index === h.index && h.index >= 0 && o.vendor.name.length > h.vendor.name.length
      )
    );
  }
  function vendorByName(name) {
    const hit = findVendors(name)[0];
    return hit && hit.index <= 2 ? hit.vendor : void 0;
  }
  function hostOf(url) {
    const m = /^https?:\/\/([^/?#:]+)/i.exec(url);
    return m == null ? void 0 : m[1].toLowerCase();
  }
  function isHostOrSub(host, domain) {
    return !!host && (host === domain || host.endsWith(`.${domain}`));
  }

  // ../packages/parser/src/parse.ts
  var GIFT_KEYWORDS = [
    "gift card",
    "giftcard",
    "gift voucher",
    "e-gift",
    "egift",
    "voucher",
    "gift code",
    "store credit",
    "כרטיס מתנה",
    "כרטיס מתנה דיגיטלי",
    "כרטיס נטען",
    "שובר",
    "שובר מתנה",
    "תו קנייה",
    "תווי קנייה",
    "תו שי",
    "גיפט קארד",
    "גיפטקארד",
    "גיפט כארד",
    "קיבלת מתנה",
    "שלחו לך מתנה",
    "מתנה מ",
    "כרטיס שי"
  ];
  var EXPIRY_LABELS = [
    "valid until",
    "valid thru",
    "valid through",
    "valid till",
    "expires on",
    "expires",
    "expiry date",
    "expiration date",
    "expiry",
    "exp.",
    "exp:",
    "use by",
    "בתוקף עד",
    "בתוקף לגבי",
    "תוקף עד",
    "תוקף:",
    "תוקף השובר",
    "תוקף הכרטיס",
    "תאריך תפוגה",
    "תאריך תוקף",
    "ניתן לממש עד",
    "ניתן להשתמש עד",
    "ניתן להנות עד",
    "ניתן ליהנות עד",
    "להנות עד",
    "ליהנות עד",
    "תוקף למימוש השובר",
    "תוקף למימוש",
    "למימוש עד",
    "עד לתאריך",
    "עד תאריך",
    "פג תוקף",
    "יפוג",
    "תוקף"
  ];
  var CODE_LABELS = [
    "voucher code",
    "gift code",
    "redemption code",
    "claim code",
    "card number",
    "card no",
    "coupon code",
    "voucher number",
    "code",
    "קוד שובר",
    "קוד השובר",
    "קוד מימוש",
    "קוד המימוש",
    "קוד הטבה",
    "קוד קופון",
    "קוד הכרטיס",
    "קוד מתנה",
    "מספר שובר",
    "מס' שובר",
    "מספר כרטיס",
    "מס' כרטיס",
    "מספר השובר",
    "מספר הכרטיס",
    "ברקוד",
    "קוד"
  ];
  var PIN_LABELS = [
    "pin code",
    "pin",
    "cvv",
    "security code",
    "verification code",
    "קוד סודי",
    "קוד אבטחה",
    "קוד אימות",
    "ספרות אבטחה",
    "סיסמה",
    "סיסמא",
    "pin:"
  ];
  var URL_RE = /https?:\/\/[^\s<>"'()[\]]+/gi;
  function extractUrls(text) {
    var _a;
    return ((_a = text.match(URL_RE)) != null ? _a : []).map((u) => u.replace(/[.,;:!?]+$/, ""));
  }
  var NOT_GIFT_LINK_BEFORE = /(?:סניפ|חנויות|תקנון|תנאי|branches|store\s+list|store\s+locator|stores|terms)[^\n]{0,15}$/i;
  function giftLinks(text, urls) {
    return urls.filter((u) => {
      const i = text.indexOf(u);
      return i < 0 || !NOT_GIFT_LINK_BEFORE.test(text.slice(Math.max(0, i - 40), i));
    });
  }
  function pickRedeemUrl(urls) {
    var _a;
    const scored = urls.filter((u) => !/unsubscribe|privacy|terms|facebook|instagram|twitter|linkedin|youtube|wa\.me/i.test(u)).map((u) => ({ u, s: /gift|voucher|redeem|coupon|card|claim|buyme|שובר/i.test(u) ? 2 : 1 }));
    scored.sort((a, b) => b.s - a.s);
    return (_a = scored[0]) == null ? void 0 : _a.u;
  }
  var NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?`;
  var SHEKEL = String.raw`ש(?:["״”]|'{1,2}|׳{1,2})?ח`;
  var CUR_BEFORE = String.raw`(₪|\$|€|£|NIS|ILS|USD|EUR|GBP)`;
  var CUR_AFTER = String.raw`(₪|${SHEKEL}|שקלים|שקל|NIS|ILS|USD|EUR|GBP|\$|€|£)`;
  var AMOUNT_LABEL = String.raw`(?:על\s+סך|בסך|סך|בשווי|שווי|סכום|בסכום|ערך|amount|value|worth|balance)(?:\s+של)?\s*[:：]?\s*`;
  function currencyOf(sym) {
    const s = sym.toLowerCase();
    if (s.startsWith("ש") || s === "₪" || s === "nis" || s === "ils") return "ILS";
    if (s === "$" || s === "usd") return "USD";
    if (s === "€" || s === "eur") return "EUR";
    if (s === "£" || s === "gbp") return "GBP";
    return "ILS";
  }
  var SPEND_LIMIT_BEFORE = /(?:(?:קנייה|קניה|רכישה|עסקה|purchase|order)[^\n]{0,15}(?:עד|up\s+to)|מעל|לפחות|מינימום|over|above|at\s+least|minimum|spend)\s*[-־]?\s*$/i;
  function extractAmount(text) {
    var _a, _b;
    const candidates = [];
    const before = new RegExp(`${CUR_BEFORE}\\s?${NUM}`, "gi");
    const after = new RegExp(`${NUM}\\s?${CUR_AFTER}`, "gi");
    for (const m of text.matchAll(before)) {
      candidates.push({ amount: toNumber(m[2], m[3]), currency: currencyOf(m[1]), index: (_a = m.index) != null ? _a : 0 });
    }
    for (const m of text.matchAll(after)) {
      candidates.push({ amount: toNumber(m[1], m[2]), currency: currencyOf(m[3]), index: (_b = m.index) != null ? _b : 0 });
    }
    const valid = candidates.filter(
      (c) => c.amount > 0 && c.amount < 1e5 && !SPEND_LIMIT_BEFORE.test(text.slice(Math.max(0, c.index - 30), c.index))
    );
    if (!valid.length) {
      const m = new RegExp(`${AMOUNT_LABEL}${NUM}(?![\\d./-])`, "i").exec(text);
      if (m) {
        const amount = toNumber(m[1], m[2]);
        if (amount > 0 && amount < 1e5) return { amount };
      }
      return void 0;
    }
    valid.sort((a, b) => a.index - b.index);
    return { amount: valid[0].amount, currency: valid[0].currency };
  }
  var BALANCE_LABEL = String.raw`(?:יתרה(?:\s+(?:לניצול|לשימוש|נוכחית|עדכנית|בכרטיס|בשובר))?|(?:current\s+|remaining\s+|available\s+)?balance)\s*[:：]?\s*`;
  function extractDiscount(text) {
    var _a;
    const m = /(?<![\d.])(\d{1,2})\s?%\s*(?:הנחה|off|discount)|(?:הנחה\s+של|discount\s+of)\s*(\d{1,2})\s?%/i.exec(text);
    const pct = m ? Number((_a = m[1]) != null ? _a : m[2]) : void 0;
    return pct && pct > 0 && pct < 100 ? pct : void 0;
  }
  function toNumber(intPart, frac) {
    return Number(intPart.replace(/,/g, "") + (frac ? `.${frac}` : ""));
  }
  var MONTHS = [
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
    [/^(דצמבר|dec(ember)?)$/i, 12]
  ];
  var MONTH_WORD = String.raw`(ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
  function monthNumber(word) {
    var _a;
    return (_a = MONTHS.find(([re]) => re.test(word))) == null ? void 0 : _a[1];
  }
  var DATE_RE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g;
  var DAY_MONTH_YEAR_RE = new RegExp(String.raw`(?<!\d)(\d{1,2})\s*[בל]?[-־]?\s*${MONTH_WORD}\.?,?\s+(\d{4})`, "gi");
  var MONTH_DAY_YEAR_RE = new RegExp(String.raw`${MONTH_WORD}\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})`, "gi");
  var DAY_MONTH_RE = new RegExp(String.raw`(?<!\d)(\d{1,2})\s*[בל]?[-־]?\s*${MONTH_WORD}(?![a-z֐-׿])`, "gi");
  var MONTH_DAY_RE = new RegExp(String.raw`(?<![a-z])${MONTH_WORD}\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?![\d:])`, "gi");
  function extractDates(text, now) {
    var _a, _b, _c, _d, _e, _f;
    const found = [];
    const push = (date, index) => {
      if (date && !found.some((f) => f.index === index)) found.push({ iso: toISODate(date), index });
    };
    for (const m of text.matchAll(DATE_RE)) {
      if (m[1]) {
        push(makeDate(Number(m[1]), Number(m[2]), Number(m[3])), (_a = m.index) != null ? _a : 0);
      } else {
        let year = Number(m[6]);
        if (m[6].length === 2) year += Math.floor(now.getFullYear() / 100) * 100;
        push(makeDate(year, Number(m[5]), Number(m[4])), (_b = m.index) != null ? _b : 0);
      }
    }
    for (const m of text.matchAll(DAY_MONTH_YEAR_RE)) {
      const month = monthNumber(m[2]);
      if (month) push(makeDate(Number(m[3]), month, Number(m[1])), (_c = m.index) != null ? _c : 0);
    }
    for (const m of text.matchAll(MONTH_DAY_YEAR_RE)) {
      const month = monthNumber(m[1]);
      if (month) push(makeDate(Number(m[3]), month, Number(m[2])), (_d = m.index) != null ? _d : 0);
    }
    if (!found.length) {
      for (const m of text.matchAll(DAY_MONTH_RE)) {
        const month = monthNumber(m[2]);
        if (month) push(nearestYear(month, Number(m[1]), now), (_e = m.index) != null ? _e : 0);
      }
      for (const m of text.matchAll(MONTH_DAY_RE)) {
        const month = monthNumber(m[1]);
        if (month) push(nearestYear(month, Number(m[2]), now), (_f = m.index) != null ? _f : 0);
      }
    }
    return found.sort((a, b) => a.index - b.index);
  }
  function nearestYear(month, day, now) {
    const thisYear = makeDate(now.getFullYear(), month, day);
    if (!thisYear) return void 0;
    const longAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
    return thisYear < longAgo ? makeDate(now.getFullYear() + 1, month, day) : thisYear;
  }
  var NOT_EXPIRY_BEFORE = /(לשנות|לבחור|בחירת|בחירתך|להזמין|change|choose|order)[^\n]{0,30}$/i;
  var HEADER_LINE = /^\s*(date|sent|on .+ wrote|תאריך|נשלח|בתאריך)\b|wrote:|כתב\/ה:|^\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*,/i;
  var MONTH_YEAR_RE = /^[\s:：\-–]*(0?[1-9]|1[0-2])\s*[/.\-]\s*(\d{4}|\d{2})(?![\d/.\-])/;
  function lineAt(text, index) {
    const start = text.lastIndexOf("\n", index - 1) + 1;
    const end = text.indexOf("\n", index);
    return text.slice(start, end < 0 ? void 0 : end);
  }
  function extractExpiry(text, lower, now) {
    const dates = extractDates(text, now);
    for (const label of EXPIRY_LABELS) {
      let from = 0;
      for (; ; ) {
        const i = lower.indexOf(label, from);
        if (i < 0) break;
        from = i + label.length;
        if (NOT_EXPIRY_BEFORE.test(lower.slice(Math.max(0, i - 40), i))) continue;
        const d = dates.find((x) => x.index >= i && x.index - i <= label.length + 25);
        if (d) return { iso: d.iso, labelled: true };
        const my = MONTH_YEAR_RE.exec(text.slice(i + label.length, i + label.length + 15));
        if (my) {
          let year = Number(my[2]);
          if (my[2].length === 2) year += Math.floor(now.getFullYear() / 100) * 100;
          return { iso: toISODate(new Date(year, Number(my[1]), 0)), labelled: true };
        }
      }
    }
    const candidates = dates.filter(
      (d) => !HEADER_LINE.test(lineAt(text, d.index)) && !NOT_EXPIRY_BEFORE.test(lower.slice(Math.max(0, d.index - 40), d.index))
    );
    if (!candidates.length) return void 0;
    const latest = candidates.reduce((a, b) => a.iso > b.iso ? a : b);
    return { iso: latest.iso, labelled: false };
  }
  var FILLER = String.raw`(?:(?:שלך|שלכם|שלכן|הוא|היא|הינו|הנו|הינה|האישי|אישי|ההטבה|הקופון|is|for|personal)[\s:：\-–]*)*`;
  var CODE_TOKEN = new RegExp(String.raw`^[\s:：#\-–—.]*${FILLER}[$*]*([A-Z0-9](?:[A-Z0-9]|[- ](?=[A-Z0-9])){3,39})`, "i");
  function looksLikeCode(token) {
    const compact = token.replace(/[- ]/g, "");
    if (compact.length < 4) return false;
    if (!/\d/.test(compact)) return false;
    if (/^\d{1,2}[./-]\d{1,2}/.test(token)) return false;
    return true;
  }
  function extractLabelled(text, lower, labels, max) {
    for (const label of labels) {
      let from = 0;
      for (; ; ) {
        const i = lower.indexOf(label, from);
        if (i < 0) break;
        if (/(pin|security)\s?$/.test(lower.slice(Math.max(0, i - 10), i))) {
          from = i + label.length;
          continue;
        }
        const rest = text.slice(i + label.length, i + label.length + max + 30);
        const m = CODE_TOKEN.exec(rest);
        if (m) {
          const token = m[1].split(/\n/)[0].trim().replace(/\s+/g, " ");
          if (looksLikeCode(token)) return token.slice(0, max);
        }
        from = i + label.length;
      }
    }
    return void 0;
  }
  function extractPin(text, lower) {
    for (const label of PIN_LABELS) {
      const i = lower.indexOf(label);
      if (i < 0) continue;
      const m = new RegExp(String.raw`^[\s:：#\-]*${FILLER}(\d{3,8})\b`).exec(text.slice(i + label.length, i + label.length + 30));
      if (m) return m[1];
    }
    return void 0;
  }
  var NAME_STOP = /* @__PURE__ */ new Set([
    "בסך",
    "על",
    "סך",
    "בשווי",
    "שווי",
    "עד",
    "בתוקף",
    "תוקף",
    "קוד",
    "מספר",
    "מאת",
    "ממני",
    "שנטען",
    "נטען",
    "שקיבלת",
    "קיבלת",
    "מתנה",
    "ברשת",
    "בסניפי",
    "ללא",
    "בלי",
    'ש"ח',
    "ש״ח",
    "שח",
    "בלבד",
    "ניתן",
    "למימוש",
    "לשימוש",
    "וניתן",
    "הכרטיס",
    "השובר",
    "worth",
    "valid",
    "code",
    "from",
    "with",
    "of",
    "expires",
    "until",
    "is",
    "and",
    "the",
    "pin"
  ]);
  var NOT_A_NAME = /^(?:ה?אתר|ה?אפליקציה|כל|ה?רשת|ה?רשתות|ה?חנות|ה?חנויות|ה?קופה|שימוש|מימוש|קנייה|רכישה|מתנה|you|your|use|online|store|stores)$/i;
  var NOT_A_NAME_START = /^(?:ה?רכישת|ה?קניית|ה?רכישה|ה?קנייה|ה?כרטיס|ה?שובר|ה?מתנה|ה?הנחה|ה?מוצרי?)(?:\s|$)/;
  var SINGLE_CUES = [
    // "השובר שלך בצומת ספרים" (how gift pages label the store)
    String.raw`(?:השובר|הכרטיס|המתנה|הזיכוי)\s+(?:שלך|שלכם|שלכן)\s+ב[-־]?\s*`,
    String.raw`(?:כרטיס\s+מתנה|כרטיס\s+שי|שובר\s+מתנה|שובר|תו\s+קנייה|תו\s+שי|גיפט\s*קארד)\s+(?:ל|של|ב)[-־]?`,
    // Not "ההטבה אינה תקפה ברכישת כרטיס מתנה" (where it can't be used).
    String.raw`(?<!(?:אינה|אינו|אינם|לא|not)\s+)(?:לשימוש|למימוש|לממש|להשתמש|לרכישה|לרכישות|תקף|תקפה|ניתן\s+לממש|ניתן\s+להשתמש)\s+ב(?:רשת|חנות|סניפי)?\s*[-־]?`,
    String.raw`(?:valid|redeemable|usable|to\s+use|use\s+it)\s+at\s+`,
    String.raw`(?:gift\s+card|voucher|e-?gift)\s+(?:for|to|at)\s+`,
    // "שובר לספר מתנה ברשת צומת ספרים"
    String.raw`(?<![֐-׿])ברשת\s+`
  ];
  var LIST_CUE = String.raw`(?:ברשתות|בחנויות|בבתי\s+העסק|ברשתות\s+הבאות|בחנויות\s+הבאות|valid\s+at\s+the\s+following\s+stores|participating\s+stores)\s*[:：]?\s*`;
  function cleanName(raw) {
    const words = [];
    for (const w of raw.trim().split(/\s+/)) {
      const bare = w.replace(/[.,;:!?()"״]+$/, "");
      if (!bare || NAME_STOP.has(bare.toLowerCase()) || /^\d/.test(bare)) break;
      words.push(bare);
      if (words.length === 3 || bare !== w) break;
    }
    const name = words.join(" ").replace(/^[-־]/, "").trim();
    if (name.length < 2 || NOT_A_NAME.test(name) || NOT_A_NAME_START.test(name)) return void 0;
    return name;
  }
  function canonical(name, lang) {
    const v = vendorByName(name);
    return v ? displayName(v, lang) : name;
  }
  function extractPlaces(text, lang) {
    var _a;
    const list = new RegExp(`${LIST_CUE}([^\\n.!?]{2,200})`, "i").exec(text);
    if (list) {
      const parts = list[1].split(/\s*(?:,|،|\/|\s+and\s+|\s+ו(?=[֐-׿]{2}))\s*/i).map((p) => cleanName(p)).filter((p) => !!p).map((p) => canonical(p, lang));
      if (parts.length) return { brand: parts[0], places: parts.slice(1) };
    }
    const names = [];
    for (const cue of SINGLE_CUES) {
      const m = new RegExp(`${cue}([^\\n]{2,60})`, "i").exec(text);
      const name = m && cleanName(m[1]);
      if (name) names.push(name);
    }
    const best = (_a = names.find((n) => vendorByName(n))) != null ? _a : names[0];
    return best ? { brand: canonical(best, lang), places: [] } : { places: [] };
  }
  function parseGiftMessage(text, options = {}) {
    var _a, _b, _c, _d;
    const now = (_a = options.now) != null ? _a : /* @__PURE__ */ new Date();
    const lang = (_b = options.lang) != null ? _b : "en";
    const lower = text.toLowerCase();
    const urls = extractUrls(text);
    const textNoUrls = text.replace(URL_RE, " ");
    const lowerNoUrls = textNoUrls.toLowerCase();
    const hasKeyword = GIFT_KEYWORDS.some((k) => lower.includes(k));
    const vendors = findVendors(textNoUrls, urls);
    const issuerVendor = (_c = vendors.find((v) => v.vendor.issuer)) == null ? void 0 : _c.vendor;
    const issuerName = issuerVendor && displayName(issuerVendor, lang);
    const brandVendors = vendors.filter((v) => !v.vendor.issuer).map((v) => displayName(v.vendor, lang));
    const phrase = extractPlaces(textNoUrls, lang);
    const amount = extractAmount(textNoUrls);
    const expiry = extractExpiry(textNoUrls, lowerNoUrls, now);
    const pin = extractPin(textNoUrls, lowerNoUrls);
    let code = extractLabelled(textNoUrls, lowerNoUrls, CODE_LABELS, 40);
    if (code && pin && code.replace(/\D/g, "") === pin) code = void 0;
    const redeemUrl = pickRedeemUrl(giftLinks(text, urls));
    const discount = extractDiscount(textNoUrls);
    let brand2 = (_d = phrase.brand) != null ? _d : brandVendors[0];
    if (brand2 && brand2 === issuerName) brand2 = void 0;
    const places = [...phrase.places, ...brandVendors].filter(
      (p, i, all) => p !== brand2 && p !== issuerName && all.indexOf(p) === i
    );
    let confidence = 0;
    if (hasKeyword) confidence += 0.4;
    if (issuerVendor) confidence += 0.2;
    else if (brand2) confidence += 0.1;
    if (code) confidence += 0.25;
    if (amount) confidence += 0.1;
    if (expiry) confidence += expiry.labelled ? 0.15 : 0.05;
    if (redeemUrl && !code) confidence += 0.05;
    confidence = Math.min(1, Math.round(confidence * 100) / 100);
    const fields = {
      brand: brand2,
      issuer: issuerName,
      places: places.length ? places : void 0,
      code,
      pin,
      amount: amount == null ? void 0 : amount.amount,
      currency: amount == null ? void 0 : amount.currency,
      expiresOn: expiry == null ? void 0 : expiry.iso,
      redeemUrl,
      discount
    };
    for (const k of Object.keys(fields)) {
      if (fields[k] === void 0) delete fields[k];
    }
    return {
      isGiftCard: hasKeyword ? confidence >= 0.5 : confidence >= 0.6,
      confidence,
      fields,
      sourceHash: fingerprint(options.source, options.sender, text)
    };
  }

  // src/mail.ts
  var KEYWORDS = [
    "מתנה",
    "שובר",
    '"תו קנייה"',
    '"תווי קנייה"',
    '"כרטיס מתנה"',
    '"גיפט קארד"',
    '"קוד מימוש"',
    '"gift card"',
    "giftcard",
    "voucher",
    '"e-gift"',
    "egift"
  ];
  function buildQuery(days) {
    const domains = [...new Set(VENDORS.flatMap((v) => v.domains))];
    const any = [...KEYWORDS, ...domains.map((d) => `from:${d}`)].join(" ");
    return `in:inbox -from:me newer_than:${days}d {${any}}`;
  }
  function header(part, name) {
    var _a, _b;
    const h = (_a = part == null ? void 0 : part.headers) == null ? void 0 : _a.find((x) => {
      var _a2;
      return ((_a2 = x.name) == null ? void 0 : _a2.toLowerCase()) === name.toLowerCase();
    });
    return (_b = h == null ? void 0 : h.value) != null ? _b : "";
  }
  function charsetOf(part) {
    var _a, _b;
    return (_b = (_a = /charset="?([\w-]+)/i.exec(header(part, "Content-Type"))) == null ? void 0 : _a[1]) != null ? _b : "UTF-8";
  }
  function extractBodies(payload, decode2) {
    const out = { text: "", html: "" };
    const walk = (part) => {
      var _a, _b;
      if (!part) return;
      if ((_a = part.parts) == null ? void 0 : _a.length) {
        part.parts.forEach(walk);
        return;
      }
      if (part.filename || !((_b = part.body) == null ? void 0 : _b.data)) return;
      if (part.mimeType === "text/plain") out.text += decode2(part.body.data, charsetOf(part)) + "\n";
      else if (part.mimeType === "text/html") out.html += decode2(part.body.data, charsetOf(part)) + "\n";
    };
    walk(payload);
    return out;
  }
  var ENTITIES = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", shy: "" };
  function htmlToText(html) {
    const links = [...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
    const text = html.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d|td|table)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e) => {
      var _a;
      if (e[0] === "#") {
        const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return (_a = ENTITIES[e.toLowerCase()]) != null ? _a : m;
    }).replace(/[​-‏‪-‮⁦-⁩﻿]/g, "").replace(/[ \t ]+/g, " ").replace(/\n[ ]+/g, "\n").replace(/\n{2,}/g, "\n").trim();
    return { text, links };
  }
  function usefulLinks(links) {
    const seen = /* @__PURE__ */ new Set();
    return links.map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l)).filter((l) => !/^https?:\/\/[^/?#]+\/?([?#]|$)/i.test(l)).filter((l) => !/unsubscribe|removerequest|optout|opt-out|privacy|terms|facebook|instagram|twitter|linkedin|youtube|wa\.me|\.(png|jpe?g|gif|svg)(\?|$)|\/img\d*\//i.test(l)).filter((l) => seen.has(l) ? false : (seen.add(l), true));
  }
  function senderLabel(from) {
    var _a;
    const m = /^\s*"?([^"<]*?)"?\s*<[^@>]*@([^>]+)>/.exec(from);
    if (m) return m[1] ? `${m[1].trim()} (${m[2].trim()})` : m[2].trim();
    const domain = (_a = /@([\w.-]+)/.exec(from)) == null ? void 0 : _a[1];
    return domain != null ? domain : from.trim();
  }
  var GIFT_WORDING = /קיבלת מתנה|קיבלת שובר|קיבלת כרטיס|שלחו לך|שובר דיגיטלי|שובר מתנה|כרטיס מתנה|כרטיס שי|גיפט ?קארד|גיפט ?כארד|תו(?:ו)? קנייה|תו שי|קוד מימוש|קוד השובר|קוד שובר|מימוש השובר|למימוש המתנה|לקבלת המתנה|gift ?card|e-?gift|gift voucher|you(?:'ve| have) (?:received|got) a gift|sent you a gift|your gift/i;
  var PROMOTION = /בקני(?:י)?ה מעל|לכל רוכש|במתנה ב(?:קנייה|רכישה)|\d+\s?%|מבצע|הנחה|משלוח חינם|קופון הנחה|\bsale\b|% off|free shipping|discount|limited time/i;
  function looksLikeReceivedGift(text, hasCode) {
    if (!GIFT_WORDING.test(text)) return false;
    return hasCode || !PROMOTION.test(text);
  }
  function toInboxItem(msg, opts) {
    var _a, _b, _c, _d;
    const subject = header(msg.payload, "Subject");
    const { text, html } = extractBodies(msg.payload, opts.decode);
    const fromHtml = html ? htmlToText(html) : { text: "", links: [] };
    const body = text.trim() || fromHtml.text;
    const links = usefulLinks([...extractUrls(text), ...fromHtml.links]);
    const all = [subject, body, ...links].join("\n");
    const parsed = parseGiftMessage(all, { source: "gmail", lang: (_a = opts.lang) != null ? _a : "he", now: opts.now });
    if (!looksLikeReceivedGift(`${subject}
${body}`, !!parsed.fields.code)) return null;
    if (parsed.fields.discount !== void 0 && parsed.fields.amount === void 0) return null;
    if (!parsed.isGiftCard && !parsed.fields.code && !parsed.fields.redeemUrl) return null;
    const fields = { ...parsed.fields };
    if (fields.expiresOn && fields.expiresOn < opts.today) return null;
    if (fields.redeemUrl && !links.includes(fields.redeemUrl)) links.unshift(fields.redeemUrl);
    else if (fields.redeemUrl) links.sort((a, b) => a === fields.redeemUrl ? -1 : b === fields.redeemUrl ? 1 : 0);
    const received = Number(msg.internalDate);
    return {
      status: "new",
      receivedAt: new Date(Number.isFinite(received) && received > 0 ? received : Date.now()).toISOString(),
      from: senderLabel(header(msg.payload, "From")).slice(0, 120),
      subject: subject.slice(0, 200),
      fields,
      links: links.slice(0, 5),
      snippet: body.slice(0, 1500),
      // The code, or else the gift link, identifies the gift better than the email text does.
      sourceHash: fingerprint("gmail", (_d = (_c = (_b = fields.code) != null ? _b : fields.redeemUrl) != null ? _c : msg.id) != null ? _d : subject),
      ...opts.receivedBy ? { receivedBy: opts.receivedBy } : {}
    };
  }

  // src/main.ts
  var BACKFILL_DAYS = 365;
  var RECENT_DAYS = 3;
  var TIME_BUDGET_MS = 4.5 * 60 * 1e3;
  var BACKFILLED = "BACKFILLED";
  function config() {
    const c = typeof GIFTY_CONFIG === "undefined" ? void 0 : GIFTY_CONFIG;
    if (!(c == null ? void 0 : c.projectId) || !c.householdId) {
      throw new Error("Missing Config.gs. In Gifty: Settings → Gmail import → Copy setup, then paste it into a file named Config.gs.");
    }
    return c;
  }
  function decode(data, charset) {
    let bytes;
    if (Array.isArray(data)) {
      bytes = data;
    } else {
      const clean = data.replace(/[\s=]/g, "").replace(/\+/g, "-").replace(/\//g, "_");
      bytes = Utilities.base64DecodeWebSafe(clean + "=".repeat((4 - clean.length % 4) % 4));
    }
    const blob = Utilities.newBlob(bytes);
    try {
      return blob.getDataAsString(charset);
    } catch {
      return blob.getDataAsString("UTF-8");
    }
  }
  function createItem(cfg, id, item) {
    const res = UrlFetchApp.fetch(createUrl(cfg.projectId, `households/${cfg.householdId}/inbox`, id), {
      method: "post",
      contentType: "application/json",
      headers: {
        Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
        // Count the call against the Gifty Firebase project, not the script's hidden Google Cloud
        // project (where Firestore isn't turned on).
        "X-Goog-User-Project": cfg.projectId
      },
      payload: JSON.stringify({ fields: toFields(item) }),
      muteHttpExceptions: true
    });
    const code = res.getResponseCode();
    if (code === 200) return true;
    if (code === 409) return false;
    if (code === 403 || code === 401) {
      throw new Error(
        `Firebase refused the write. This Google account needs the "Cloud Datastore User" and "Service Usage Consumer" roles on the Gifty project (docs/GMAIL_IMPORT.md, step 1). Details: ${res.getContentText().slice(0, 300)}`
      );
    }
    throw new Error(`Firebase error ${code}: ${res.getContentText().slice(0, 300)}`);
  }
  function scan() {
    var _a, _b;
    const cfg = config();
    const started = Date.now();
    const props = PropertiesService.getScriptProperties();
    const backfill = props.getProperty(BACKFILLED) !== "1";
    const q = buildQuery(backfill ? BACKFILL_DAYS : RECENT_DAYS);
    const today = Utilities.formatDate(/* @__PURE__ */ new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    let checked = 0;
    let added = 0;
    let skipped = 0;
    let pageToken;
    let finished = true;
    do {
      const page = Gmail.Users.Messages.list("me", { q, maxResults: 100, pageToken });
      for (const { id } of (_a = page.messages) != null ? _a : []) {
        if (Date.now() - started > TIME_BUDGET_MS) {
          finished = false;
          break;
        }
        checked++;
        let item = null;
        try {
          const msg = Gmail.Users.Messages.get("me", id, { format: "full" });
          item = toInboxItem(msg, { decode, today, lang: (_b = cfg.lang) != null ? _b : "he", receivedBy: cfg.name });
        } catch (e) {
          skipped++;
          console.warn(`Skipped an email that couldn't be read: ${String(e).slice(0, 200)}`);
        }
        if (item && createItem(cfg, id, item)) added++;
      }
      pageToken = finished ? page.nextPageToken : void 0;
    } while (pageToken);
    if (finished) props.setProperty(BACKFILLED, "1");
    console.log(`Checked ${checked} emails, sent ${added} new gift emails to Gifty${skipped ? `, skipped ${skipped} unreadable` : ""}${finished ? "" : " (more next run)"}.`);
  }
  function setup() {
    config();
    for (const t of ScriptApp.getProjectTriggers()) {
      if (t.getHandlerFunction() === "scan") ScriptApp.deleteTrigger(t);
    }
    ScriptApp.newTrigger("scan").timeBased().everyMinutes(15).create();
    console.log("Gifty will check your Gmail every 15 minutes. Running the first search now…");
    scan();
  }
  function stop() {
    for (const t of ScriptApp.getProjectTriggers()) {
      if (t.getHandlerFunction() === "scan") ScriptApp.deleteTrigger(t);
    }
    console.log("Gifty no longer checks your Gmail.");
  }
  return __toCommonJS(main_exports);
})();

/** Run once to start: checks the setup, schedules a search every 15 minutes, and searches now. */
function setup() { GiftyGmail.setup(); }
/** Searches for new gift card emails (the schedule runs this). */
function scan() { GiftyGmail.scan(); }
/** Run to turn the import off. */
function stop() { GiftyGmail.stop(); }
