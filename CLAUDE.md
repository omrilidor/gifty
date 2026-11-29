# Gifty — notes for Claude

Shared gift card wallet for a couple's two Android phones. Cards come from
Gmail and SMS, are sorted by expiry, and are used from the app. Full plan: `docs/DEV_PLAN.md`.

## Ground rules
- **Top priority: $0.** No paid services, no credit card (Firebase Spark only — no Cloud
  Functions, no Cloud Storage; no Play Store).
- **This repo is public.** Never commit real gift card codes, real messages, emails, keys,
  `google-services.json`, keystores or `.env` files. Real samples go in `samples/` (git-ignored).
  Test fixtures must be synthetic.
- **Always work on a feature branch** (`feature/<topic>`), never commit to `main`. Push the
  branch; the owner merges.
- Android only. App is sideloaded (USB/ADB), not published.

## Layout
- `apps/mobile` — Expo SDK 58 app (expo-router, routes in `src/app/`). Read `apps/mobile/AGENTS.md`:
  Expo APIs change every SDK — check installed `.d.ts` / versioned docs, don't trust memory.
- `packages/core` — card model, expiry/balance/reminder logic (pure TS, vitest).
- `packages/parser` — extracts card fields from SMS/email text (pure TS, vitest). Shared with the
  future Gmail Apps Script.
- `firebase/firestore.rules` — households / invites / cards rules (not yet tested in the emulator).

Workspace packages export raw TypeScript (`main: src/index.ts`); Metro and vitest consume it directly.

## Commands (repo root)
```sh
npm install
npm test                       # core + parser tests
npm run typecheck
npm run mobile                 # Expo dev server (Expo Go works for Phase 1)
cd apps/mobile && npx expo-doctor
cd apps/mobile && npx expo export --platform android --output-dir <tmp>   # proves the bundle builds
```
Use `npx expo install <pkg>` (not npm add) for anything native in `apps/mobile`.

## Gotchas already hit
- **React must be exactly 19.3.0** (pinned via root `overrides`). React Native refuses a React
  version that differs from its renderer; expo-doctor flags duplicates.
- **bwip-js:** import from `bwip-js/generic` (the RN build needs react-zlib-js). Don't pass
  `height` for QR codes — `height: undefined` throws.
- Dates: expiry is a calendar day `YYYY-MM-DD` in local time; use helpers in `packages/core/src/dates.ts`.
- **Root `.gitignore` private-data rules must be anchored** (`/data/`, not `data/`) — the bare rule
  once silently ignored `apps/mobile/src/data` and the repository files never got committed.
  Run `git status` after adding a new folder.
- **Gift link pages:** many are SPA shells that answer HTTP 404 and build the page with JS, and
  hide the code behind "tap to reveal". `LinkReader` therefore ignores HTTP errors and hooks
  fetch/XHR (before-content script) to keep JSON responses. GoGift (`api.gogift.co.il/api/gift-card/<token>`):
  code = `serialNumber`, PIN = `cvv`, store = `supplierName`, expiry `validUntil` as `DD.MM.YYYY`.
  Email links are often Mailjet trackers (`*.mjt.lu/lnk/...`); the WebView follows the redirect.
- Code inside a JS template string (the WebView scripts) loses single backslashes: write `\\s` (or
  `[\\s]`) in the TS source, and check the evaluated script with `new Function()`.
- Editing files from Bash heredocs + Python on this PC collapses `\\` to `\`; use the Edit tool for
  anything containing backslashes.
- Known store names are shown in the app's language (`displayName(vendor, lang)`); pass `lang` to
  `parseGiftMessage` / `parseGiftPage`.
- **Native Android build (Windows):** `JAVA_HOME` = Android Studio's `jbr`, SDK in
  `%LOCALAPPDATA%\Android\Sdk` (adb at `platform-tools\adb.exe`, not on PATH). The default CMake 3.22
  ships Ninja 1.10, which fails with "Filename longer than 260 characters" (gesture-handler codegen)
  even with Windows long paths on. Fix: CMake 3.31.6 (Ninja 1.12) installed in the SDK, and
  `apps/mobile/android/local.properties` has `cmake.dir=C:/Users/10/AppData/Local/Android/Sdk/cmake/3.31.6`
  (forward slashes). `android/` is generated and git-ignored: re-create `local.properties` after
  `expo prebuild --clean`. Build: `npx expo run:android --no-bundler` (~7 min warm); then serve JS with
  `npx expo start` + `adb reverse tcp:8081 tcp:8081`.
- Storage goes through `CardRepository` (`apps/mobile/src/data`). Phase 1 = `LocalCardRepository`
  (expo-sqlite kv-store). Firestore will be another implementation; screens shouldn't change.

## Status (2026-11-28)
Branch `feature/phase-1-wallet` (pushed, not merged):
- Done: wallet list sorted by expiry + filters + totals; card detail (copy code/PIN, barcode/QR,
  full-screen register view at max brightness, redeem link, partial usage + history, used/archive,
  edit/delete); add by hand or by pasting a message (parser); local expiry reminders 30/7/1 days;
  Hebrew/English UI; Firestore rules; 22 unit tests.
- Branch `feature/app-lock` (on top of phase-1, pushed): lock using the phone's own unlock method (fingerprint, PIN or pattern) on start and after
  60 s in background (`src/state/AppLock.tsx`, timing in `packages/core/src/lock.ts`), Settings
  screen with an on/off switch (turning it off needs auth). On by default.
- Branches phase-1, app-lock, feedback-round-1 merged to main (PR #1). Cards are NIS only (no currency picker).
- Owner tested in Expo Go on 2026-11-28: list/expiry/redeem link/usage/lock/persistence all work.
- Branch `feature/feedback-round-1` (on top of app-lock, pushed): totals header removed; cards have
  `places[]` + wallet search (`matchesSearch`); parser much better at free Hebrew text (store after
  ל/למימוש ב, place lists, Hebrew/English month names, ש''ח, amount words, ~40 vendors with
  whole-word matching); **link reader**: `components/LinkReader.tsx` opens the gift URL in a hidden
  `react-native-webview` on the phone, collects title/meta/innerText/embedded JSON, and
  `parseGiftPage` (`packages/parser/src/page.ts`) turns it into fields. Runs automatically when a
  pasted message has a link, or via "Fill in from the link". Not yet tried on real gift pages —
  vendor-specific tweaks need real pages saved in `samples/`.
- `expo lint` not set up yet.

## Next
1. Owner tries Phase 1 in Expo Go; fix what comes up.
2. Phase 1 is feature-complete once `feature/app-lock` is merged. `expo lint` still to set up.
3. Firebase: owner creates the Spark project (package `io.github.omrilidor.gifty`), then add
   Google sign-in, household + invite-code pairing, `FirestoreCardRepository`. Needs a dev build
   (`npx expo run:android`) → Android Studio + JDK 17 on the owner's PC.
4. Phase 2 SMS (local Expo module in Kotlin), Phase 3 Gmail (Apps Script via clasp).

Phones: Samsung Galaxy Note20 (owner, unlocks with pattern) and Galaxy S23 (wife, PIN). Both Samsung
One UI, Android 13+ → modern BiometricPrompt; Samsung's "restricted settings" applies to sideloaded
SMS access in Phase 2.

Owner decisions: reminders 30/7/1 days, lock relocks after 60 s, NIS only, card screen layout OK.
Still waiting on the owner for: app language preference,
usual vendors, and real sample messages in `samples/`.
