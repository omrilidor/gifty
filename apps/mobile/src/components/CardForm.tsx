import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Clipboard from 'expo-clipboard';
import {
  BARCODE_FORMATS,
  DEFAULT_CURRENCY,
  parseISODate,
  splitPlaces,
  toISODate,
  type BarcodeFormat,
  type CardSource,
  type GiftCard,
  type GiftCardInput,
} from '@gifty/core';
import { extractUrls, parseGiftMessage, parseGiftPage, type PageSnapshot, type ParsedFields } from '@gifty/parser';
import { formatDate } from '../lib/format';
import { lang, t, type StringKey } from '../lib/i18n';
import { space, useTheme } from '../lib/theme';
import { LinkReader } from './LinkReader';
import { Button, Card, Chip, Field, Input } from './ui';


const BARCODE_LABEL: Record<BarcodeFormat, StringKey> = {
  none: 'barcodeNone',
  qrcode: 'barcodeQr',
  code128: 'barcodeCode128',
  ean13: 'barcodeEan13',
};

interface FormState {
  brand: string;
  issuer: string;
  places: string;
  code: string;
  pin: string;
  amount: string;
  currency: string;
  expiresOn: string;
  redeemUrl: string;
  barcodeFormat: BarcodeFormat;
  barcodeValue: string;
  receivedBy: string;
  notes: string;
}

/** Fills empty spots in the form from parsed fields (a message, a gift page or a Gmail item). */
function mergeFields(prev: FormState, f: ParsedFields): FormState {
  const places = splitPlaces([prev.places, ...(f.places ?? [])].join(','));
  // A store card names the brand; a multi-store voucher may only name the issuer or a list of places.
  const brand = f.brand ?? (prev.brand || places.shift() || f.issuer || '');
  return {
    ...prev,
    brand,
    issuer: f.issuer ?? prev.issuer,
    places: places.filter((p) => p !== brand).join(', '),
    code: f.code ?? prev.code,
    pin: f.pin ?? prev.pin,
    amount: f.amount !== undefined ? String(f.amount) : prev.amount,
    // All cards are in shekels; a "$" in a message is ignored.
    currency: prev.currency,
    expiresOn: f.expiresOn ?? prev.expiresOn,
    redeemUrl: f.redeemUrl ?? prev.redeemUrl,
    barcodeFormat: prev.barcodeFormat === 'none' && f.code ? 'code128' : prev.barcodeFormat,
    // A discount coupon has no amount; the note says what it gives.
    notes: prev.notes || (f.discount ? t('discountNote', { pct: f.discount }) : ''),
  };
}

/** A card to start from, e.g. a gift email from the "From Gmail" list. */
export interface CardPrefill {
  fields: ParsedFields;
  source: CardSource;
  sourceHash: string;
  /** Opened in the background to fill in what the email didn't say (usually the code). */
  readUrl?: string;
  receivedBy?: string;
}

function toForm(card?: GiftCard): FormState {
  return {
    brand: card?.brand ?? '',
    issuer: card?.issuer ?? '',
    places: card?.places?.join(', ') ?? '',
    code: card?.code ?? '',
    pin: card?.pin ?? '',
    amount: card?.amountInitial !== undefined ? String(card.amountInitial) : '',
    currency: card?.currency ?? DEFAULT_CURRENCY,
    expiresOn: card?.expiresOn ?? '',
    redeemUrl: card?.redeemUrl ?? '',
    barcodeFormat: card?.barcodeFormat ?? 'none',
    barcodeValue: card?.barcodeValue ?? '',
    receivedBy: card?.receivedBy ?? '',
    notes: card?.notes ?? '',
  };
}

const opt = (s: string) => (s.trim() ? s.trim() : undefined);

export function CardForm({
  initial,
  prefill,
  onSubmit,
}: {
  initial?: GiftCard;
  prefill?: CardPrefill;
  onSubmit: (input: GiftCardInput) => Promise<void>;
}) {
  const c = useTheme();
  const [form, setForm] = useState<FormState>(() => {
    const base = toForm(initial);
    if (!prefill) return base;
    return { ...mergeFields(base, prefill.fields), receivedBy: prefill.receivedBy ?? base.receivedBy };
  });
  const [message, setMessage] = useState('');
  const [parsed, setParsed] = useState<{ source: CardSource; hash: string } | null>(() =>
    prefill ? { source: prefill.source, hash: prefill.sourceHash } : null,
  );
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const [readingUrl, setReadingUrl] = useState<string | null>(() => prefill?.readUrl ?? null);

  function fillFrom(f: ParsedFields) {
    setForm((prev) => mergeFields(prev, f));
  }

  function applyMessage(text: string) {
    const result = parseGiftMessage(text, { source: 'share', lang });
    const f = result.fields;
    const url = f.redeemUrl ?? extractUrls(text)[0];
    if (Object.keys(f).length) {
      fillFrom(f);
      setParsed({ source: 'share', hash: result.sourceHash });
      setPasteNote(t('pasteFound'));
    } else if (!url) {
      setPasteNote(t('pasteNothing'));
    }
    // The message's link usually has the full details; read it too, unless the text already gave
    // the code (then the link is more likely a branch list or the terms).
    if (url && !f.code) readLink(url);
  }

  function readLink(url: string) {
    setPasteNote(null);
    setReadingUrl(url.trim());
  }

  function onPageRead(page: PageSnapshot | null) {
    setReadingUrl(null);
    const result = page ? parseGiftPage(page, { lang }) : null;
    if (!result?.isGiftCard) {
      setPasteNote(t('linkFailed'));
      return;
    }
    fillFrom(result.fields);
    setParsed((prev) => prev ?? { source: 'share', hash: result.sourceHash });
    setPasteNote(t('linkFound'));
  }

  async function pasteFromClipboard() {
    const text = await Clipboard.getStringAsync();
    if (text) {
      setMessage(text);
      applyMessage(text);
    }
  }

  function pickDate() {
    DateTimePickerAndroid.open({
      value: parseISODate(form.expiresOn) ?? new Date(),
      mode: 'date',
      onChange: (event, date) => {
        if (event.type === 'set' && date) set('expiresOn', toISODate(date));
      },
    });
  }

  async function submit() {
    if (!form.brand.trim()) return Alert.alert(t('brandRequired'));
    let amount: number | undefined;
    if (form.amount.trim()) {
      amount = Number(form.amount.replace(',', '.'));
      if (!Number.isFinite(amount) || amount <= 0) return Alert.alert(t('invalidAmount'));
    }
    const input: GiftCardInput = {
      brand: form.brand.trim(),
      issuer: opt(form.issuer),
      places: splitPlaces(form.places).length ? splitPlaces(form.places) : undefined,
      code: opt(form.code),
      pin: opt(form.pin),
      amountInitial: amount,
      currency: form.currency,
      expiresOn: opt(form.expiresOn),
      redeemUrl: opt(form.redeemUrl),
      barcodeFormat: form.barcodeFormat,
      barcodeValue: opt(form.barcodeValue),
      receivedBy: opt(form.receivedBy),
      notes: opt(form.notes),
      receivedOn: initial?.receivedOn ?? toISODate(new Date()),
      source: initial?.source ?? parsed?.source ?? 'manual',
      sourceHash: initial?.sourceHash ?? parsed?.hash,
    };
    setBusy(true);
    try {
      await onSubmit(input);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!initial && !prefill ? (
          <Card style={{ marginBottom: space.xl }}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>{t('pasteTitle')}</Text>
            <Text style={{ color: c.textMuted, marginBottom: space.md }}>{t('pasteHint')}</Text>
            <Input value={message} onChangeText={setMessage} placeholder={t('pastePlaceholder')} multiline />
            <View style={styles.row}>
              <Button kind="secondary" title={t('pasteFromClipboard')} onPress={pasteFromClipboard} style={{ flex: 1 }} />
              <Button
                kind="secondary"
                title={t('pasteApply')}
                onPress={() => applyMessage(message)}
                disabled={!message.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : null}

        {readingUrl ? (
          <View style={[styles.row, { marginBottom: space.lg }]}>
            <ActivityIndicator color={c.primary} />
            <Text style={{ color: c.textMuted, flex: 1 }}>{t('linkReading')}</Text>
            <LinkReader url={readingUrl} onDone={onPageRead} />
          </View>
        ) : pasteNote ? (
          <Text style={{ color: c.textMuted, marginBottom: space.lg }}>{pasteNote}</Text>
        ) : null}

        <Field label={t('brand')}>
          <Input value={form.brand} onChangeText={(v) => set('brand', v)} placeholder={t('brandPlaceholder')} />
        </Field>
        <Field label={t('places')} hint={t('placesHint')}>
          <Input value={form.places} onChangeText={(v) => set('places', v)} placeholder={t('placesPlaceholder')} />
        </Field>
        <Field label={t('issuer')}>
          <Input value={form.issuer} onChangeText={(v) => set('issuer', v)} placeholder={t('issuerPlaceholder')} />
        </Field>
        <Field label={t('code')}>
          <Input value={form.code} onChangeText={(v) => set('code', v)} autoCapitalize="characters" autoCorrect={false} />
        </Field>
        <Field label={t('pin')}>
          <Input value={form.pin} onChangeText={(v) => set('pin', v)} keyboardType="number-pad" />
        </Field>

        <Field label={t('amount')}>
          <Input value={form.amount} onChangeText={(v) => set('amount', v)} keyboardType="decimal-pad" />
        </Field>

        <Field label={t('expiresOn')}>
          <View style={styles.row}>
            <Button
              kind="secondary"
              title={form.expiresOn ? formatDate(form.expiresOn) : t('pickDate')}
              onPress={pickDate}
              style={{ flex: 1 }}
            />
            {form.expiresOn ? <Button kind="ghost" title={t('clear')} onPress={() => set('expiresOn', '')} /> : null}
          </View>
          {!form.expiresOn ? <Text style={{ color: c.textMuted, marginTop: space.xs }}>{t('noExpiry')}</Text> : null}
        </Field>

        <Field label={t('redeemUrl')}>
          <Input
            value={form.redeemUrl}
            onChangeText={(v) => set('redeemUrl', v)}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://"
          />
          {/^https?:\/\/\S+$/i.test(form.redeemUrl.trim()) ? (
            <Button
              kind="secondary"
              title={t('readLink')}
              onPress={() => readLink(form.redeemUrl)}
              busy={!!readingUrl}
              style={{ marginTop: space.sm }}
            />
          ) : null}
        </Field>

        <Field label={t('barcode')}>
          <View style={styles.chips}>
            {BARCODE_FORMATS.map((f) => (
              <Chip key={f} label={t(BARCODE_LABEL[f])} selected={form.barcodeFormat === f} onPress={() => set('barcodeFormat', f)} />
            ))}
          </View>
        </Field>
        {form.barcodeFormat !== 'none' ? (
          <Field label={t('barcodeValue')}>
            <Input value={form.barcodeValue} onChangeText={(v) => set('barcodeValue', v)} autoCapitalize="none" autoCorrect={false} />
          </Field>
        ) : null}

        <Field label={t('receivedBy')}>
          <Input value={form.receivedBy} onChangeText={(v) => set('receivedBy', v)} />
        </Field>
        <Field label={t('notes')}>
          <Input value={form.notes} onChangeText={(v) => set('notes', v)} multiline />
        </Field>

        <Button title={t('save')} onPress={submit} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 48 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: space.xs },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.sm, alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
