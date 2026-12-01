import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { cardState, expiryState, remainingAmount, type GiftCard } from '@gifty/core';
import { useBalanceCheck } from '../../../components/BalanceCheck';
import { Barcode } from '../../../components/Barcode';
import { Button, Card, Input } from '../../../components/ui';
import { expiryLabel, formatDate, formatMoney } from '../../../lib/format';
import { t, type StringKey } from '../../../lib/i18n';
import { radius, space, useTheme } from '../../../lib/theme';
import { useCards } from '../../../state/CardsContext';

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCard } = useCards();
  const card = getCard(id);
  if (!card) return <Text style={{ padding: 24 }}>{t('notFound')}</Text>;
  return <CardDetail card={card} />;
}

function CardDetail({ card }: { card: GiftCard }) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { setStatus, recordUsage, removeCard } = useCards();
  const [copied, setCopied] = useState<'code' | 'pin' | null>(null);
  const [usingOpen, setUsingOpen] = useState(false);
  const [useAmount, setUseAmount] = useState('');
  const [useNote, setUseNote] = useState('');
  const balance = useBalanceCheck(card);

  const today = new Date();
  const state = cardState(card, today);
  const remaining = remainingAmount(card);
  const urgent = state === 'active' && expiryState(card, today) === 'soon';
  const barcodeValue = card.barcodeValue || card.code || '';

  async function copy(what: 'code' | 'pin', value: string) {
    await Clipboard.setStringAsync(value);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  }

  async function saveUsage() {
    const amount = Number(useAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) return Alert.alert(t('invalidAmount'));
    await recordUsage(card.id, amount, useNote.trim() || undefined);
    setUseAmount('');
    setUseNote('');
    setUsingOpen(false);
    // The gift page may already show the new balance (or spending the app didn't hear about).
    balance.check(false);
  }

  function confirmDelete() {
    Alert.alert(t('deleteConfirmTitle'), t('deleteConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          await removeCard(card.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: card.brand }} />

      {/* Balance + expiry */}
      <Card style={{ marginBottom: space.lg }}>
        {card.issuer ? <Text style={{ color: c.textMuted, fontWeight: '600' }}>{card.issuer}</Text> : null}
        {remaining !== undefined ? (
          <>
            <Text style={[styles.balance, { color: c.text }]}>{formatMoney(remaining, card.currency)}</Text>
            {card.amountInitial !== undefined && remaining !== card.amountInitial ? (
              <Text style={{ color: c.textMuted }}>
                {t('remaining')} {t('of')} {formatMoney(card.amountInitial, card.currency)}
              </Text>
            ) : null}
          </>
        ) : null}
        <View
          style={[
            styles.pill,
            { backgroundColor: urgent ? c.warnBg : state === 'expired' ? c.dangerBg : c.surfaceAlt },
          ]}
        >
          <Text style={{ color: urgent ? c.warn : state === 'expired' ? c.danger : c.text, fontWeight: '700' }}>
            {state === 'used'
              ? t('stateUsed')
              : state === 'archived'
                ? t('stateArchived')
                : `${expiryLabel(card, today)}${card.expiresOn ? ` · ${formatDate(card.expiresOn)}` : ''}`}
          </Text>
        </View>
      </Card>

      {card.places?.length ? (
        <Card style={{ marginBottom: space.lg }}>
          <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600', marginBottom: space.sm }}>{t('places')}</Text>
          <View style={styles.places}>
            {card.places.map((p) => (
              <View key={p} style={[styles.place, { backgroundColor: c.surfaceAlt }]}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{p}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {/* Code, PIN, barcode */}
      {card.code || card.pin || barcodeValue ? (
        <Card style={{ marginBottom: space.lg }}>
          {card.code ? (
            <CopyRow label={t('code')} value={card.code} copied={copied === 'code'} onCopy={() => copy('code', card.code!)} />
          ) : null}
          {card.pin ? (
            <CopyRow label={t('pin')} value={card.pin} copied={copied === 'pin'} onCopy={() => copy('pin', card.pin!)} />
          ) : null}
          {card.barcodeFormat !== 'none' && barcodeValue ? (
            <View style={{ marginTop: space.md, alignItems: 'center' }}>
              <Barcode format={card.barcodeFormat} value={barcodeValue} width={Math.min(width - 96, 320)} />
            </View>
          ) : null}
          {card.code || barcodeValue ? (
            <Button
              title={t('showAtRegister')}
              onPress={() => router.push({ pathname: '/card/[id]/show', params: { id: card.id } })}
              style={{ marginTop: space.md }}
            />
          ) : null}
        </Card>
      ) : null}

      {card.redeemUrl ? (
        <Button kind="secondary" title={t('openLink')} onPress={() => Linking.openURL(card.redeemUrl!)} style={styles.gap} />
      ) : null}
      {card.redeemUrl && state === 'active' && !balance.checking ? (
        <Button kind="ghost" title={t('balanceCheck')} onPress={() => balance.check(true)} style={styles.gap} />
      ) : null}
      {balance.message ? (
        <Text
          style={[
            styles.balanceNote,
            { color: balance.message.tone === 'ok' ? c.ok : balance.message.tone === 'warn' ? c.warn : c.textMuted },
          ]}
        >
          {balance.message.text}
        </Text>
      ) : null}
      {balance.reader}

      {/* Use */}
      {state === 'active' && remaining !== undefined ? (
        usingOpen ? (
          <Card style={styles.gap}>
            <Text style={{ color: c.text, fontWeight: '700', marginBottom: space.sm }}>{t('usageAmountPrompt')}</Text>
            <Input value={useAmount} onChangeText={setUseAmount} keyboardType="decimal-pad" autoFocus placeholder={formatMoney(remaining, card.currency)} />
            <Input value={useNote} onChangeText={setUseNote} placeholder={t('usageNotePlaceholder')} style={{ marginTop: space.sm }} />
            <View style={styles.row}>
              <Button kind="ghost" title={t('cancel')} onPress={() => setUsingOpen(false)} style={{ flex: 1 }} />
              <Button title={t('record')} onPress={saveUsage} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : (
          <Button kind="secondary" title={t('useAmount')} onPress={() => setUsingOpen(true)} style={styles.gap} />
        )
      ) : null}

      {state === 'active' || state === 'expired' ? (
        <Button kind="secondary" title={t('markUsed')} onPress={() => setStatus(card.id, 'used')} style={styles.gap} />
      ) : null}
      {card.status === 'used' ? (
        <Button kind="secondary" title={t('markActive')} onPress={() => setStatus(card.id, 'active')} style={styles.gap} />
      ) : null}

      {/* History */}
      {card.usage.length ? (
        <Card style={[styles.gap, { marginTop: space.md }]}>
          <Text style={{ color: c.text, fontWeight: '700', marginBottom: space.sm }}>{t('usageHistory')}</Text>
          {[...card.usage].reverse().map((u) => (
            <View key={u.id} style={[styles.historyRow, { borderColor: c.border }]}>
              <Text style={{ color: c.textMuted }}>{formatDate(u.at.slice(0, 10))}</Text>
              <Text style={{ color: c.text, flex: 1, marginHorizontal: space.sm }} numberOfLines={1}>
                {u.note ?? ''}
              </Text>
              <Text style={{ color: c.text, fontWeight: '700' }}>−{formatMoney(u.amount, card.currency)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Meta */}
      <Text style={{ color: c.textMuted, marginTop: space.lg, marginBottom: space.sm }}>
        {t(`source_${card.source}` as StringKey)}
        {card.receivedOn ? ` · ${formatDate(card.receivedOn)}` : ''}
        {card.receivedBy ? ` · ${card.receivedBy}` : ''}
      </Text>
      {card.notes ? <Text style={{ color: c.text, marginBottom: space.lg }}>{card.notes}</Text> : null}

      <View style={styles.row}>
        <Button
          kind="secondary"
          title={t('editCard')}
          onPress={() => router.push({ pathname: '/card/[id]/edit', params: { id: card.id } })}
          style={{ flex: 1 }}
        />
        <Button
          kind="secondary"
          title={card.status === 'archived' ? t('unarchive') : t('archive')}
          onPress={() => setStatus(card.id, card.status === 'archived' ? 'active' : 'archived')}
          style={{ flex: 1 }}
        />
      </View>
      <Button kind="danger" title={t('delete')} onPress={confirmDelete} style={{ marginTop: space.sm }} />
    </ScrollView>
  );
}

function CopyRow({ label, value, copied, onCopy }: { label: string; value: string; copied: boolean; onCopy: () => void }) {
  const c = useTheme();
  return (
    <View style={styles.copyRow}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
        <Text selectable style={[styles.code, { color: c.text }]}>
          {value}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onCopy}
        style={[styles.copyBtn, { backgroundColor: copied ? c.ok : c.surfaceAlt }]}
      >
        <Text style={{ color: copied ? '#fff' : c.text, fontWeight: '700' }}>{copied ? t('copied') : t('copy')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 48 },
  balance: { fontSize: 40, fontWeight: '800' },
  pill: { alignSelf: 'flex-start', borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: space.xs, marginTop: space.md },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  code: { fontSize: 22, fontWeight: '700', letterSpacing: 1, fontFamily: 'monospace', writingDirection: 'ltr' },
  copyBtn: { borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  gap: { marginBottom: space.sm },
  balanceNote: { textAlign: 'center', fontWeight: '600', marginBottom: space.sm },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  place: { borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.xs },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
