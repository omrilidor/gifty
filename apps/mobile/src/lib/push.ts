import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { GiftCard } from '@gifty/core';
import { formatMoney } from './format';
import { t, tIn, type Lang } from './i18n';
import { ensureNotifications } from './notifications';

/**
 * "A card was added on the other phone" notifications, sent from phone to phone through Expo's
 * push service (free, no server of ours: Firebase Spark has no Cloud Functions). Expo hands them
 * to Firebase Cloud Messaging, which needs the project's FCM key uploaded to EAS once
 * (docs/PUSH_NOTIFICATIONS.md). The message carries the store and amount, never the code or PIN.
 */

/** Android channel for these notifications; users can silence it in the system settings. */
export const NEW_CARD_CHANNEL = 'new-cards';
const PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;

/** This phone's push address, or null (no permission, a build without an EAS project, offline…). */
export async function getPushToken(): Promise<string | null> {
  if (!projectId) return null;
  try {
    if (!(await ensureNotifications())) return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(NEW_CARD_CHANNEL, {
        name: t('newCardChannel'),
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (e) {
    console.warn('No push token', e);
    return null;
  }
}

/** Where to reach the other phone, as it saved itself in the household. */
export interface Recipient {
  token: string;
  lang: Lang;
}

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { cardId: string };
}

/** The notification for a new card, in the recipient's language. */
export function newCardMessage(card: GiftCard, to: Recipient, senderName: string): PushMessage {
  const amount = card.amountInitial !== undefined ? ` (${formatMoney(card.amountInitial, card.currency)})` : '';
  const body =
    card.source === 'gmail'
      ? tIn(to.lang, 'newCardGmail')
      : senderName
        ? tIn(to.lang, 'newCardBy', { name: senderName })
        : tIn(to.lang, 'newCardOtherPhone');
  return { to: to.token, title: tIn(to.lang, 'newCardTitle', { brand: card.brand, amount }), body, data: { cardId: card.id } };
}

export async function sendPush(messages: PushMessage[]): Promise<void> {
  if (!messages.length) return;
  const res = await fetch(PUSH_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(messages.map((m) => ({ ...m, channelId: NEW_CARD_CHANNEL, priority: 'high', sound: 'default' }))),
  });
  if (!res.ok) throw new Error(`Push service answered HTTP ${res.status}`);
  // Each message gets a ticket; a missing FCM key shows up here as an error ticket.
  const json = (await res.json()) as { data?: { status: string; message?: string }[] };
  const errors = (json.data ?? []).filter((d) => d.status === 'error');
  if (errors.length) throw new Error(`Push not sent: ${errors.map((e) => e.message).join('; ')}`);
}

/** The card a tapped notification is about (a reminder or a new card), if any. */
export function cardIdOf(response: Notifications.NotificationResponse): string | undefined {
  const data = response.notification.request.content.data as Record<string, unknown> | null;
  if (typeof data?.cardId === 'string') return data.cardId;
  // Pushes opened from the system tray may carry their data as a JSON string instead.
  const trigger = response.notification.request.trigger as { remoteMessage?: { data?: Record<string, string> } } | null;
  for (const raw of [data?.dataString, trigger?.remoteMessage?.data?.body]) {
    if (typeof raw !== 'string') continue;
    try {
      const parsed = JSON.parse(raw) as { cardId?: unknown };
      if (typeof parsed.cardId === 'string') return parsed.cardId;
    } catch {
      // Not JSON: no card.
    }
  }
  return undefined;
}
