import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { GmailSettings } from '../components/GmailSettings';
import { SharingSettings } from '../components/SharingSettings';
import { UpdateSettings } from '../components/UpdateSettings';
import { Card } from '../components/ui';
import { t } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { useAppLock } from '../state/AppLock';

export default function SettingsScreen() {
  const c = useTheme();
  const lock = useAppLock();
  const [busy, setBusy] = useState(false);

  const toggle = async (next: boolean) => {
    setBusy(true);
    try {
      await lock.setEnabled(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
      <SharingSettings />
      <GmailSettings />
      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.text }]}>{t('appLock')}</Text>
            <Text style={{ color: c.textMuted }}>
              {lock.available ? t('appLockHint') : t('appLockUnavailable')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('appLock')}
            value={lock.enabled && lock.available}
            disabled={!lock.available || busy}
            onValueChange={(v) => void toggle(v)}
            trackColor={{ true: c.primary, false: c.border }}
          />
        </View>
      </Card>
      <UpdateSettings />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontSize: 16, fontWeight: '700', marginBottom: space.xs },
});
