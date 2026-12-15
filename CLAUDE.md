# Gifty — notes for Claude

Shared gift card wallet for a couple's two Android phones. Cards come from
incoming Gmail (no SMS reading: owner decision, phishing risk) or are added by hand, are sorted by expiry, and are used from the app. Full plan: `docs/DEV_PLAN.md`.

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
- `firebase/` — `firestore.rules` (households / invites / cards / inbox / devices) + `tests/rules.test.ts` (22 emulator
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
- **OTA fingerprint vs line endings:** the fingerprint hashes native files (e.g. `modules/*/android`)
  byte for byte, and this PC has `core.autocrlf=true`. A checkout that rewrote the modules with CRLF
  changed the runtime version (an OTA would have reached no phone). `.gitattributes` now forces LF;
  still, **always resolve the fingerprint before `eas update`** and compare with the installed one.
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
  before `expo prebuild` (its file watcher locks `android/` → EBUSY). Same EBUSY if the agent's own
  PowerShell/Bash session has its working directory inside `android/` (it persists between calls):
  `Set-Location`/`cd` to the repo root first; use `gradlew -p <android dir>` instead of cd-ing in.
  After a build, `gradlew --stop` before the next one if Gradle can't delete a jar in node_modules.
- **Firebase BoM pinned to 34.19.0** (`plugins/withFirebaseBom.js`): BoM 35 (firebase-auth 25) is
  compiled with Kotlin 2.4 and RN 0.88 builds with Kotlin 2.2 → "incompatible version of Kotlin".

## Status (2026-12-01) — read this first in a new session

**On `main`** (PRs #1–#4): wallet sorted by expiry, filters, search, places; card screen (copy
code/PIN, barcode/QR full-screen at max brightness, redeem link, partial use + history,
used/archive, edit/delete); add by hand, by pasting a message, or from a gift link (hidden WebView
`components/LinkReader.tsx` + `parseGiftPage`, verified on a real GoGift link on both phones);
expiry reminders 30/7/0 days at 09:00; app lock; Hebrew/English UI; NIS only; Google sign-in + shared
household with a 1-day invite code + Firestore sync (working on both phones); signed release APK;
expo lint; rules tests; `docs/USER_GUIDE.md`; Gmail import (`gmail-sync` Apps Script + inbox rules,
`docs/GMAIL_IMPORT.md`). 2026-12-01: rules published, wife granted the IAM roles, **owner's Gmail
import ran for real** ("Checked 25 emails, sent 2", Firestore write OK) with the fixed Code.gs from
`feature/gmail-auto-add` (the Apps Script Gmail service gave a body as bytes → "Could not decode
string"; now handled, unreadable emails are skipped). Wife's import also set up and verified the
same day (non-owner write via IAM roles works: a synthetic test email became a card). The guide's
raw links point at `main`, which lacks that fix until the branches are merged.

**Merged into `main`** (PR #5 = these three, PR #6 = reminders 30/7/0 at 09:00, PR #7 = balance from the gift page):
1. `feature/device-credential-lock`: lock asks for the phone's PIN/pattern/password only (local module
   `apps/mobile/modules/device-credential`, framework BiometricPrompt with DEVICE_CREDENTIAL;
   expo-local-authentication removed).
2. `feature/ota-updates` (on top of 1): expo-updates ~58.0.23, fingerprint runtime version, channel via
   `updates.requestHeaders`, project ID in git-ignored `apps/mobile/expo-project.json`; wallet
   "A new version is ready" banner, Settings → App updates; `docs/OTA_UPDATES.md`.
3. `feature/gmail-auto-add` (on top of 2): the app turns new inbox items into cards by itself (card ID
   `gmail-<gmailId>`, dedupe via `planInboxImport` in `packages/core/src/inbox.ts`), reads the gift
   link of link-only cards to fill the code; the review screen is gone. Also (2026-12-01) in-app
   APK updates: local module `apps/mobile/modules/apk-updater` (download + FileProvider + system
   installer, REQUEST_INSTALL_PACKAGES), manifest/URL check in `packages/core/src/apkRelease.ts`,
   GitHub Releases on the public repo (owner chose this), app 1.1.0 / versionCode 2,
   `docs/APK_UPDATES.md`.
All three verified on both phones on 2026-12-01 (builds 2 and 3 from branch 3).

**Installed (2026-12-01):** both phones run build 3 (1.1.1) from `feature/gmail-auto-add`, installed
through the in-app "New app version · Install" (verified on both), plus a no-change test OTA
(verified on both: "updated 01/12/2026"). EAS: project `gifty` under the owner's expo team account,
logged in on this PC; projectId + owner in the private `apps/mobile/expo-project.json`. No APK needs
to be sent by hand any more: JS → `eas update`, native → bump version/versionCode, build,
`publish-apk.mjs`.

## Next
0. Done 15-12-2026, published over the air and **verified on both phones**: "new card" notifications
   to the other phone (PR #11; phone-to-phone through Expo's free push service, push addresses in
   `households/{id}/devices/{uid}`, setup in `docs/PUSH_NOTIFICATIONS.md`). The FCM V1 key is a
   send-only service account `gifty-push` (key file in `C:/Users/10/.gifty/`, uploaded to EAS with
   `eas credentials -p android`; the expo.dev web page wanted a keystore first, the CLI didn't).
   Rules with the `devices` block are published. Also pasted discount coupons (PR #10); Gmail import
   stays gift cards only (owner decision 15-12-2026).
1. Publish the balance check (PR #7, JS only) over the air and test it on a real URL gift card.
2. Both Gmail imports run (2026-12-01). Re-paste Code.gs on both accounts only when it changes.
3. Nice to have: Phase 4 (share-to-Gifty, camera scan) and Phase 5 polish from `docs/DEV_PLAN.md`.
4. Phase 2 SMS is dropped: never add SMS permissions.

Installed APKs' runtime version (fingerprint): build 2 (1.1.0, GitHub Release `apk-2`, published
2026-12-01) = `ebd58fdac46e4249101a2ab4280d7cc0a282fdb7` (confirmed by a real OTA). Build 3 (1.1.1, `apk-3`, a no-change test of the in-app APK update) has
the same fingerprint: version/versionCode aren't part of it.

## How to ship an app update
Details: `docs/OTA_UPDATES.md`. JS-only change → over the air, no APK:
1. Code on a `feature/...` branch; `npm run typecheck && npm test && npm run lint`.
2. Check the fingerprint: `cd apps/mobile && npx expo-updates runtimeversion:resolve --platform android`.
   Same as the installed APKs' runtime version (below) → publish from `apps/mobile` on this PC (needs
   the private `google-services.json` + `expo-project.json`, else the fingerprint differs):
   `npx eas-cli@latest update --channel production --environment production --platform android --message "..."`.
   Phones download it on start/resume and show "A new version is ready, Restart".

Native change (fingerprint changed: native package, plugin, `modules/`, app.json native settings,
SDK) → new APK, then record the new runtime version here:
1. Same checks as above.
2. If native packages changed: stop Metro, `cd apps/mobile && npx expo prebuild --platform android
   --no-install` (plugins restore CMake / BoM / signing settings).
3. `cd apps/mobile/android && gradlew.bat app:assembleRelease -x lint -x test
   -PreactNativeArchitectures=arm64-v8a` (JAVA_HOME = Android Studio's jbr, ANDROID_HOME =
   %LOCALAPPDATA%\Android\Sdk). ~3 min warm, ~15 min cold.
   Before building, bump `version` and `android.versionCode` in `app.json`.
4. Publish it: `cd apps/mobile && node scripts/publish-apk.mjs "what's new"` → GitHub Release
   `apk-<versionCode>`; phones on build ≥ 2 show "New app version · Install" and update in place
   (data stays). See `docs/APK_UPDATES.md`. Older builds: copy the APK to the Desktop and send it by
   WhatsApp as a Document. (USB debugging couldn't be turned on on the Note20 on 2026-12-01.)
5. Changed `firestore.rules`? The owner must publish them in the console (no CLI deploy set up).
6. Changed the parser? `npm run build:gmail` and commit `gmail-sync/dist`; users re-paste Code.gs.

## Private things (never commit, never paste in chat)
- `samples/` (owner's real gift emails/messages; git-ignored). Check parser changes against them
  with a temporary test that's deleted afterwards; hide codes/tokens in any output.
- `apps/mobile/google-services.json`; release keystore `C:/Users/10/.gifty/gifty-release.jks` +
  `GIFTY_RELEASE_*` in `~/.gradle/gradle.properties` (backed up in OneDrive "Gifty signing key
  backup"). Firebase project ID / household IDs stay out of the repo.

Phones: Samsung Galaxy Note20 (owner, unlocks with pattern) and Galaxy S23 (wife, PIN). Both Samsung
One UI, Android 13+ → modern BiometricPrompt.

Owner decisions: reminders 30 and 7 days before + on the expiry day, at 09:00 (changed 2026-12-01), lock relocks after 60 s, NIS only, card screen layout OK,
no SMS reading (fake gift card texts are a common phishing trick), Gmail import reads incoming (inbox) mail only, read-only, and adds found
gift cards to the wallet automatically (no review step).
App language follows the phone; the lock is on by default; fingerprint/face are NOT allowed (local
module `modules/device-credential`, BiometricPrompt with DEVICE_CREDENTIAL only; don't bring back
expo-local-authentication, it always ORs in biometrics); user guide stays English only; Gmail import
stays `in:inbox`.
Balance from the gift page (`components/BalanceCheck.tsx`): only cards with a redeem link, only after
a use (show at register / copy / open link), only if no use was recorded by hand; no check on open, no button. Still useful from the owner: more real samples in `samples/`.
