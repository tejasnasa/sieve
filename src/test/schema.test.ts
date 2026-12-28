import { describe, expect, it } from 'vitest';
import { isFieldType, isIsoDateString, normalizeField } from '../domain/schema';
import { validateField } from '../domain/validate';
import type { CustomField, FieldCondition } from '../domain/types';
import { field } from './helpers';

const CATEGORY = field({
  id: 'category',
  label: 'Category',
  type: 'select',
  options: ['Travel', 'Meals', 'Office'],
});
const HOTEL = field({
  id: 'hotel',
  label: 'Hotel name',
  condition: { fieldId: 'category', operator: 'is', value: 'Travel' },
});

describe('schema helpers', () => {
  it('recognizes supported field types', () => {
    expect(isFieldType('text')).toBe(true);
    expect(isFieldType('number')).toBe(true);
    expect(isFieldType('date')).toBe(true);
    expect(isFieldType('select')).toBe(true);
    expect(isFieldType('checkbox')).toBe(false);
    expect(isFieldType(null)).toBe(false);
  });

  it.each([
    ['2026-12-28', true],
    ['2024-02-29', true],
    ['2025-02-28', true],
    ['2025-02-29', false],
    ['2025-04-31', false],
    ['2025-13-01', false],
    ['2025-00-10', false],
    ['0000-01-01', false],
    ['2025-2-8', false],
    ['2025-02-08T00:00:00Z', false],
    ['', false],
  ])('validates ISO date %j as %s', (value, expected) => {
    expect(isIsoDateString(value)).toBe(expected);
  });

  it('normalizes labels, select options, and condition values', () => {
    const select = field({
      id: 'category',
      label: '  Category  ',
      type: 'select',
      options: [' Travel ', 'Meals  '],
      condition: { fieldId: 'country', operator: 'is', value: ' India ' },
    });
    expect(normalizeField(select)).toEqual({
      id: 'category',
      label: 'Category',
      type: 'select',
      required: false,
      options: ['Travel', 'Meals'],
      condition: { fieldId: 'country', operator: 'is', value: 'India' },
    });

    const text = field({ id: 'note', label: ' Note ', type: 'text', options: ['stale'], condition: null });
    expect(normalizeField(text).options).toEqual([]);
    expect(normalizeField(text).label).toBe('Note');
  });
});

describe('validateField - labels and types', () => {
  it('accepts a valid new field', () => {
    const result = validateField([CATEGORY], HOTEL);
    expect(result).toEqual({ valid: true, errors: {} });
  });

  it('rejects blank labels', () => {
    const result = validateField([], field({ id: 'x', label: '   ' }));
    expect(result.valid).toBe(false);
    expect(result.errors.label).toMatch(/enter a field label/i);
  });

  it('rejects duplicate labels case-insensitively and ignoring whitespace', () => {
    const result = validateField([CATEGORY], field({ id: 'x', label: ' category ' }));
    expect(result.valid).toBe(false);
    expect(result.errors.label).toMatch(/already exists/i);
  });

  it('does not flag a field against its own previous version', () => {
    const others = [HOTEL];
    const result = validateField(others, { ...CATEGORY, label: 'Category' });
    expect(result.valid).toBe(true);
  });

  it('rejects an unsupported type at runtime', () => {
    const bad = { ...field({ id: 'x', label: 'X' }), type: 'checkbox' } as unknown as CustomField;
    const result = validateField([], bad);
    expect(result.valid).toBe(false);
    expect(result.errors.type).toMatch(/valid field type/i);
  });
});

describe('validateField - options', () => {
  it('requires at least one non-blank option for dropdowns', () => {
    const empty = validateField([], { ...CATEGORY, id: 'new', label: 'New', options: [] });
    expect(empty.errors.options).toMatch(/at least one option/i);

    const blank = validateField([], {
      ...CATEGORY,
      id: 'new',
      label: 'New',
      options: ['Travel', '   '],
    });
    expect(blank.errors.options).toMatch(/cannot be blank/i);
  });

  it('rejects duplicate dropdown options, including case-only duplicates', () => {
    const result = validateField([], {
      ...CATEGORY,
      id: 'new',
      label: 'New',
      options: ['Travel', ' travel '],
    });
    expect(result.errors.options).toMatch(/unique/i);
  });

  it('rejects options on non-dropdown fields', () => {
    const result = validateField([], field({ id: 'x', label: 'X', options: ['Nope'] }));
    expect(result.errors.options).toMatch(/only dropdown/i);
  });

  it('blocks removing an option that another field condition depends on', () => {
    const result = validateField([HOTEL], { ...CATEGORY, options: ['Meals', 'Office'] });
    expect(result.valid).toBe(false);
    expect(result.errors.options).toContain('Hotel name');
    expect(result.errors.options).toContain('Travel');
  });

  it('allows option changes when every referenced option survives', () => {
    const result = validateField([HOTEL], {
      ...CATEGORY,
      options: ['Travel', 'Meals', 'Office', 'Other'],
    });
    expect(result.valid).toBe(true);
  });

  it('does not block when only unrelated options are removed', () => {
    const result = validateField([HOTEL], { ...CATEGORY, options: ['Travel', 'Meals'] });
    expect(result.valid).toBe(true);
  });
});

describe('validateField - conditions', () => {
  it('accepts a condition pointing at an existing custom field', () => {
    expect(validateField([CATEGORY], HOTEL).valid).toBe(true);
  });

  it('rejects a missing controller', () => {
    const candidate = field({
      id: 'hotel',
      label: 'Hotel name',
      condition: { fieldId: 'ghost', operator: 'is', value: 'Travel' },
    });
    const result = validateField([CATEGORY], candidate);
    expect(result.errors.condition).toMatch(/existing custom field/i);
  });

  it('rejects self-reference, invalid operators, and cycles', () => {
    const self = field({
      id: 'category',
      label: 'Category',
      type: 'select',
      options: ['A'],
      condition: { fieldId: 'category', operator: 'is', value: 'A' },
    });
    expect(validateField([], self).errors.condition).toMatch(/depend on itself/i);

    const badOperator = {
      ...HOTEL,
      condition: {
        fieldId: 'category',
        operator: 'xor',
        value: 'Travel',
      } as unknown as FieldCondition,
    };
    expect(validateField([CATEGORY], badOperator).errors.condition).toMatch(/operator/i);

    const a = field({
      id: 'a',
      label: 'A',
      condition: { fieldId: 'b', operator: 'is', value: 'yes' },
    });
    const b = field({
      id: 'b',
      label: 'B',
      condition: { fieldId: 'a', operator: 'is', value: 'yes' },
    });
    expect(validateField([b], a).errors.condition).toMatch(/depend on itself/i);
  });

  it('rejects select values that are not options on the controller', () => {
    const bad = field({
      ...HOTEL,
      condition: { fieldId: 'category', operator: 'is-not', value: 'Missing' },
    });
    const result = validateField([CATEGORY], bad);
    expect(result.errors.condition).toContain('has no option "Missing"');
  });

  it('validates number condition values', () => {
    const nights = field({ id: 'nights', label: 'Nights', type: 'number' });
    const withValue = (value: string) =>
      field({
        id: 'hotel',
        label: 'Hotel name',
        condition: { fieldId: 'nights', operator: 'is', value },
      });

    expect(validateField([nights], withValue(' 12.5 ')).valid).toBe(true);
    expect(validateField([nights], withValue('')).errors.condition).toMatch(/number/i);
    expect(validateField([nights], withValue('abc')).errors.condition).toMatch(/number/i);
  });

  it('validates date condition values as real dates', () => {
    const day = field({ id: 'day', label: 'Day', type: 'date' });
    const withValue = (value: string) =>
      field({
        id: 'hotel',
        label: 'Hotel name',
        condition: { fieldId: 'day', operator: 'is', value },
      });

    expect(validateField([day], withValue('2024-02-29')).valid).toBe(true);
    expect(validateField([day], withValue('2025-02-30')).errors.condition).toMatch(/valid date/i);
  });

  it('requires a non-blank value for text conditions', () => {
    const city = field({ id: 'city', label: 'City', type: 'text' });
    const withValue = (value: string) =>
      field({
        id: 'hotel',
        label: 'Hotel name',
        condition: { fieldId: 'city', operator: 'is-not', value },
      });

    expect(validateField([city], withValue('Mumbai')).valid).toBe(true);
    expect(validateField([city], withValue('   ')).errors.condition).toMatch(/enter a value/i);
  });

  it('collects multiple errors in one pass', () => {
    const candidate: CustomField = {
      id: 'new',
      label: ' ',
      type: 'select',
      required: false,
      options: [],
      condition: { fieldId: 'ghost', operator: 'is', value: 'x' },
    };
    const result = validateField([], candidate);

    expect(result.valid).toBe(false);
    expect(result.errors.label).toBeDefined();
    expect(result.errors.options).toBeDefined();
    expect(result.errors.condition).toBeDefined();
  });

  it('allows a field to drop its condition', () => {
    expect(validateField([CATEGORY], { ...HOTEL, condition: null }).valid).toBe(true);
  });
});
