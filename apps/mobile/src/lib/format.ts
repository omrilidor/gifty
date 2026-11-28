import { daysUntilExpiry, parseISODate, type GiftCard } from '@gifty/core';
import { locale, t } from './i18n';

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/** dd/mm/yyyy (Israeli order) regardless of UI language. */
export function formatDate(iso: string | undefined): string {
  const d = parseISODate(iso);
  if (!d) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/** "Expires in 5 days", "Expired yesterday", "Expires 31/12/2027"… */
export function expiryLabel(card: Pick<GiftCard, 'expiresOn'>, today: Date): string {
  const days = daysUntilExpiry(card, today);
  if (days === undefined) return t('noExpiryShort');
  if (days === 0) return t('expiresToday');
  if (days === 1) return t('expiresTomorrow');
  if (days === -1) return t('expiredYesterday');
  if (days < 0) return t('expiredDaysAgo', { n: -days });
  if (days <= 60) return t('expiresInDays', { n: days });
  return t('expiresDate', { date: formatDate(card.expiresOn) });
}
