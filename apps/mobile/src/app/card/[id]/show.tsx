import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Brightness from 'expo-brightness';
import { remainingAmount } from '@gifty/core';
import { Barcode } from '../../../components/Barcode';
import { formatMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { useCards } from '../../../state/CardsContext';

/** Full-screen, max-brightness view for the cashier. Always white so scanners can read it. */
export default function ShowAtRegisterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCard } = useCards();
  const card = getCard(id);
  const { width } = useWindowDimensions();

  useEffect(() => {
    // Brightness is a nice-to-have; ignore failures.
    void Brightness.setBrightnessAsync(1).catch(() => undefined);
    return () => {
      // Hand control back to the phone's own (possibly automatic) brightness.
      void Brightness.restoreSystemBrightnessAsync().catch(() => undefined);
    };
  }, []);

  if (!card) return null;
  const value = card.barcodeValue || card.code || '';
  const remaining = remainingAmount(card);

  return (
    <Pressable style={styles.screen} onPress={() => router.back()} accessibilityRole="button" accessibilityHint={t('tapToClose')}>
      <Text style={styles.brand}>{card.brand}</Text>
      {remaining !== undefined ? <Text style={styles.amount}>{formatMoney(remaining, card.currency)}</Text> : null}
      {card.barcodeFormat !== 'none' && value ? (
        <View style={{ marginVertical: 24 }}>
          <Barcode format={card.barcodeFormat} value={value} width={width - 48} />
        </View>
      ) : null}
      {card.code ? (
        <Text selectable style={styles.code}>
          {card.code}
        </Text>
      ) : null}
      {card.pin ? <Text style={styles.pin}>PIN {card.pin}</Text> : null}
      <Text style={styles.hint}>{t('tapToClose')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { fontSize: 26, fontWeight: '800', color: '#111' },
  amount: { fontSize: 20, fontWeight: '700', color: '#444', marginTop: 4 },
  code: { fontSize: 30, fontWeight: '800', letterSpacing: 2, color: '#111', fontFamily: 'monospace', textAlign: 'center', writingDirection: 'ltr' },
  pin: { fontSize: 22, fontWeight: '700', color: '#333', marginTop: 12, fontFamily: 'monospace' },
  hint: { position: 'absolute', bottom: 40, color: '#888' },
});
