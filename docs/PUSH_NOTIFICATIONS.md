# "New card" notifications between the two phones

When a card is added on one phone (by hand, pasted, from a link or from Gmail), the other phone
gets a notification: "New card: Fox (₪200) · Added by Dana". Tapping it opens the card.

## How it works ($0, no server)

Firebase Spark has no Cloud Functions, so the phone that adds the card sends the notification:

1. Each phone, once signed in and in a household, saves its Expo push address in
   `households/{id}/devices/{uid}` = `{ token, lang, updatedAt }` (`apps/mobile/src/data/devices.ts`).
2. After a card is added (`CardsContext.addCard`), the phone reads the other member's device and
   posts the message to Expo's free push service, `https://exp.host/--/api/v2/push/send`
   (`apps/mobile/src/lib/push.ts`). Expo hands it to Firebase Cloud Messaging (free).
3. The message is written in the recipient's language and goes to the Android channel `new-cards`
   ("Cards added on the other phone"). It carries the store, amount and card ID, never the code or PIN.

All of this is JS: expo-notifications already includes Firebase Messaging, so it ships over the air.

Limits: a phone that's offline when it adds a card doesn't send the notification later. If both
phones have Gifty open when a Gmail gift arrives, both may add it and each notifies the other.

## One-time setup (owner)

Expo needs a key that lets it send through this Firebase project's Cloud Messaging. Without it the
push service answers "InvalidCredentials" and nothing arrives (the app logs it and carries on).

1. **Make a key that can only send notifications** (safer than the all-powerful Firebase Admin key):
   - [Google Cloud console](https://console.cloud.google.com/) → pick the Firebase project →
     **IAM & Admin → Service Accounts → Create service account**. Name: `gifty-push`.
   - Role: **Firebase Cloud Messaging API Admin**. Done.
   - Open the new account → **Keys → Add key → Create new key → JSON**. A `.json` file downloads.
   - Keep it **outside the repo** (e.g. next to the signing key in `C:/Users/10/.gifty/`). Never commit it.
2. Check that **Firebase console → Project settings → Cloud Messaging → Firebase Cloud Messaging
   API (V1)** says *Enabled*.
3. **Upload the key to Expo**: [expo.dev](https://expo.dev) → project **gifty** → **Credentials** →
   **Android** → application identifier `io.github.omrilidor.gifty` (add it if it isn't listed) →
   **FCM V1 service account key → Add a service account key** → upload the JSON file.
   (Or from `apps/mobile`: `npx eas-cli@latest credentials -p android` → *Google Service Account* →
   *Push Notifications (FCM V1)* → *Upload*.)
4. **Publish the Firestore rules** (`firebase/firestore.rules`, new `devices` block) in the Firebase
   console → Firestore → Rules. Without them the phones can't save their push address.
5. Publish the app update over the air (`docs/OTA_UPDATES.md`), open Gifty on **both** phones
   (each one saves its address on start), then add a test card on one phone.

## If nothing arrives

- Run the app from Metro and watch the log: "Telling the other phone about a new card failed" shows
  the push service's answer (e.g. `InvalidCredentials` = step 3 missing).
- Firebase console → Firestore → `households/{id}/devices`: there should be one document per person.
  Missing = that phone hasn't opened Gifty since the update, notifications are off for Gifty, or the
  rules weren't published.
- Phone **Settings → Notifications → Gifty**: notifications on, and the channel
  *Cards added on the other phone* on.
