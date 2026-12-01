import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Constants from 'expo-constants';
import { useUpdates } from 'expo-updates';
import { t } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { checkForUpdate, restartToUpdate, updatesEnabled } from '../lib/updates';
import { ApkSettings } from './ApkUpdate';
import { Button, Card } from './ui';

/** dd/mm/yyyy hh:mm, the same day order as card dates. */
function formatStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Settings → App updates: which version is running and a manual "Check for updates". */
export function UpdateSettings() {
  const c = useTheme();
  const version = Constants.expoConfig?.version ?? '';
  return (
    <Card>
      <Text style={[styles.title, { color: c.text }]}>{t('updatesTitle')}</Text>
      {updatesEnabled ? (
        <UpdateControls version={version} />
      ) : (
        <>
          <Text style={{ color: c.textMuted }}>{t('updatesVersion', { version })}</Text>
          <Text style={{ color: c.textMuted }}>{t('updatesOff')}</Text>
        </>
      )}
      <ApkSettings />
    </Card>
  );
}

type CheckState = 'idle' | 'checking' | 'latest' | 'error';

function UpdateControls({ version }: { version: string }) {
  const c = useTheme();
  const { currentlyRunning, isUpdatePending, isDownloading } = useUpdates();
  const [state, setState] = useState<CheckState>('idle');
  const [restarting, setRestarting] = useState(false);

  const check = async () => {
    setState('checking');
    try {
      setState((await checkForUpdate()) === 'latest' ? 'latest' : 'idle');
    } catch {
      setState('error');
    }
  };

  const restart = () => {
    setRestarting(true);
    restartToUpdate().catch(() => setRestarting(false));
  };

  const running = currentlyRunning.isEmbeddedLaunch || !currentlyRunning.createdAt
    ? t('updatesBuiltIn')
    : t('updatesFrom', { date: formatStamp(currentlyRunning.createdAt) });

  const status = isUpdatePending
    ? t('updateReady')
    : state === 'checking' || isDownloading
      ? t('updatesChecking')
      : state === 'latest'
        ? t('updatesLatest')
        : state === 'error'
          ? t('updatesError')
          : null;

  return (
    <>
      <Text style={{ color: c.textMuted }}>{t('updatesVersion', { version })} · {running}</Text>
      {status ? <Text style={{ color: c.text, marginTop: space.sm }}>{status}</Text> : null}
      {isUpdatePending ? (
        <Button title={t('updateRestart')} busy={restarting} onPress={restart} style={{ marginTop: space.md }} />
      ) : (
        <Button
          kind="ghost"
          title={t('updatesCheck')}
          busy={state === 'checking' || isDownloading}
          onPress={() => void check()}
          style={{ marginTop: space.md }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', marginBottom: space.xs },
});
