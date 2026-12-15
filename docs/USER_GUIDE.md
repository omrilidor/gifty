# Gifty: how to install and use it

Gifty keeps all your gift cards in one place, sorted by which one expires first. Two phones can
share one list: a card added on one phone shows up on the other.

The app shows English or Hebrew, following your phone's language. Each button below is written in
both languages, like this: **Add card** (**הוספת כרטיס**).

**Contents**
1. [Install the app](#1-install-the-app)
2. [First time you open it](#2-first-time-you-open-it)
3. [Share one list between two phones](#3-share-one-list-between-two-phones)
4. [Add a gift card](#4-add-a-gift-card)
5. [Your wallet (the main screen)](#5-your-wallet-the-main-screen)
6. [Use a card in a shop](#6-use-a-card-in-a-shop)
7. [Expiry reminders](#7-expiry-reminders)
8. [Settings](#8-settings)
9. [Privacy and safety](#9-privacy-and-safety)
10. [Problems and fixes](#10-problems-and-fixes)

---

## 1. Install the app

Gifty isn't in the Google Play Store. You install it from a file called **`Gifty.apk`**.

1. **Get the file onto your phone.** Whoever has the file sends it to you, for example on WhatsApp
   as a **Document** (📎 → **Document**), not as a photo. Google Drive works too.
2. **Tap the file** on your phone to open it.
3. Samsung will say that installing apps from this source is blocked. Tap **Settings**, turn on
   **Allow from this source**, then go back.
4. Tap **Install**.
5. If **Google Play Protect** warns that it doesn't recognise the app, tap **More details** →
   **Install anyway**. This shows up because the app isn't from the Play Store.
6. Tap **Open**. Gifty is now in your apps list like any other app.

**Updates:** most new versions arrive by themselves over the internet. When one has downloaded,
the main screen shows **"A new version is ready"** (**"גרסה חדשה מוכנה"**). Tap **Restart**, or
just keep going: it starts the next time you open Gifty. Only rarely (bigger changes) will you get
a new `Gifty.apk` again. Then do the same as above: tapping **Install** replaces the old version,
and your cards stay.

---

## 2. First time you open it

1. **Allow notifications** when Gifty asks. That's how it reminds you before a card expires.
2. **Unlock Gifty** with your phone's PIN, pattern or password. Fingerprint and face are not
   accepted, on purpose. Gifty locks itself because it holds gift card codes, which are like cash.
   - It asks again every time you open it, and after you've been away from it for a minute.
   - You can turn the lock off in [Settings](#8-settings).

---

## 3. Share one list between two phones

Do this once, so you both see the same cards. You need both phones and an internet connection.
You can also skip it: then the cards stay on your own phone only.

**On the first phone:**
1. Tap the **⚙️** at the top of the main screen.
2. Under **Share with your partner** (**שיתוף עם בן/בת הזוג**), tap **Sign in with Google**
   (**התחברות עם Google**) and choose your Google account.
3. Tap **Start a shared list** (**פתיחת רשימה משותפת**).
4. Tap **Create an invite code** (**יצירת קוד הזמנה**). A code like `ABCD-EFGH` appears.
5. Send the code to your partner (tap **📤** to share it), or just read it out.

**On the second phone:**
1. Tap **⚙️** → **Sign in with Google** and choose **your own** Google account.
2. Type the code in the box and tap **Join with a code** (**הצטרפות עם קוד**).
3. It says **"Sharing with your partner"**. You're done.

Good to know:
- An invite code works for **24 hours**. If it expired, make a new one on the first phone.
- Cards that were already on either phone are copied into the shared list.
- Changes show up on the other phone within a few seconds. Without internet, you can still see and
  add cards; they're sent when you're back online.
- When one of you adds a card (by hand, pasted, from a link or from Gmail), the other phone gets a
  notification, like **"New card: Fox (₪200) · Added by Dana"**. Tap it to open the card. Each
  phone starts getting them after it opens Gifty once while signed in. To turn them off: phone
  **Settings → Notifications → Gifty → Cards added on the other phone**.
- A shared list holds two people.

---

## 4. Add a gift card

Tap the round **+** button at the bottom of the main screen.

### The quick way: paste the message

When you get a gift card by email, WhatsApp or text message:

1. In that message, **copy** the text, or just the link. (Press and hold → **Copy**.)
2. In Gifty, tap **+**, then **Paste from clipboard** (**הדבקה מהלוח**).
3. Gifty fills in what it finds: the store, amount, code and expiry date.
4. **If the message has a link but no code**, Gifty also opens the link by itself in the background
   and reads the gift details from it. This takes a few seconds ("Reading the link…").
5. **Check every field**. Gifty can get things wrong. Then tap **Save** (**שמירה**).

You can also paste the text into the box yourself and tap **Fill in** (**מילוי**).

**Discount coupons** (a personal code for, say, 40% off at a store's branches) work the same way:
paste the message, and Gifty fills in the store, the code and the last day, and writes the
discount in the notes. They have no amount. Gifty adds coupons only when you paste them; the Gmail
import skips them.

### By hand

Fill in the fields yourself and tap **Save**. Only **Name** is required.

| Field | What to write |
|---|---|
| **Name (store or card)** | Where you can use it, e.g. *Fox Home* or *BuyMe Fashion* |
| **Also usable at** | Other stores for the same card, separated by commas, e.g. *Castro, Golf* |
| **Issued by** | Who the gift came from, e.g. *BuyMe* (optional) |
| **Code / card number** | The code you give the cashier |
| **PIN** | The secret number, if the card has one |
| **Amount (₪)** | How much the card is worth. For a voucher for one item (e.g. "a book up to ₪100"), write what it's worth |
| **Expires on** | Tap to choose a date. Leave it empty if the card doesn't expire |
| **Redeem link** | The gift's web link, if it has one. **Fill in from the link** reads the details from it |
| **Barcode type** | Choose **Barcode** or **QR** if the shop scans the code. Gifty draws it from the code |
| **Received by** / **Notes** | Anything you want to remember |

### From your Gmail, automatically

Once the [Gmail import](GMAIL_IMPORT.md) is set up, Gifty adds the gift cards it finds in your Gmail
to the wallet by itself, and the main screen says **"📬 Added 2 gift cards from Gmail"**
(**"נוספו 2 כרטיסי מתנה מ-Gmail"**). Tap it to close it.
- If the email only had a link, Gifty opens the link in the background and fills in the code.
- Gifts already in the wallet aren't added twice.
- Open each new card once and check it. If one isn't a real gift card, delete it; it won't come back.
- A card without a code: **Edit** → **Fill in from the link**, or type the code.

---

## 5. Your wallet (the main screen)

- Cards are **sorted by expiry date**: the one that runs out first is at the top.
- Each card shows how long is left, e.g. *Expires in 5 days*. Cards that expire soon are highlighted.
- **Tabs at the top:** **Active**, **Expired**, **Used**, **All**.
- **Search:** type a store name to find every card that can be used there, including stores under
  **Also usable at**. English or Hebrew names both work.
- Tap a card to open it.

---

## 6. Use a card in a shop

Open the card. From there:

- **Show at register** (**הצגה בקופה**): shows the code and barcode in large print, at full
  screen brightness, for the cashier to scan. Tap anywhere to close.
- **Copy** next to the code or PIN copies it, to paste in a website or app.
- **Open redeem link** (**פתיחת קישור למימוש**): opens the gift's web page.

**After you've paid:**
- **Used only part of it?** Tap **I used some** (**השתמשתי בחלק**) and type how much you spent.
  Gifty shows what's left, and the **History** lists every use.
- **Used all of it?** Tap **Mark as fully used** (**סימון כמומש במלואו**). The card moves to the
  **Used** tab. If that was a mistake, open it and tap **Mark as not used**.

**Forgot to record it?** For a card with a redeem link, Gifty checks the gift's web page after you
use the card (**Show at register**, **Copy**, or **Open redeem link**): about 2 minutes later, and
once more after 15 minutes. If the page shows a lower balance and you didn't tap **I used some**,
Gifty takes the difference off the card and adds it to the **History** as *"Per the gift page"*.
- If you recorded the use yourself, Gifty doesn't check: your number counts.
- It only checks while Gifty is open on the screen.
- Not every gift page shows a balance. Then nothing changes.

Other options at the bottom of the card screen: **Edit card** (**עריכת כרטיס**), **Archive**
(**העברה לארכיון**: hides it without deleting) and **Delete** (**מחיקה**). Deleting can't be undone.

---

## 7. Expiry reminders

Gifty sends a notification at **09:00** in the morning **30 days and 7 days** before a card expires,
and **on the expiry day itself** (the last day you can use it), so it doesn't go to waste. Cards without an expiry date and cards marked as used get no reminders.

If you don't get reminders: open your phone's **Settings → Notifications → Gifty** and make sure
notifications are on.

---

## 8. Settings

Tap **⚙️** on the main screen.

- **Share with your partner**: sign in and share a list (see [section 3](#3-share-one-list-between-two-phones)).
  **Sign out** stops sharing on this phone. It then shows only the cards saved on it, until you
  sign in again.
- **Gmail import** (**ייבוא מ-Gmail**): copies the settings for the Gmail import
  ([setup guide](GMAIL_IMPORT.md)).
- **Lock Gifty** (**נעילת גיפטי**): turns the lock on or off. Turning it off asks you to unlock
  first, so someone holding your unlocked phone can't just switch it off.
- **App updates** (**עדכוני אפליקציה**): shows which version you have. **Check for updates**
  looks for a new one right away; if it finds one, tap **Restart**.

---

## 9. Privacy and safety

- Your cards are visible only to the two people in the shared list. They're stored in your own
  private Firebase database, which nobody else can read.
- Gifty **never reads your text messages (SMS)**. You decide what to add by pasting it.
- When a link is read, your phone opens it just like your browser would. It isn't sent anywhere else.
- A "new card" notification to the other phone carries only the store and amount, never the code
  or PIN. It travels through Expo's and Google's free push services.
- The [Gmail import](GMAIL_IMPORT.md) only looks at **mail you received**, never mail you sent,
  and it can only read, never send, change or delete anything.
- Treat gift card codes like cash: keep the app lock on.

---

## 10. Problems and fixes

| Problem | What to do |
|---|---|
| **"Installing apps from this source is blocked"** | Tap **Settings → Allow from this source**, go back, tap **Install** |
| **"App not installed"** when updating | A new version must come from the same person or build as the old one. If it keeps failing: uninstall Gifty and install it again. Shared cards come back after you sign in |
| **The lock doesn't appear or says it's unavailable** | Set up a screen lock (PIN, pattern or password) in the phone's **Settings → Lock screen** |
| **"Couldn't check for updates"** | Check the internet connection and try again. Updates also arrive on their own |
| **"Google sign-in isn't set up for this app yet"** | The app's settings in Firebase are missing a step. Ask whoever set up Gifty |
| **"Couldn't sign in"** | Check the internet connection and try again |
| **"That code doesn't exist" / "has expired"** | Check the code, or make a new one on the first phone |
| **A card from one phone doesn't show on the other** | Check that both phones have internet, and that both show **"Sharing with your partner"** in Settings |
| **The link couldn't be read** | Some gift sites hide their details. Fill in the fields by hand; keep the link in **Redeem link** |
| **No reminders** | Phone **Settings → Notifications → Gifty** → turn on |
| **The app closes by itself** | Note what you tapped just before, and tell whoever set up Gifty |
