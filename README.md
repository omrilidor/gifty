# Gifty 🎁

**A shared gift card wallet for two Android phones.** Gifty keeps every gift card in one list,
sorted by which one expires first. It reminds you before a card runs out, and it shows the code or
barcode at the register when you pay.

It started with a real problem at home. My wife kept getting gift cards, scattered across
emails and messages, and some quietly expired before anyone remembered them. Gifty puts them all in one place that both of us can see.

It's built for our two phones and costs **$0** to run. The code is public so anyone can learn
from it or run their own copy.

> Built by "vibe coding": I described what we needed in plain language, and
> [Claude Code](https://claude.com/claude-code) wrote the code, tests and docs with me.

---

## What it does

- 📬 **Finds gift cards in your Gmail by itself** and adds them to the wallet. It reads received mail
  only and can't send, change or delete anything.
- 📋 **Add a card by pasting a message or a gift link.** Gifty fills in the store, amount, code and
  expiry date. If there's a link, it opens it in the background and reads the details from the gift page.
- 📅 **Sorted by expiry date.** Reminders come 30 days and 7 days before a card expires, and on the
  last day, at 09:00.
- 🛒 **Use it at the register.** Gifty shows the code, barcode or QR code full-screen at full
  brightness. You can also copy the code and PIN, or open the redeem link.
- 💰 **Tracks the balance.** Record a partial use, and the history shows every use. For cards with a
  gift link, Gifty also checks the balance on the gift page after you use the card.
- 👫 **One list on two phones.** Each person signs in with Google, and a one-time invite code links
  the second phone. Changes show up on the other phone within seconds and also work offline.
- 🔒 **App lock** with the phone's own PIN, pattern or password.
- 🌐 **Hebrew and English.** The app follows the phone's language, with full right-to-left support.
- 🔄 **Updates itself.** Small changes arrive over the internet. A new app version installs with one
  tap from inside the app.

📖 **Using the app?** The [user guide](docs/USER_GUIDE.md) explains every screen.

---

## Design decisions (and why)

| Decision | Why |
|---|---|
| **$0, no credit card anywhere** | It's a family app. We use the Firebase free plan (Spark), local notifications instead of a server, and installed the app without the Play Store. Nothing can ever send a bill. |
| **No SMS reading** | Fake "you got a gift card" text messages are a common phishing trick. An app that added them by itself would put scams straight into the wallet. Gmail filters most phishing out, and the import never looks at the Spam folder. A real gift card SMS can still be pasted in by hand. |
| **Gmail: received mail only, read-only** | The Gmail import searches `in:inbox -from:me` with Google's read-only permission. It never sees mail you sent and can't change anything. |
| **The Gmail import runs as a Google Apps Script in your own account** | It runs on Google's servers every 15 minutes, even when the phone is off. There's no server to host and no app for Google to review, and it's free. |
| **No AI for reading emails** | Gift card codes are like cash, and free cloud AI services may keep what you send them. Gifty uses simple per-store rules that run locally and have tests. |
| **Gift cards from Gmail are added automatically** | A "review first" screen was one more chore to forget, so it was removed. Now cards just appear. If one isn't a real gift card, delete it and it won't come back. |
| **Lock with the phone's PIN/pattern, not fingerprint or face** | Anyone who can hold the phone up to your face or finger could open it. The PIN is something only you know. |
| **Installed from a file, not the Play Store** | The Play Store costs money and has a review process. Two phones don't need either. |
| **TypeScript everywhere** | The app (React Native + Expo) and the Gmail script share one parser, so a fix for a new store's email format helps both. |
| **Firestore security rules with their own tests** | The repo is public, so the database rules have to keep strangers out. Only the two people in a household can read its cards, and 16 automated tests check this. |
| **Nothing private in the repo** | Real emails, keys and config files are git-ignored. Every test uses made-up codes. |

---

## Set it up

There are two ways to use Gifty:

- **A. Just try it** on one phone. This takes 2 minutes.
- **B. Your own copy**, shared between two phones. This takes an afternoon, mostly clicking through
  Google's consoles. No coding is needed.

### A. Just try it (one phone)

1. On your Android phone, open the [latest release](https://github.com/omrilidor/gifty/releases/latest)
   and download **`Gifty.apk`**.
2. Tap the file. If Android says installing from this source is blocked, tap **Settings → Allow
   from this source**, then go back.
3. Tap **Install**. If Play Protect warns about the app, tap **More details → Install anyway**.
   The warning appears because the app isn't from the Play Store.
4. Open Gifty and add cards by hand or by pasting a message. Cards are saved on your phone only.

Sharing between two phones and the Gmail import need your own Firebase project, which part B sets up.

### B. Your own copy (two phones, sharing, Gmail)

These steps are written for Windows. They work the same way on Mac and Linux, with your own paths.

#### 1. Install the tools (once)

- [**Node.js**](https://nodejs.org) LTS version
- [**Android Studio**](https://developer.android.com/studio). It includes the Android SDK and Java.
  - In Android Studio → **SDK Manager → SDK Tools**, tick **Show Package Details** and install
    **CMake 3.31** or newer. On Windows, the default CMake fails on long file paths.
  - Set `JAVA_HOME` to Android Studio's `jbr` folder (for example
    `C:\Program Files\Android\Android Studio\jbr`).
- [**Git**](https://git-scm.com)

#### 2. Get the code and check it works

```sh
git clone https://github.com/omrilidor/gifty.git
cd gifty
npm install
npm test          # should end with all tests passing
```

#### 3. Make the app yours

Your copy needs its own app ID, or it would clash with mine:

- In `apps/mobile/app.json`, change `"package": "io.github.omrilidor.gifty"` to your own, for
  example `io.github.yourname.gifty`.
- In `packages/core/src/apkRelease.ts` and `apps/mobile/scripts/publish-apk.mjs`, change
  `omrilidor/gifty` to your own GitHub repo. That's where the app looks for new versions.

#### 4. Create a Firebase project (free, no card)

1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **Create a project**.
   Stay on the free **Spark** plan.
2. **Build → Authentication → Get started → Google → Enable → Save.**
3. **Build → Firestore Database → Create database.** Pick a location near you and start in
   **production mode**.
4. Still in Firestore, open the **Rules** tab. Replace everything there with the contents of
   [`firebase/firestore.rules`](firebase/firestore.rules), then click **Publish**.
5. **⚙️ Project settings → Your apps → Android icon.** Enter the package name from step 3 and
   click **Register app**. Skip the rest of the wizard for now.

#### 5. Create your signing key and register it

Android only accepts updates signed with the same key, and Google sign-in only works for keys
registered in Firebase.

1. Create a key. Keep the file and passwords **outside the repo** and back them up. If you lose
   them, the phones can't install updates.
   ```sh
   keytool -genkeypair -v -keystore C:/Users/<you>/.gifty/gifty-release.jks -alias gifty -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Tell the build about it. Create or edit `C:/Users/<you>/.gradle/gradle.properties`:
   ```properties
   GIFTY_RELEASE_STORE_FILE=C:/Users/<you>/.gifty/gifty-release.jks
   GIFTY_RELEASE_STORE_PASSWORD=your-password
   GIFTY_RELEASE_KEY_ALIAS=gifty
   GIFTY_RELEASE_KEY_PASSWORD=your-password
   ```
3. Print the key's **SHA-1** fingerprint:
   ```sh
   keytool -list -v -keystore C:/Users/<you>/.gifty/gifty-release.jks -alias gifty
   ```
4. In Firebase → **⚙️ Project settings → Your apps → your Android app → Add fingerprint**,
   paste the SHA-1 and save.
5. Click **Download google-services.json** and put it in `apps/mobile/`. It's git-ignored and
   stays on your PC. Download it again whenever you add a fingerprint.

#### 6. Build the app

```sh
cd apps/mobile
npx expo prebuild --platform android --no-install
cd android
gradlew app:assembleRelease -x lint -x test -PreactNativeArchitectures=arm64-v8a
```

The first build takes about 15 minutes. Later builds take a few. The app is created at
`apps/mobile/android/app/build/outputs/apk/release/app-release.apk`.

#### 7. Install it on both phones

Rename the file to `Gifty.apk` and send it to each phone. WhatsApp works if you send it as a
**Document** (📎 → Document). Google Drive works too. Then install it as in part A.

#### 8. Share one list

1. Phone 1: **⚙️ → Sign in with Google → Start a shared list → Create an invite code.**
2. Phone 2: **⚙️ → Sign in with Google** with *your own* account, type the code, and tap
   **Join with a code**.

Both phones now show the same cards. The code works for 24 hours.

#### 9. Optional: Gmail import

Each person sets it up once in their own Gmail. It takes about 10 minutes on a computer and
involves copy-paste only. Follow [docs/GMAIL_IMPORT.md](docs/GMAIL_IMPORT.md).

#### 10. Optional: updates without sending files

- **Small changes (JavaScript only)** go out over the air with Expo's free EAS Update. See
  [docs/OTA_UPDATES.md](docs/OTA_UPDATES.md).
- **New app versions** are published as GitHub Releases, and the phones offer **Install** by
  themselves. See [docs/APK_UPDATES.md](docs/APK_UPDATES.md).

---

## Is it safe?

- **Your cards are only in your own Firebase project.** The security rules let only the two
  people in a household read or change its cards.
- **The ready-made APK contains a Firebase "API key".** That's normal for Firebase apps. It only
  identifies the project and isn't a password. The security rules decide who can read what.
- **The Gmail script runs in your own Google account** with read-only access. Google shows an
  "unverified app" warning because it's your own script, not a published app.
- **No SMS, contacts or file permissions.** The app asks for notifications and, for in-app updates,
  permission to install its own new version.

---

## For developers

| Folder | What's in it |
|---|---|
| `apps/mobile` | The Expo / React Native app (screens in `src/app/`) |
| `packages/core` | Card model, expiry, balance and reminder logic (pure TypeScript) |
| `packages/parser` | Reads gift card details from emails, pasted text and gift pages |
| `gmail-sync` | The Gmail import (Google Apps Script, built into `dist/Code.gs`) |
| `firebase` | Firestore security rules and their tests |
| `docs` | User guide, Gmail setup, update guides, [development plan](docs/DEV_PLAN.md) |

```sh
npm test              # logic and parser tests
npm run typecheck
npm run lint
npm run test:rules    # security rules against the local Firebase emulator (needs Java)
npm run build:gmail   # rebuild the Gmail script after a parser change
npm run mobile        # dev server; works with Expo Go for most screens
```

[`CLAUDE.md`](CLAUDE.md) holds the working notes for Claude Code: the gotchas we hit and how a
release is shipped.

## License

[MIT](LICENSE). Use it, change it, make it yours.
