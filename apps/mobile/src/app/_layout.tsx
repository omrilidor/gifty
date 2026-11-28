import { Pressable, Text } from 'react-native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppLockProvider } from '../state/AppLock';
import { CardsProvider } from '../state/CardsContext';
import { t } from '../lib/i18n';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  const c = useTheme();
  return (
    <AppLockProvider>
      <CardsProvider>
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
      </CardsProvider>
    </AppLockProvider>
  );
}
