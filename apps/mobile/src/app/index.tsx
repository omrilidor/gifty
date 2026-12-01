import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { matchesSearch, visibleCards, type CardFilter } from '@gifty/core';
import { vendorAliases, vendorByName } from '@gifty/parser';
import { CardRow } from '../components/CardRow';
import { ApkBanner } from '../components/ApkUpdate';
import { UpdateBanner } from '../components/UpdateBanner';
import { Chip, Input } from '../components/ui';
import { t, type StringKey } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { useCards } from '../state/CardsContext';
import { useInbox } from '../state/Inbox';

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
  const inbox = useInbox();
  const [filter, setFilter] = useState<CardFilter>('active');
  const [query, setQuery] = useState('');
  // The day is read per render, so the list is recomputed (and stays right) after midnight.
  const today = new Date();
  const day = today.toDateString();
  const list = useMemo(() => {
    // "fox" also finds a card saved as "פוקס", and the other way round.
    const vendor = query.trim() ? vendorByName(query.trim()) : undefined;
    const terms = vendor ? [query, ...vendorAliases(vendor)] : [query];
    return visibleCards(cards, filter, new Date(day)).filter((card) => terms.some((q) => matchesSearch(card, q)));
  }, [cards, filter, query, day]);

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={list}
        keyExtractor={(card) => card.id}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 120 + insets.bottom }}
        ListHeaderComponent={
          <View>
            <ApkBanner />
            <UpdateBanner />
            {inbox.added ? (
              <Pressable
                accessibilityRole="button"
                onPress={inbox.clearAdded}
                style={[styles.inboxBanner, { backgroundColor: c.surfaceAlt, borderColor: c.primary }]}
              >
                <Text style={{ color: c.text, fontWeight: '700', flex: 1 }}>
                  📬 {inbox.added === 1 ? t('gmailAddedOne') : t('gmailAddedMany', { n: inbox.added })}
                </Text>
                <Text style={{ color: c.primary, fontWeight: '700' }}>✕</Text>
              </Pressable>
            ) : null}
            {cards.length ? (
              <Input
                value={query}
                onChangeText={setQuery}
                placeholder={t('searchPlaceholder')}
                accessibilityLabel={t('searchPlaceholder')}
                autoCorrect={false}
                returnKeyType="search"
                clearButtonMode="while-editing"
                style={{ marginBottom: space.md }}
              />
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
  inboxBanner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: 12, borderWidth: 1, marginBottom: space.md },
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
