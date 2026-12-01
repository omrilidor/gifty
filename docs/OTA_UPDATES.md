# Over-the-air updates (EAS Update)

Gifty gets new versions over the internet, so most changes no longer need a new `Gifty.apk`.
This uses **EAS Update on Expo's free plan** (two phones are far within it). No credit card is needed.

## How it works

- Every APK carries a **runtime version**: a fingerprint of its native code (native packages,
  config plugins, `modules/`, native settings in `app.json` / `app.config.js`).
- `eas update` uploads the new JavaScript and images to Expo, labelled with the same fingerprint, on
  the **`production`** channel. We build with gradle, not EAS Build, so the APK asks for that
  channel with the `expo-channel-name` request header (set in `apps/mobile/app.config.js`).
- The phones check when Gifty starts, and again when it comes back to the foreground (at most once an
  hour). A new version downloads in the background. Then the wallet shows **"A new version is
  ready, Restart"**. If nobody taps it, the new version starts the next time Gifty is opened from
  scratch.
- **Settings → App updates** shows the running version ("as installed" or "updated dd/mm/yyyy
  hh:mm") and has a **Check for updates** button.
- An update only reaches APKs with the **same fingerprint**. When native code changes, the
  fingerprint changes, and you need to build and install a new APK by hand (see below).

## One-time setup

1. **Create a free account** at [expo.dev](https://expo.dev/signup).
2. **Log in** on the PC (repo root or `apps/mobile`):
   ```sh
   npx eas-cli@latest login
   ```
3. **Create the EAS project:**
   ```sh
   cd apps/mobile
   npx eas-cli@latest init
   ```
   Accept creating the project `@<your-account>/gifty`. Because the app config is a script
   (`app.config.js`), eas may say it can't write the project ID into it. That's expected: copy the
   **project ID** it prints (a UUID; also shown on the project's page on expo.dev).
4. **Save the ID in the private file** `apps/mobile/expo-project.json` (git-ignored, like
   `google-services.json`; the repo is public):
   ```json
   { "projectId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", "owner": "<expo account>" }
   ```
   `owner` is the expo.dev account that owns the project (the `@<account>` part of its name). It's
   required when that's a team/organization rather than your personal account. If `eas init`
   wrote `extra.eas.projectId` / `owner` into `app.json`, move them here and undo that change.
   Without this file, builds have updates turned off ("Automatic updates are off in this build").
5. Check that the config is complete:
   ```sh
   npx expo config --type public          # shows updates.url = https://u.expo.dev/<id>
   npx eas-cli@latest project:info        # shows the project
   ```
6. Build and install the release APK once (see "Ship a native change" below). From then on, JS-only
   changes go over the air.

## Ship a JS-only change (most changes)

From `apps/mobile`, on the PC that builds the APKs (it has `google-services.json` and
`expo-project.json`; without them the fingerprint differs and the update reaches nobody):

```sh
npx eas-cli@latest update --channel production --environment production --platform android --message "What changed"
```

- `--environment` is required for SDK 55 and newer.
- The first run creates the `production` channel and branch.
- The phones pick it up on the next start / return to the app, then show the Restart banner.

To check that the update matches the installed APKs, compare
`npx expo-updates runtimeversion:resolve --platform android` with the runtime version that `eas
update` prints and with the one from the last APK build (written down in `CLAUDE.md`).

## Ship a native change (needs a new APK)

Needed after: adding or upgrading a package with native code (`npx expo install ...`), changing a
config plugin or native settings in `app.json` / `app.config.js`, changing `apps/mobile/modules/`,
or upgrading the Expo SDK. If unsure, run `runtimeversion:resolve`: if the value changed, build an
APK. Follow "How to ship an app update" in `CLAUDE.md`, install the APK on both phones, and write the
new runtime version in `CLAUDE.md`.

## Undo a bad update

```sh
npx eas-cli@latest update:rollback        # interactive: pick the channel/branch, roll back
```

Or fix the code and publish a new update. Phones that get an update that crashes on start fall back
to the version they had before by themselves.

## Turn updates off

Delete `apps/mobile/expo-project.json` and build a new APK.
