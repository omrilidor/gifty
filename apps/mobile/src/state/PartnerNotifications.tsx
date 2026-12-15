import { useCallback, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { router, useRootNavigationState } from 'expo-router';
import type { GiftCard } from '@gifty/core';
import { lang } from '../lib/i18n';
import { cardIdOf, getPushToken, newCardMessage, sendPush } from '../lib/push';
import { useAccount } from './Account';

// Firestore is only loaded when sharing is set up (see Account.tsx).
const data = () => require('../data/devices') as typeof import('../data/devices');

/**
 * In a household: saves this phone's push address there, and returns what to do when a card is
 * added on this phone (notify the other member's phone). Outside a household: nothing.
 */
export function usePartnerNotifications(): ((card: GiftCard) => void) | undefined {
  const { householdId, user } = useAccount();
  const uid = user?.uid;
  const firstName = (user?.displayName ?? '').trim().split(/\s+/)[0] ?? '';

  useEffect(() => {
    if (!householdId || !uid) return;
    let cancelled = false;
    void getPushToken().then((token) => {
      if (token && !cancelled) data().saveDevice(householdId, uid, token, lang).catch((e) => console.warn('Saving the push address failed', e));
    });
    return () => {
      cancelled = true;
    };
  }, [householdId, uid]);

  const notify = useCallback(
    (card: GiftCard) => {
      if (!householdId || !uid) return;
      data()
        .otherDevices(householdId, uid)
        .then((to) => sendPush(to.map((r) => newCardMessage(card, r, firstName))))
        .catch((e) => console.warn('Telling the other phone about a new card failed', e));
    },
    [householdId, uid, firstName],
  );
  return householdId && uid ? notify : undefined;
}

/** Tapping a notification about a card (a new card or an expiry reminder) opens that card. */
export function OpenCardFromNotification() {
  const response = Notifications.useLastNotificationResponse();
  const navReady = !!useRootNavigationState()?.key;
  useEffect(() => {
    if (!navReady || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const cardId = cardIdOf(response);
    if (!cardId) return;
    // Handled once: without this, the same card would open again on the next start.
    Notifications.clearLastNotificationResponse();
    router.push({ pathname: '/card/[id]', params: { id: cardId } });
  }, [navReady, response]);
  return null;
}
