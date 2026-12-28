import { describe, expect, it } from 'vitest';
import {
  APP_CURRENCY,
  APP_LOCALE,
  formatCompactMoney,
  formatMoney,
  formatNumber,
  parseAmountToMinor,
} from '../domain/money';

describe('parseAmountToMinor', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12.50', 1250],
    ['0.01', 1],
    [' 7.25 ', 725],
    ['0007.5', 750],
    ['90071992547409.91', Number.MAX_SAFE_INTEGER],
  ])('parses %j as %i minor units', (input, expected) => {
    expect(parseAmountToMinor(input)).toBe(expected);
  });

  it.each([
    '',
    '   ',
    '0',
    '0.00',
    '-1',
    '-0.01',
    '+1',
    '1.234',
    '1.',
    '.5',
    '1e3',
    '1,000',
    'abc',
    '12.3.4',
    '90071992547409.92',
    '999999999999999999',
  ])('rejects %j', (input) => {
    expect(parseAmountToMinor(input)).toBeNull();
  });
});

describe('money formatting', () => {
  it('formats minor units with the configured currency and locale', () => {
    expect(APP_CURRENCY).toBe('INR');
    expect(APP_LOCALE).toBe('en-IN');

    const formatted = formatMoney(123456);
    expect(formatted).toContain('1,234.56');
    expect(formatted).toContain('₹');
    expect(formatMoney(1)).toContain('0.01');
  });

  it('keeps the sign for negative amounts', () => {
    const formatted = formatMoney(-500);
    expect(formatted).toContain('-');
    expect(formatted).toContain('5.00');
  });

  it('formats compact currency and plain numbers', () => {
    const compact = formatCompactMoney(12345600);
    expect(compact).toContain('₹');
    expect(compact.length).toBeLessThan(formatMoney(12345600).length);

    expect(formatNumber(1234567.5)).toContain('12,34,567.5');
  });
});
