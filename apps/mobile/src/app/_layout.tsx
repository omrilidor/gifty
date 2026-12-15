import { Pressable, Text } from 'react-native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, type ReactNode } from 'react';
import { AppLockProvider } from '../state/AppLock';
import { AccountProvider, useAccount } from '../state/Account';
import { BalanceWatchProvider } from '../components/BalanceCheck';
import { InboxProvider } from '../state/Inbox';
import type { CardRepository } from '../data/repository';
import { CardsProvider } from '../state/CardsContext';
import { OpenCardFromNotification, usePartnerNotifications } from '../state/PartnerNotifications';
import { t } from '../lib/i18n';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  const c = useTheme();
  return (
    <AppLockProvider>
      <AccountProvider>
      <SharedCards>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: c.bg },
            headerTintColor: c.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          <Stack.Screen
            name="index"
            options={{
              title: t('appName'),
              headerRight: () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('settings')}
                  hitSlop={12}
                  onPress={() => router.push('/settings')}
                >
                  <Text style={{ fontSize: 22, color: c.text }}>⚙️</Text>
                </Pressable>
              ),
            }}
          />
          <Stack.Screen name="settings" options={{ title: t('settings') }} />
          <Stack.Screen name="card/new" options={{ title: t('addCard'), presentation: 'modal' }} />
          <Stack.Screen name="card/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="card/[id]/edit" options={{ title: t('editCard'), presentation: 'modal' }} />
          <Stack.Screen name="card/[id]/show" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        </Stack>
      </SharedCards>
      </AccountProvider>
    </AppLockProvider>
  );
}

/** The household's shared cards when signed in and paired; otherwise the cards on this phone. */
function SharedCards({ children }: { children: ReactNode }) {
  const { householdId } = useAccount();
  const repository = useMemo<CardRepository | undefined>(() => {
    if (!householdId) return undefined;
    const { FirestoreCardRepository } = require('../data/firestoreRepository') as typeof import('../data/firestoreRepository');
    return new FirestoreCardRepository(householdId, (e) => console.warn('Sync error', e));
  }, [householdId]);
  const onCardAdded = usePartnerNotifications();
  return (
    <CardsProvider repository={repository} onCardAdded={onCardAdded}>
      <InboxProvider>
        <BalanceWatchProvider>{children}</BalanceWatchProvider>
      </InboxProvider>
      <OpenCardFromNotification />
    </CardsProvider>
  );
}
