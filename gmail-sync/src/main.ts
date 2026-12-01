/**
 * Gifty Gmail import, running as Google Apps Script in your own Gmail account.
 *
 * Every 15 minutes it searches the mail you RECEIVED for gift cards and adds what it finds to the
 * "From Gmail" inbox, which the app turns into cards. It only reads mail (gmail.readonly); it never sends,
 * changes, labels or deletes anything. Setup steps: docs/GMAIL_IMPORT.md.
 */
import type { InboxItem } from '@gifty/core';
import { createUrl, toFields } from './firestore';
import { buildQuery, toInboxItem, type GmailMessage } from './mail';

interface Config {
  projectId: string;
  householdId: string;
  /** Shown in the app as who received the email. */
  name?: string;
  lang?: 'he' | 'en';
}

// Set in Config.gs, which the app's Settings screen writes for you.
declare const GIFTY_CONFIG: Config | undefined;

// Apps Script's advanced Gmail service (read-only use).
declare const Gmail: {
  Users: {
    Messages: {
      list(user: string, opts: { q: string; maxResults?: number; pageToken?: string }): {
        messages?: { id: string }[];
        nextPageToken?: string;
      };
      get(user: string, id: string, opts: { format: 'full' }): GmailMessage;
    };
  };
};

/** First run looks back a year; later runs only at the last few days (it runs every 15 minutes). */
const BACKFILL_DAYS = 365;
const RECENT_DAYS = 3;
/** Apps Script stops a run after 6 minutes; leave room to finish cleanly. */
const TIME_BUDGET_MS = 4.5 * 60 * 1000;
const BACKFILLED = 'BACKFILLED';

function config(): Config {
  const c = typeof GIFTY_CONFIG === 'undefined' ? undefined : GIFTY_CONFIG;
  if (!c?.projectId || !c.householdId) {
    throw new Error('Missing Config.gs. In Gifty: Settings → Gmail import → Copy setup, then paste it into a file named Config.gs.');
  }
  return c;
}

/**
 * The advanced Gmail service hands a body's bytes over either as a byte array (it decodes the API's
 * base64 itself) or as base64 text. Accept both; for text, accept standard or web-safe base64 with
 * or without padding and line breaks.
 */
function decode(data: string | number[], charset: string): string {
  let bytes: number[];
  if (Array.isArray(data)) {
    bytes = data;
  } else {
    const clean = data.replace(/[\s=]/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    bytes = Utilities.base64DecodeWebSafe(clean + '='.repeat((4 - (clean.length % 4)) % 4));
  }
  const blob = Utilities.newBlob(bytes);
  try {
    return blob.getDataAsString(charset);
  } catch {
    return blob.getDataAsString('UTF-8');
  }
}

/** Adds the item unless that email is already in the list (also if it was added or dismissed). */
function createItem(cfg: Config, id: string, item: Omit<InboxItem, 'id'>): boolean {
  const res = UrlFetchApp.fetch(createUrl(cfg.projectId, `households/${cfg.householdId}/inbox`, id), {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
      // Count the call against the Gifty Firebase project, not the script's hidden Google Cloud
      // project (where Firestore isn't turned on).
      'X-Goog-User-Project': cfg.projectId,
    },
    payload: JSON.stringify({ fields: toFields(item as unknown as Record<string, unknown>) }),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  if (code === 200) return true;
  if (code === 409) return false;
  if (code === 403 || code === 401) {
    throw new Error(
      'Firebase refused the write. This Google account needs the "Cloud Datastore User" and "Service Usage Consumer" roles ' +
        `on the Gifty project (docs/GMAIL_IMPORT.md, step 1). Details: ${res.getContentText().slice(0, 300)}`,
    );
  }
  throw new Error(`Firebase error ${code}: ${res.getContentText().slice(0, 300)}`);
}

/** Looks for new gift card emails. Runs every 15 minutes once `setup` has been run. */
export function scan(): void {
  const cfg = config();
  const started = Date.now();
  const props = PropertiesService.getScriptProperties();
  const backfill = props.getProperty(BACKFILLED) !== '1';
  const q = buildQuery(backfill ? BACKFILL_DAYS : RECENT_DAYS);
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  let checked = 0;
  let added = 0;
  let skipped = 0;
  let pageToken: string | undefined;
  let finished = true;
  do {
    const page = Gmail.Users.Messages.list('me', { q, maxResults: 100, pageToken });
    for (const { id } of page.messages ?? []) {
      if (Date.now() - started > TIME_BUDGET_MS) {
        finished = false;
        break;
      }
      checked++;
      let item: ReturnType<typeof toInboxItem> = null;
      try {
        const msg = Gmail.Users.Messages.get('me', id, { format: 'full' });
        item = toInboxItem(msg, { decode, today, lang: cfg.lang ?? 'he', receivedBy: cfg.name });
      } catch (e) {
        // One unreadable email must not stop the whole search. Log no content, only the error.
        skipped++;
        console.warn(`Skipped an email that couldn't be read: ${String(e).slice(0, 200)}`);
      }
      if (item && createItem(cfg, id, item)) added++;
    }
    pageToken = finished ? page.nextPageToken : undefined;
  } while (pageToken);
  // A long first run continues next time (emails already added are skipped).
  if (finished) props.setProperty(BACKFILLED, '1');
  console.log(`Checked ${checked} emails, sent ${added} new gift emails to Gifty${skipped ? `, skipped ${skipped} unreadable` : ''}${finished ? '' : ' (more next run)'}.`);
}

/** Run this once: checks the setup, starts the 15-minute schedule and does a first search. */
export function setup(): void {
  config();
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'scan') ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('scan').timeBased().everyMinutes(15).create();
  console.log('Gifty will check your Gmail every 15 minutes. Running the first search now…');
  scan();
}

/** Stops the import (run this to turn it off). Nothing in your Gmail was ever changed. */
export function stop(): void {
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'scan') ScriptApp.deleteTrigger(t);
  }
  console.log('Gifty no longer checks your Gmail.');
}
