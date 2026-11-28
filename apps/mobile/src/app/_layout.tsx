import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CardsProvider } from '../state/CardsContext';
import { t } from '../lib/i18n';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  const c = useTheme();
  return (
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
        <Stack.Screen name="index" options={{ title: t('appName') }} />
        <Stack.Screen name="card/new" options={{ title: t('addCard'), presentation: 'modal' }} />
        <Stack.Screen name="card/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="card/[id]/edit" options={{ title: t('editCard'), presentation: 'modal' }} />
        <Stack.Screen name="card/[id]/show" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      </Stack>
    </CardsProvider>
  );
}
