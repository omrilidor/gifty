import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { cardState, reminderTimes, remainingAmount, type GiftCard } from '@gifty/core';
import { formatMoney } from './format';
import { t } from './i18n';

const CHANNEL_ID = 'expiry';
let ready: Promise<boolean> | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Creates the Android channel (required before the permission prompt) and asks once. */
export function ensureNotifications(): Promise<boolean> {
  ready ??= (async () => {
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: t('reminderChannel'),
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      const current = await Notifications.getPermissionsAsync();
      if (current.granted) return true;
      if (!current.canAskAgain) return false;
      const asked = await Notifications.requestPermissionsAsync();
      return asked.granted;
    } catch {
      return false;
    }
  })();
  return ready;
}

let running: Promise<void> | null = null;
let pending: GiftCard[] | null = null;

/**
 * Makes the scheduled reminders match the current cards: cancels all Gifty reminders and
 * schedules the future ones again. Cheap enough for a household's worth of cards.
 * Calls are serialised; if several arrive while one runs, only the latest list is applied.
 */
export function syncReminders(cards: GiftCard[]): Promise<void> {
  pending = cards;
  running ??= (async () => {
    try {
      while (pending) {
        const next = pending;
        pending = null;
        await applyReminders(next);
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

async function applyReminders(cards: GiftCard[]): Promise<void> {
  if (!(await ensureNotifications())) return;
  const now = new Date();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => typeof n.content.data?.cardId === 'string')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  for (const card of cards) {
    if (cardState(card, now) !== 'active') continue;
    const remaining = remainingAmount(card);
    const amount = remaining !== undefined ? ` (${formatMoney(remaining, card.currency)})` : '';
    for (const r of reminderTimes(card, now)) {
      const when =
        r.daysBefore === 0
          ? t('reminderWhenToday')
          : r.daysBefore === 1
            ? t('reminderWhenTomorrow')
            : t('reminderWhenDays', { n: r.daysBefore });
      await Notifications.scheduleNotificationAsync({
        identifier: `card-${card.id}-${r.daysBefore}`,
        content: {
          title: t('reminderTitle', { brand: card.brand, when }),
          body: t('reminderBody', { amount }),
          data: { cardId: card.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL_ID },
      });
    }
  }
}
