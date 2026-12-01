import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { checkForApk, installApk, useApkUpdate, useCheckForApkOnResume, type ApkUpdateState } from '../lib/apkUpdate';
import { Button } from './ui';

function statusText(s: ApkUpdateState): string | null {
  switch (s.phase) {
    case 'checking':
      return t('apkChecking');
    case 'latest':
      return t('apkLatest');
    case 'checkError':
      return t('updatesError');
    case 'permission':
      return t('apkPermission');
    case 'downloading':
      return s.progress === undefined ? t('apkDownloading') : `${t('apkDownloading')} ${Math.round(s.progress * 100)}%`;
    case 'installer':
      return t('apkInstaller');
    case 'installError':
      return t('apkInstallError');
    default:
      return null;
  }
}

/** Wallet banner: "New app version 1.2.0 · Install". */
export function ApkBanner() {
  const s = useApkUpdate();
  if (!s.available) return null;
  return <ApkBannerInner s={s} />;
}

function ApkBannerInner({ s }: { s: ApkUpdateState }) {
  const c = useTheme();
  useCheckForApkOnResume();
  if (!s.release) return null;
  const status = statusText(s);
  const busy = s.phase === 'downloading';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={() => void installApk()}
      style={[styles.banner, { backgroundColor: c.surfaceAlt, borderColor: c.primary }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '700' }}>📦 {t('apkAvailable', { version: s.release.version })}</Text>
        {status ? <Text style={{ color: c.textMuted, marginTop: 2 }}>{status}</Text> : null}
      </View>
      <Text style={{ color: c.primary, fontWeight: '700' }}>{busy ? '…' : t('apkInstall')}</Text>
    </Pressable>
  );
}

/** Settings → App updates: installed build, "Check for a new app version", Install. */
export function ApkSettings() {
  const c = useTheme();
  const s = useApkUpdate();
  if (!s.available) return null;
  const status = statusText(s);
  return (
    <View style={{ marginTop: space.md }}>
      <Text style={{ color: c.textMuted }}>{t('apkBuild', { n: s.installed })}</Text>
      {s.release ? (
        <Text style={{ color: c.text, marginTop: space.sm, fontWeight: '700' }}>
          {t('apkAvailable', { version: s.release.version })}
        </Text>
      ) : null}
      {s.release?.notes ? <Text style={{ color: c.textMuted }}>{s.release.notes}</Text> : null}
      {status ? <Text style={{ color: c.text, marginTop: space.sm }}>{status}</Text> : null}
      {s.release ? (
        <Button title={t('apkInstall')} busy={s.phase === 'downloading'} onPress={() => void installApk()} style={{ marginTop: space.md }} />
      ) : (
        <Button
          kind="ghost"
          title={t('apkCheck')}
          busy={s.phase === 'checking'}
          onPress={() => void checkForApk(true)}
          style={{ marginTop: space.md }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: 12, borderWidth: 1, marginBottom: space.md },
});
