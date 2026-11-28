import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activeTotals, visibleCards, type CardFilter } from '@gifty/core';
import { CardRow } from '../components/CardRow';
import { Chip } from '../components/ui';
import { formatMoney } from '../lib/format';
import { t, type StringKey } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { useCards } from '../state/CardsContext';

const FILTERS: { key: CardFilter; label: StringKey }[] = [
  { key: 'active', label: 'filterActive' },
  { key: 'expired', label: 'filterExpired' },
  { key: 'used', label: 'filterUsed' },
  { key: 'all', label: 'filterAll' },
];

export default function WalletScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { cards, loaded } = useCards();
  const [filter, setFilter] = useState<CardFilter>('active');
  // "Today" is computed per render so the list stays right after midnight.
  const today = new Date();
  const list = useMemo(() => visibleCards(cards, filter, today), [cards, filter, today.toDateString()]);
  const totals = useMemo(() => activeTotals(cards, today), [cards, today.toDateString()]);
  const totalText = Object.entries(totals)
    .map(([cur, n]) => formatMoney(n, cur))
    .join(' · ');

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={list}
        keyExtractor={(card) => card.id}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 120 + insets.bottom }}
        ListHeaderComponent={
          <View>
            {totalText ? (
              <View style={{ marginBottom: space.lg }}>
                <Text style={{ color: c.textMuted, fontWeight: '600' }}>{t('totalAvailable')}</Text>
                <Text style={[styles.total, { color: c.text }]}>{totalText}</Text>
              </View>
            ) : null}
            <View style={styles.filters}>
              {FILTERS.map((f) => (
                <Chip key={f.key} label={t(f.label)} selected={filter === f.key} onPress={() => setFilter(f.key)} />
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <CardRow card={item} today={today} onPress={() => router.push({ pathname: '/card/[id]', params: { id: item.id } })} />
        )}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 48 }}>🎁</Text>
              <Text style={[styles.emptyTitle, { color: c.text }]}>{t('emptyTitle')}</Text>
              <Text style={{ color: c.textMuted, textAlign: 'center' }}>{t('emptyBody')}</Text>
            </View>
          ) : undefined
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('addCard')}
        onPress={() => router.push('/card/new')}
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: c.primary, bottom: 24 + insets.bottom, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text style={[styles.fabText, { color: c.onPrimary }]}>＋</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 30, fontWeight: '800' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg },
  empty: { alignItems: 'center', paddingTop: 64, gap: space.sm, paddingHorizontal: space.xl },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  fab: {
    position: 'absolute',
    end: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabText: { fontSize: 32, fontWeight: '600', marginTop: -2 },
});
