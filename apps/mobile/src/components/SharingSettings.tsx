import { useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { formatInviteCode } from '@gifty/core';
import { t, type StringKey } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { useAccount } from '../state/Account';
import { Button, Card, Input } from './ui';

const SIGN_IN_ERROR: Record<string, StringKey> = {
  setup: 'signInSetup',
  noPlayServices: 'signInNoPlay',
  error: 'signInFailed',
};

const JOIN_ERROR: Record<string, StringKey> = {
  invalid: 'joinInvalid',
  expired: 'joinExpired',
  full: 'joinFull',
};

/** Settings card: Google sign-in and pairing the two phones into one household. */
export function SharingSettings() {
  const c = useTheme();
  const account = useAccount();
  const [busy, setBusy] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState<{ code: string; expiresAt: Date } | null>(null);

  const run = async (name: string, action: () => Promise<void>) => {
    setBusy(name);
    try {
      await action();
    } catch {
      Alert.alert(t('householdError'));
    } finally {
      setBusy(null);
    }
  };

  const title = <Text style={[styles.title, { color: c.text }]}>{t('sharing')}</Text>;
  const muted = (s: string) => <Text style={{ color: c.textMuted, marginBottom: space.md }}>{s}</Text>;

  if (!account.available) {
    return (
      <Card>
        {title}
        {muted(t('sharingUnavailable'))}
      </Card>
    );
  }

  if (!account.user) {
    return (
      <Card>
        {title}
        {muted(t('sharingHint'))}
        <Button
          title={t('signIn')}
          busy={busy === 'signIn' || !account.ready}
          onPress={() =>
            void run('signIn', async () => {
              const result = await account.signIn();
              const error = SIGN_IN_ERROR[result];
              if (error) Alert.alert(t(error));
            })
          }
        />
      </Card>
    );
  }

  const name = account.user.displayName || account.user.email || '';
  const signOut = () =>
    Alert.alert(t('signOut'), t('signOutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('signOut'), style: 'destructive', onPress: () => void run('signOut', account.signOut) },
    ]);

  return (
    <Card>
      {title}
      {muted(t('signedInAs', { name }))}

      {!account.householdId ? (
        <>
          {muted(t('householdNone'))}
          <Button title={t('householdCreate')} busy={busy === 'create'} onPress={() => void run('create', account.createHousehold)} />
          <View style={styles.join}>
            <Input value={code} onChangeText={setCode} placeholder={t('householdJoinPlaceholder')} autoCapitalize="characters" autoCorrect={false} />
            <Button
              kind="secondary"
              title={t('householdJoin')}
              disabled={!code.trim()}
              busy={busy === 'join'}
              style={{ marginTop: space.sm }}
              onPress={() =>
                void run('join', async () => {
                  const result = await account.join(code);
                  const error = JOIN_ERROR[result];
                  if (error) Alert.alert(t(error));
                  else setCode('');
                })
              }
            />
          </View>
        </>
      ) : account.members >= 2 ? (
        muted(t('householdShared'))
      ) : (
        <>
          {muted(t('householdWaiting'))}
          {invite ? (
            <View style={[styles.codeBox, { borderColor: c.border }]}>
              <Text selectable style={[styles.code, { color: c.text }]}>{formatInviteCode(invite.code)}</Text>
              <Text style={{ color: c.textMuted, textAlign: 'center' }}>{t('householdCodeHint')}</Text>
              <Button kind="secondary" title="📤" style={{ marginTop: space.sm }} onPress={() => void Share.share({ message: formatInviteCode(invite.code) })} />
            </View>
          ) : (
            <Button
              title={t('householdInvite')}
              busy={busy === 'invite'}
              onPress={() => void run('invite', async () => setInvite(await account.createInvite()))}
            />
          )}
        </>
      )}

      <Button kind="ghost" title={t('signOut')} busy={busy === 'signOut'} style={{ marginTop: space.md }} onPress={signOut} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', marginBottom: space.xs },
  join: { marginTop: space.lg },
  codeBox: { borderWidth: 1, borderRadius: 12, padding: space.lg, alignItems: 'center', gap: space.xs },
  code: { fontSize: 30, fontWeight: '800', letterSpacing: 3, fontVariant: ['tabular-nums'] },
});
