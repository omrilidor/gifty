# Gifty — notes for Claude

Shared gift card wallet for a couple's two Android phones. Cards come from
incoming Gmail (no SMS reading: owner decision, security) or are added by hand, are sorted by expiry, and are used from the app. Full plan: `docs/DEV_PLAN.md`.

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
- `packages/parser` — extracts card fields from email / pasted text (pure TS, vitest). Shared with the
  future Gmail Apps Script.
- `gmail-sync` — Gmail import (Apps Script, TS bundled by esbuild into the committed `dist/Code.gs`;
  users paste it, no clasp). Reads received mail only (`in:inbox -from:me`, gmail.readonly), writes
  `households/{id}/inbox/{gmailId}` via Firestore REST with `ScriptApp.getOAuthToken()` +
  `X-Goog-User-Project` (needs IAM Cloud Datastore User + Service Usage Consumer for non-owners).
  Pure logic in `src/mail.ts` (vitest). Setup: `docs/GMAIL_IMPORT.md`. Rebuild after parser changes.
- `firebase/` — `firestore.rules` (households / invites / cards) + `tests/rules.test.ts` (16 emulator
  tests, project `demo-gifty`, no login). Rules changes must be published by hand in the console.

Workspace packages export raw TypeScript (`main: src/index.ts`); Metro and vitest consume it directly.

## Commands (repo root)
```sh
npm install
npm test                       # core + parser tests
npm run typecheck
npm run lint                   # expo lint (eslint-config-expo)
npm run build:gmail            # regenerate gmail-sync/dist (commit it)
npm run test:rules             # Firestore rules vs the local emulator; needs Java: JAVA_HOME = Android Studio's jbr, its bin on PATH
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
  even with Windows long paths on. Fix: CMake 3.31.6 (Ninja 1.12) installed in the SDK; the config
  plugin `apps/mobile/plugins/withNewerCmake.js` writes `cmake.dir` into `android/local.properties`
  on every prebuild (prebuild deletes that file). Build: `npx expo run:android --no-bundler` (~7 min
  warm); then serve JS with `npx expo start` + `adb reverse tcp:8081 tcp:8081` (the reverse is lost
  whenever the cable is replugged → red "Unable to load script" screen). After installing packages,
  bundle with `--clear` (stale Metro cache gave "Unable to resolve @gifty/core").
- Storage goes through `CardRepository` (`apps/mobile/src/data`): `LocalCardRepository` (expo-sqlite
  kv-store, this phone only) or `FirestoreCardRepository` (household, chosen in `_layout.tsx` when
  signed in and paired). Screens don't know which.
- **Firebase config:** `app.config.js` reads the private `google-services.json` (git-ignored) and
  puts the web OAuth client ID into `extra.googleWebClientId`. No file → Firebase plugins dropped and
  sharing shows as unavailable. Firebase modules are `require`d lazily in `state/Account.tsx`.
  Firestore writes are fire-and-forget (the promise only settles when the server acks, so awaiting it
  hangs offline). Google sign-in needs each signing key's SHA-1 in Firebase; the debug build uses
  RN's public debug keystore (`5E:8F:16:…:F6:25`), so a standalone build needs its own keystore.
- **Release build:** `plugins/withReleaseSigning.js` signs with the key named in
  `~/.gradle/gradle.properties` (`GIFTY_RELEASE_*`; keystore in `C:/Users/10/.gifty/`, outside the
  repo; release SHA-1 `21:9A:ED:…:CA:05` registered in Firebase). Build:
  `cd apps/mobile/android && gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a`
  (~15 min) → `app/build/outputs/apk/release/app-release.apk`, sideloaded as `Gifty.apk`. Debug and
  release have different signatures: switching a phone between them needs an uninstall. Stop Metro
  before `expo prebuild` (its file watcher locks `android/` → EBUSY).
- **Firebase BoM pinned to 34.19.0** (`plugins/withFirebaseBom.js`): BoM 35 (firebase-auth 25) is
  compiled with Kotlin 2.4 and RN 0.88 builds with Kotlin 2.2 → "incompatible version of Kotlin".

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

- 2026-11-29: owner created the Firebase Spark project (Google sign-in, Firestore me-west1, Android
  app registered; `google-services.json` in `apps/mobile/`). Android Studio installed; the debug
  build runs on the Note20 over USB (`feature/dev-build`, on top of `feature/nis-only`).
- Branch `feature/firebase-sync` (on top of dev-build): Google sign-in, household create / invite
  code (`packages/core/src/household.ts`) / join, `FirestoreCardRepository`, one-time upload of the
  phone's local cards into the household (`data/migrate.ts`, local copy kept), Settings → "Share
  with your partner". 2026-11-29: both phones run the signed release APK, signed in and
  synced (owner's test build replaced; its "crash" was the red Metro screen).

- PRs #2 (sharing, release build, guide) and #3 (lint, rules tests) merged 2026-11-29.
- Branch `feature/gmail-import`: parser fixes from real samples (MM/YY expiry, קוד אימות = PIN, no
  header dates), `gmail-sync`, "From Gmail" review list in the app (`state/Inbox.tsx`, `app/inbox.tsx`,
  Settings → Gmail import copies Config.gs), inbox rules + tests (19). Simulated end-to-end on the
  real samples with mocked Apps Script; NOT yet run in real Apps Script.

## Next
1. Owner: merge `feature/gmail-import`, publish the updated `firestore.rules` (inbox), install the new
   APK on both phones, then follow docs/GMAIL_IMPORT.md (IAM roles for the wife first).
2. Phase 2 SMS is dropped: never add SMS permissions.

Phones: Samsung Galaxy Note20 (owner, unlocks with pattern) and Galaxy S23 (wife, PIN). Both Samsung
One UI, Android 13+ → modern BiometricPrompt.

Owner decisions: reminders 30/7/1 days, lock relocks after 60 s, NIS only, card screen layout OK,
no SMS reading (security), Gmail import reads incoming mail only.
Still waiting on the owner for: app language preference,
usual vendors, and real sample messages in `samples/`.
