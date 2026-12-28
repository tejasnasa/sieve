export const APP_CURRENCY = 'INR';
export const APP_LOCALE = 'en-IN';

const moneyFormatter = new Intl.NumberFormat(APP_LOCALE, {
  style: 'currency',
  currency: APP_CURRENCY,
});

const compactMoneyFormatter = new Intl.NumberFormat(APP_LOCALE, {
  style: 'currency',
  currency: APP_CURRENCY,
  notation: 'compact',
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat(APP_LOCALE, {
  maximumFractionDigits: 6,
});

export function parseAmountToMinor(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;

  const wholePart = Number(match[1]);
  const fractionPart = Number((match[2] ?? '').padEnd(2, '0'));
  const minor = wholePart * 100 + fractionPart;

  if (minor <= 0 || !Number.isSafeInteger(minor)) return null;

  return minor;
}

export function formatMoney(minor: number): string {
  return moneyFormatter.format(minor / 100);
}

export function formatCompactMoney(minor: number): string {
  return compactMoneyFormatter.format(minor / 100);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}
