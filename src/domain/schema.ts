import type { CustomField, FieldType } from './types';

export const FIELD_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'select'];

export function isFieldType(value: unknown): value is FieldType {
  return typeof value === 'string' && (FIELD_TYPES as readonly string[]).includes(value);
}

export function isIsoDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeField(field: CustomField): CustomField {
  return {
    ...field,
    label: field.label.trim(),
    options: field.type === 'select' ? field.options.map((option) => option.trim()) : [],
    condition: field.condition
      ? { ...field.condition, value: field.condition.value.trim() }
      : null,
  };
}
