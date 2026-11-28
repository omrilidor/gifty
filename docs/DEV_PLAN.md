# Gifty — Development Plan

> Goal: one shared gift-card wallet on two Android phones. Cards arrive by Gmail or SMS,
> are sorted by expiry date, and can be used straight from the app.
>
> Top priority: **$0 to build and $0 to run.** No credit card anywhere.

---

## 1. Tech stack (recommended)

| Layer | Choice | Why | Cost |
|---|---|---|---|
| Mobile app | **React Native + Expo (TypeScript)**, using an Expo *development build* | One language (TypeScript) for the app **and** the Gmail sync, so the message parser is written once and shared. Expo handles most of the native work; we add one small Kotlin module for SMS. | Free |
| SMS ingestion | **Custom Expo module (Kotlin)**: a `BroadcastReceiver` for new SMS, plus a one-time inbox scan | Only native code can read SMS. Works even when the app is closed. | Free |
| Gmail ingestion | **Google Apps Script**, one small script in each Gmail account, deployed with `clasp` | Runs on Google's servers every ~15 min, even when your phones are off. No OAuth app verification, no server to host. | Free |
| Shared data | **Firebase Firestore** (Spark plan) | Real-time sync between the two phones, works offline, generous free tier (1 GiB, 50k reads/day). The Spark plan never asks for a card. | Free |
| Login | **Firebase Auth with Google Sign-In** | You both already have Google accounts. | Free |
| Reminders | **Local notifications** (`expo-notifications`) scheduled on each phone | Works without a server or Cloud Functions, which would need the paid Blaze plan. | Free |
| Barcode / QR display | `bwip-js` / `react-native-qrcode-svg` + `expo-brightness` | Full-screen code at max brightness for the cashier. | Free |
| Scanning | `expo-camera` (barcodes) + Google ML Kit on-device text recognition | Add physical cards or screenshots. Everything runs on the phone, nothing is sent out. | Free |
| App lock | `expo-local-authentication` | Fingerprint/face to open the app, since it holds codes. | Free |
| Builds | Local Gradle build (`npx expo run:android`) on your PC | Unlimited and free. EAS Build cloud is a free fallback. | Free |
| Updates | Install APK over USB/ADB; later **EAS Update** for over-the-air JS updates | No Play Store needed. | Free |
| Tests | Vitest (parser), Firebase Emulator (security rules) | | Free |

### Deliberately avoided
- **Google Play Store**: costs $25, and Play restricts SMS permissions. We sideload instead.
- **Firebase Cloud Functions / Cloud Storage**: these need the paid Blaze plan (and a card). So we store **barcode values, not images**, in the cloud. Photos stay on the phone.
- **Cloud LLMs for parsing**: free tiers may use your data for training, and gift card codes are sensitive. We use rule-based parsers per vendor, plus a "review" screen for anything they can't read. An on-device AI can be added later if needed.
- **Supabase**: also free, but free projects pause after a week of inactivity. Firebase doesn't.

---

## 2. How it works

```
 Gmail (you)  ──► Apps Script ─┐
 Gmail (wife) ──► Apps Script ─┤     parser (shared TS package)
                               ├──►  Firestore  ◄──► Gifty app (your phone)
 SMS (your phone) ── on-device ┤     household     ◄──► Gifty app (wife's phone)
 SMS (wife's phone) ─ on-device┘
 Manual / camera scan / share-to-Gifty ─────────────┘
```

- **Household**: one Firestore document with your two user IDs. The second phone joins with a one-time invite code. Security rules allow only household members to read or write its cards. *No email addresses or personal data are ever written into this public repo.*
- **Parser**: one TypeScript package used by the app (SMS, shared text) and the Apps Script (email). It recognises known vendors and pulls out brand, code, PIN, amount, expiry and redeem link. Anything uncertain goes to an **Inbox to review** instead of silently becoming a card.
- **Dedupe**: every card stores a hash of its source (Gmail message ID / SMS body + sender), so the same card is never added twice.

### Card data model (Firestore `households/{id}/cards/{cardId}`)
`brand, issuer, code, pin, barcodeFormat, barcodeValue, redeemUrl, amountInitial, amountRemaining, currency, expiresAt, receivedAt, receivedBy, source (gmail|sms|manual|scan|share), sourceHash, status (active|used|expired|archived), notes, createdAt, updatedAt`
plus a `usage` sub-collection (date, amount, who). The remaining balance is the starting amount minus everything logged there.

---

## 3. Repo layout (monorepo)

```
gifty/
  apps/mobile/          Expo app (TypeScript)
    modules/sms-reader/ local Expo module (Kotlin) for SMS
  packages/parser/      shared message parser + tests (synthetic fixtures only)
  gmail-sync/           Apps Script project (TypeScript, bundled with esbuild, deployed with clasp)
  firebase/             firestore.rules, indexes, emulator config
  docs/                 this plan, setup guides
  samples/              YOUR real messages for local testing — git-ignored, never pushed
```

---

## 4. Phases

### Phase 0: Setup (needs you, about 1 hour)
See section 5. Result: the tools are installed, the Firebase project exists, and both phones are ready for USB installs.

### Phase 1: MVP wallet (no auto-import yet)
- Expo project, navigation, Hebrew/English + RTL support
- Google sign-in, create household, pair the second phone with an invite code
- Add/edit a card by hand
- **Home: cards sorted by expiry**, with "expiring soon" highlighted and filters (active / used / all, mine / hers)
- Card screen: big code + barcode/QR at full brightness, copy code/PIN, open redeem link, **"I used ₪X"** → updates the balance, mark as fully used
- Local expiry reminders (e.g. 30 / 7 / 1 days before)
- App lock with fingerprint
- ✅ **Milestone:** an APK installed on both phones, with a shared list that syncs live.

### Phase 2: SMS import
- Kotlin module: live receiver for new SMS + a one-time "scan my inbox" import
- Parser for the SMS vendors you actually receive (from your samples)
- Review inbox for uncertain matches
- Battery-optimisation exemption prompt, so Android doesn't kill the receiver
- ✅ **Milestone:** a gift card SMS appears in the app on both phones within seconds.

### Phase 3: Gmail import
- Apps Script: search for new gift-card emails every 15 minutes → parse → write to Firestore
- Each of you installs it once in your own Gmail (I'll give exact steps)
- First run back-fills existing cards (e.g. the last 2 years)
- ✅ **Milestone:** a gift card email shows up in the app without opening the phone.

### Phase 4: Scan & share
- "Share to Gifty" from any app (an email, WhatsApp message or screenshot)
- Camera: scan a barcode/QR from a physical card; OCR the text
- ✅ **Milestone:** any card, from any source, can be added in under 10 seconds.

### Phase 5: Polish
- Search, archive, statistics ("₪ expiring this month")
- Home-screen widget for the next card to expire
- Over-the-air updates (EAS Update), export/backup to a JSON file
- Background check that reminds you about new cards from the other phone

---

## 5. What I need from you

### Decisions (answer in chat)
1. **App language:** Hebrew, English, or both (switchable)?
2. **Currency:** ₪ only, or several?
3. **Reminders:** how many days before expiry? (default: 30, 7, 1)
4. **Your phones:** model and Android version for each of you (affects SMS and background behaviour, especially on Samsung/Xiaomi).
5. **Vendors:** which gift cards you usually get (e.g. BuyMe, Max, Tav Hazahav, store cards…).

### Sample messages (most important for parsing)
- 5–10 **real gift card emails and SMS** from each of you, across different vendors.
- Put them as `.txt` / `.eml` files in `samples/` in your local copy of the repo. That folder is git-ignored and never uploaded. Masking the actual codes is fine (e.g. `1234-XXXX-XXXX`). I mostly need the layout.
- From them I'll write **synthetic** test fixtures (fake codes) that are safe to commit.

### Accounts (all free, no credit card)
1. **Firebase project:** create one at console.firebase.google.com on the free Spark plan. I'll walk you through it step by step when we get there:
   - add an Android app with package name `io.github.omrilidor.gifty`
   - enable **Authentication → Google**
   - add your PC's debug-key SHA-1 (I'll give you the command)
   - download `google-services.json` into `apps/mobile/` (git-ignored)
   - create a Firestore database
2. **Google Cloud permissions for Gmail sync:** in the same project's IAM page, give both of your Google accounts the role *Cloud Datastore User*.
3. **Expo account** (optional, only for cloud builds / OTA updates later).

### Your PC (Windows)
- Node.js LTS (20 or newer)
- Android Studio (includes the Android SDK, emulator and JDK 17)
- VS Code + Claude Code (for step 4)

### Both phones
- **Developer options → USB debugging** on (for installing over USB)
- Allow notifications and SMS permissions for Gifty when asked
- If Android blocks a permission on a sideloaded app: **App info → ⋮ → Allow restricted settings**

### Your wife's Gmail
- About 5 minutes on her account (or her laptop) to install the Apps Script. Google will show a one-time "unverified app" warning, because it's our own script.

---

## 6. Risks & how we handle them

| Risk | Mitigation |
|---|---|
| Android kills background SMS listening (common on Samsung/Xiaomi) | A battery-optimisation exemption, plus a catch-up inbox scan every time the app opens |
| Play Protect warns about sideloaded apps with SMS permission | Install over USB/ADB from your PC, which is exempt from the sideloading checks |
| Google's upcoming Android developer-verification rules (rolling out by country in 2026–2027) | ADB installs are exempt. If needed later, the free limited-distribution developer account covers personal apps |
| Vendors change their email/SMS formats | Per-vendor parsers with tests, and the review inbox catches anything that no longer matches |
| Gift card codes leaking | Private Firestore with membership rules, app lock, nothing personal in the repo, and real samples git-ignored |
| Free-tier limits | Two users use well under 1% of the Firestore and Apps Script quotas |

---

## 7. Definition of done (v1)
- [ ] Both phones signed in to one household and seeing the same list live
- [ ] New gift card SMS and emails show up automatically (with review when unsure)
- [ ] List sorted by expiry, with reminders before cards expire
- [ ] A card can be shown at the register (code/barcode), its balance updated, and marked as used
- [ ] Total running cost: **$0**
