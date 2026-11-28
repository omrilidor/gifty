# Gifty

A shared gift card wallet for two Android phones.

## What it does

- Collects the gift cards you receive by **Gmail** and **SMS**
- Keeps one shared list on both phones
- Sorts cards by **expiry date** and reminds you before they expire
- Shows the code, barcode or QR code full-screen, opens the redemption link, and tracks the remaining balance

## Status

Phase 1 (wallet on one phone) in progress. See the [development plan](docs/DEV_PLAN.md).

## Project layout

| Folder | What's in it |
|---|---|
| `apps/mobile` | The Expo / React Native app |
| `packages/core` | Card model, expiry, balance and reminder logic |
| `packages/parser` | Pulls gift card details out of SMS / email text |
| `firebase` | Firestore security rules |

## Run it

Requires Node.js LTS.

```sh
npm install        # once, from the repo root
npm test           # core + parser tests
npm run mobile     # start the dev server, then scan the QR with Expo Go on your phone
```

For now cards are stored on the phone only. Syncing between the two phones arrives with Firebase.
