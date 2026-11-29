import { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { t } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { useAccount } from '../state/Account';
import { Button, Card } from './ui';

export const GMAIL_GUIDE_URL = 'https://github.com/omrilidor/gifty/blob/main/docs/GMAIL_IMPORT.md';

/**
 * Settings card for the Gmail import. The script needs this household's IDs; "Copy setup" puts
 * the whole Config.gs on the clipboard so nobody has to type them.
 */
export function GmailSettings() {
  const c = useTheme();
  const account = useAccount();
  const [copied, setCopied] = useState(false);
  if (!account.householdId || !account.user) return null;

  const copySetup = async () => {
    const { getApp } = require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    const name = (account.user?.displayName ?? '').split(' ')[0].replace(/['\\]/g, '');
    const config =
      `// Gifty Gmail import settings for ${name || 'this account'}. Not secret, but only useful to your household.\n` +
      `const GIFTY_CONFIG = {\n` +
      `  projectId: '${getApp().options.projectId}',\n` +
      `  householdId: '${account.householdId}',\n` +
      `  name: '${name}',\n` +
      `  lang: 'he',\n` +
      `};\n`;
    await Clipboard.setStringAsync(config);
    setCopied(true);
  };

  return (
    <Card>
      <Text style={[styles.title, { color: c.text }]}>{t('gmailTitle')}</Text>
      <Text style={{ color: c.textMuted, marginBottom: space.md }}>{t('gmailHint')}</Text>
      <Button title={copied ? t('gmailCopied') : t('gmailCopySetup')} onPress={() => void copySetup()} />
      <Button kind="ghost" title={t('gmailGuide')} style={{ marginTop: space.sm }} onPress={() => void Linking.openURL(GMAIL_GUIDE_URL)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', marginBottom: space.xs },
});
