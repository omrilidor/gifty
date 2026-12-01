# New-APK updates (in-app "Install")

Most changes reach the phones **over the air** (`docs/OTA_UPDATES.md`). A change to native code
(new native package, plugin, `modules/`, permission, Expo SDK) needs a new APK. From build 2
(app version 1.1.0) on, the app installs new APKs by itself:

1. The app checks
   `https://github.com/omrilidor/gifty/releases/latest/download/gifty-update.json` on start and
   when it comes back (at most every 6 hours), and in **Settings → App updates → Check for a new
   app version**.
2. If its `versionCode` is higher than the installed one, the wallet shows **📦 New app version
   X · Install**.
3. **Install** downloads `Gifty.apk` from the release and opens Android's "Update this app?"
   window. The first time, Android first asks to allow Gifty to install apps (**Allow from this
   source**); Gifty continues by itself after you come back.
4. Tap **Update**. It's an update of the same app signed with the same key, so **cards, settings
   and sign-in stay**. Gifty closes; open it again.

Downloads are only accepted from this repo's releases (`packages/core/src/apkRelease.ts`), and
Android refuses an "update" signed with any other key, so nobody else can push an app to the phones.

The APK is public (the repo is public). It contains the Firebase web config (project ID, API key),
which isn't a secret: the Firestore rules only let household members read or write cards.

## Publishing a new APK

1. Bump **both** in `apps/mobile/app.json`: `version` (e.g. 1.1.0 → 1.2.0) and
   `android.versionCode` (+1). The app only offers a higher versionCode.
2. Build the release APK (`CLAUDE.md` → "How to ship an app update", native change).
3. From `apps/mobile`: `node scripts/publish-apk.mjs "Short what's new"`
   (needs `gh` logged in). It creates the GitHub Release `apk-<versionCode>` with `Gifty.apk` +
   `gifty-update.json` and marks it latest.
4. Record the new runtime version (fingerprint) in `CLAUDE.md`. Over-the-air updates published
   after this only reach phones that installed this APK.

Phones on builds older than 2 (no updater) need the APK sent by hand once.

## Undo a bad release

`gh release delete apk-<n> --repo omrilidor/gifty`. Phones that already installed it keep it; ship
a fix as build n+1 (a lower versionCode can't be installed over a higher one without uninstalling).
