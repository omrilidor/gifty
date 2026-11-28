import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardState, expiryState, remainingAmount, type GiftCard } from '@gifty/core';
import { expiryLabel, formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { radius, space, useTheme } from '../lib/theme';

export function CardRow({ card, today, onPress }: { card: GiftCard; today: Date; onPress: () => void }) {
  const c = useTheme();
  const state = cardState(card, today);
  const expiry = expiryState(card, today);
  const remaining = remainingAmount(card);
  const urgent = state === 'active' && expiry === 'soon';

  const badge =
    state === 'used' ? t('stateUsed') : state === 'expired' ? t('stateExpired') : state === 'archived' ? t('stateArchived') : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: c.surface,
          borderColor: urgent ? c.warn : c.border,
          opacity: pressed ? 0.85 : state === 'active' ? 1 : 0.65,
        },
      ]}
    >
      <View style={[styles.avatar, { backgroundColor: c.surfaceAlt }]}>
        <Text style={[styles.avatarText, { color: c.primary }]}>{initials(card.brand)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        {/* All the places it works at are equal, so they share the title line. */}
        <Text style={[styles.brand, { color: c.text }]} numberOfLines={1}>
          {[card.brand, ...(card.places ?? [])].join(', ')}
        </Text>
        {card.issuer ? (
          <Text style={{ color: c.textMuted, fontSize: 13 }} numberOfLines={1}>
            {card.issuer}
          </Text>
        ) : null}
        <View style={[styles.expiryPill, { backgroundColor: urgent ? c.warnBg : 'transparent' }]}>
          <Text style={{ color: urgent ? c.warn : state === 'expired' ? c.danger : c.textMuted, fontSize: 13, fontWeight: '600' }}>
            {badge ?? expiryLabel(card, today)}
          </Text>
        </View>
      </View>
      {remaining !== undefined ? (
        <Text style={[styles.amount, { color: c.text }]}>{formatMoney(remaining, card.currency)}</Text>
      ) : null}
    </Pressable>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: space.sm,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800', fontSize: 16 },
  brand: { fontSize: 17, fontWeight: '700' },
  expiryPill: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginTop: 4, marginStart: -6 },
  amount: { fontSize: 18, fontWeight: '800' },
});
