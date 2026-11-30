import { FlatList, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { toISODate, type InboxItem } from '@gifty/core';
import { Button, Card } from '../components/ui';
import { formatDate, formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { useInbox } from '../state/Inbox';

/** "From Gmail": gift card emails the Gmail script found, waiting to be added or dismissed. */
export default function InboxScreen() {
  const c = useTheme();
  const { items, dismiss } = useInbox();

  const summary = (i: InboxItem) =>
    [
      i.fields.brand ?? i.fields.issuer,
      i.fields.amount !== undefined ? formatMoney(i.fields.amount, 'ILS') : undefined,
      i.fields.expiresOn ? t('expiresDate', { date: formatDate(i.fields.expiresOn) }) : undefined,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ padding: space.lg, gap: space.md }}
      ListHeaderComponent={<Text style={{ color: c.textMuted }}>{t('inboxHint')}</Text>}
      ListEmptyComponent={<Text style={[styles.empty, { color: c.textMuted }]}>{t('inboxEmpty')}</Text>}
      renderItem={({ item }) => (
        <Card>
          <Text style={[styles.subject, { color: c.text }]} numberOfLines={2}>
            {item.subject || summary(item)}
          </Text>
          <Text style={{ color: c.textMuted }} numberOfLines={1}>
            {[item.from, formatDate(toISODate(new Date(item.receivedAt))), item.receivedBy].filter(Boolean).join(' · ')}
          </Text>
          {summary(item) ? <Text style={{ color: c.text, marginTop: space.xs }}>{summary(item)}</Text> : null}
          <View style={styles.row}>
            <Button
              title={t('inboxAdd')}
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/card/new', params: { inboxId: item.id } })}
            />
            <Button kind="ghost" title={t('inboxDismiss')} onPress={() => dismiss(item.id)} />
          </View>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  subject: { fontSize: 16, fontWeight: '700', marginBottom: space.xs },
  empty: { textAlign: 'center', marginTop: space.xl },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.md, alignItems: 'center' },
});
