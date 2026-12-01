import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useUpdates } from 'expo-updates';
import { t } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { restartToUpdate, updatesEnabled, useCheckForUpdatesOnResume } from '../lib/updates';

/** "A new version is ready" on the wallet once an update has downloaded. */
export function UpdateBanner() {
  if (!updatesEnabled) return null;
  return <PendingUpdateBanner />;
}

function PendingUpdateBanner() {
  const c = useTheme();
  const { isUpdatePending } = useUpdates();
  const [restarting, setRestarting] = useState(false);
  useCheckForUpdatesOnResume();
  if (!isUpdatePending) return null;

  const restart = () => {
    setRestarting(true);
    restartToUpdate().catch(() => setRestarting(false));
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={restarting}
      onPress={restart}
      style={[styles.banner, { backgroundColor: c.surfaceAlt, borderColor: c.primary }]}
    >
      <Text style={{ color: c.text, fontWeight: '700', flex: 1 }}>✨ {t('updateReady')}</Text>
      <Text style={{ color: c.primary, fontWeight: '700' }}>{restarting ? '…' : t('updateRestart')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: 12, borderWidth: 1, marginBottom: space.md },
});
