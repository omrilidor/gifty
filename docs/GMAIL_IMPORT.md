# Gmail import: setup

Gifty can find gift card emails in your Gmail by itself. The app adds them to your shared wallet as
cards, skipping gifts that are already there.

**What it can and can't do**
- It only looks at **mail you received** in your inbox (including the Promotions and Updates tabs).
  Never mail you sent, never Spam or Trash.
- It can **only read**. It can't send, change, label, move or delete any email.
- It runs on Google's servers, in your own Google account, every 15 minutes, even when your phone
  is off. It's free.
- It keeps only what's needed for the gift: the subject, the sender's name (not their address),
  the gift link and details like the amount, and the start of the email's text.
- Cards it adds are marked **From Gmail**. Delete any that aren't real gift cards.

Each of you sets it up **once, in your own Gmail**. It takes about 10 minutes. Use a computer:
Google's script editor doesn't work well on a phone.

---

## Step 1 — Give your partner access (only the person who created the Firebase project)

The script saves what it finds into your Gifty database. The person who created the Firebase
project already has access. Your partner needs two permissions:

0. **Publish the database rules first** (once, and again whenever `firebase/firestore.rules`
   changes): Firebase console → your project → **Firestore Database** → **Rules**. Replace the
   text with the contents of
   [firestore.rules](https://raw.githubusercontent.com/omrilidor/gifty/main/firebase/firestore.rules)
   and click **Publish**.
1. Find your project's ID: Firebase console → ⚙️ **Project settings** → **Project ID**. The
   Google Cloud project usually isn't called "Gifty", so you need the ID.
2. Open **https://console.cloud.google.com/iam-admin/iam?project=YOUR-PROJECT-ID** (put your ID
   in). If it says you have no access, check the account picture in the top-right corner. You must
   be signed in with the account that owns the Firebase project.
3. Click **Grant access**.
4. **New principals:** type your partner's Gmail address.
5. **Select a role:** the list only shows a few roles until you search. In its **Filter** box
   type `datastore.user` and choose **Cloud Datastore User**.
6. Click **Add another role**, filter for `serviceUsageConsumer` and choose **Service Usage
   Consumer**.
7. Click **Save**. Don't give your partner Owner or Editor. These two roles are enough.

This is free and can be removed any time from the same page.

---

## Step 2 — Copy your settings from the app

1. In Gifty on your phone: **⚙️ → Gmail import → Copy setup for Gmail**
   (**ייבוא מ-Gmail → העתקת ההגדרות ל-Gmail**).
   You must already be signed in and sharing a list (see the user guide).
2. Send the copied text to yourself, so you can paste it on the computer. For example, paste it
   into WhatsApp's "Message yourself" chat or into an email to yourself.

It looks like this:

```js
const GIFTY_CONFIG = {
  projectId: '…',
  householdId: '…',
  name: 'Your name',
  lang: 'he',
};
```

---

## Step 3 — Create the script

1. On the computer, open **https://script.google.com** and sign in with **your own** Gmail account.
2. Click **New project**. At the top, click **Untitled project** and rename it to **Gifty Gmail import**.
3. **Show the settings file:** click **⚙️ Project Settings** on the left, and tick
   **Show "appsscript.json" manifest file in editor**.
4. Click **< > Editor** on the left. You'll see two files: `Code.gs` and `appsscript.json`.
5. **appsscript.json:** click it, select everything (Ctrl+A) and delete it. Then open
   [this file](https://raw.githubusercontent.com/omrilidor/gifty/main/gmail-sync/dist/appsscript.json),
   copy all of it (Ctrl+A, Ctrl+C) and paste it in.
6. **Code.gs:** click it, select everything and delete it. Then open
   [this file](https://raw.githubusercontent.com/omrilidor/gifty/main/gmail-sync/dist/Code.gs),
   copy all of it and paste it in.
7. **Config.gs:** click the **+** next to "Files" → **Script**, and name it **Config**. Select
   everything in the new file and replace it with the settings you sent yourself in step 2.
8. Click **💾 Save** (or Ctrl+S).

---

## Step 4 — Start it

1. At the top, in the box next to **▷ Run** and **Debug**, choose **setup**.
2. Click **▷ Run**.
3. Google asks for permission:
   1. Click **Review permissions** and choose your account.
   2. Google shows **"Google hasn't verified this app"**. That's expected: it's your own script,
      not a published app. Click **Advanced** → **Go to Gifty Gmail import (unsafe)**.
   3. Check the list and click **Allow**. What each permission is for:
      - **View your email messages and settings**: reading gift emails (read-only).
      - **View and manage your data in Google Cloud Datastore**: saving them to your Gifty database.
      - **Connect to an external service**: talking to that database.
      - **Allow this application to run when you are not present**: the 15-minute check.
4. The **Execution log** at the bottom shows something like
   `Checked 12 emails, sent 2 new gift emails to Gifty.` The first run looks back one year. Cards
   that already expired are skipped.
5. Open Gifty on your phone. It adds the gifts to the wallet and shows **"📬 Added 2 gift cards
   from Gmail"**. If an email only had a link, Gifty opens the link in the background and fills in
   the code (this takes a few seconds). Open each new card once and check it.

That's it. From now on new gift emails show up within about 15 minutes.

---

## Turning it off

- **Pause:** in the script editor, choose **stop** next to ▷ Run and click **▷ Run**.
- **Remove completely:** in https://script.google.com, open the project's **⋮** menu → **Remove**.
  Then, at https://myaccount.google.com/permissions, remove **Gifty Gmail import**.

Your emails are never changed, so there's nothing to undo in Gmail.

## Updating

When there's a new version, repeat step 3.6 (replace `Code.gs`) and click **💾 Save**. Your
`Config.gs` and the 15-minute schedule stay as they are.

## Problems

| What you see | What to do |
|---|---|
| `Missing Config.gs` | Step 3.7: the file must be named **Config** and contain the settings from the app |
| `Firebase refused the write` | Step 1 wasn't done for this Google account, or the roles were misspelled |
| `Checked 0 emails` | Nothing gift-like in the inbox in the last year. New ones will show up when they arrive |
| A gift email didn't show up | It may be archived (not in the inbox) or already expired. Add it by pasting it in the app |
| A non-gift email became a card | Open the card and delete it. It won't come back |
| A card has no code | The link couldn't be read. Open the card → **Edit** → **Fill in from the link**, or type the code |
