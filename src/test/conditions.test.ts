import { describe, expect, it } from 'vitest';
import {
  conditionMatches,
  getControllerCandidates,
  getDependentFields,
  getVisibleFieldIds,
  isFieldVisible,
  removeField,
  wouldCreateCycle,
} from '../domain/conditions';
import type { CustomField, FieldCondition } from '../domain/types';
import { field } from './helpers';

const CATEGORY = field({
  id: 'category',
  label: 'Category',
  type: 'select',
  options: ['Travel', 'Meals'],
});
const HOTEL = field({
  id: 'hotel',
  label: 'Hotel name',
  condition: { fieldId: 'category', operator: 'is', value: 'Travel' },
});
const NOTE = field({
  id: 'note',
  label: 'Meal note',
  condition: { fieldId: 'category', operator: 'is-not', value: 'Travel' },
});

function mapOf(...fields: CustomField[]): Map<string, CustomField> {
  return new Map(fields.map((item) => [item.id, item]));
}

describe('conditionMatches', () => {
  it('matches dropdown values exactly', () => {
    const condition = { fieldId: 'category', operator: 'is', value: 'Travel' } as const;
    expect(conditionMatches(condition, CATEGORY, 'Travel')).toBe(true);
    expect(conditionMatches(condition, CATEGORY, 'travel')).toBe(false);
    expect(conditionMatches(condition, CATEGORY, 'Meals')).toBe(false);
    expect(conditionMatches(condition, CATEGORY, '')).toBe(false);
  });

  it('supports is-not for a real controller value', () => {
    const condition = { fieldId: 'category', operator: 'is-not', value: 'Travel' } as const;
    expect(conditionMatches(condition, CATEGORY, 'Meals')).toBe(true);
    expect(conditionMatches(condition, CATEGORY, 'Travel')).toBe(false);
  });

  it('does not match either operator while the controller is unanswered', () => {
    for (const functionValue of [null, undefined, '', '   ']) {
      for (const operator of ['is', 'is-not'] as const) {
        const condition = { fieldId: 'category', operator, value: 'Travel' };
        expect(conditionMatches(condition, CATEGORY, functionValue)).toBe(false);
      }
    }
  });

  it('compares text ignoring surrounding whitespace and case', () => {
    const textField = field({ id: 'city', label: 'City', type: 'text' });
    const is = { fieldId: 'city', operator: 'is', value: '  Mumbai ' } as const;
    const isNot = { fieldId: 'city', operator: 'is-not', value: 'Mumbai' } as const;

    expect(conditionMatches(is, textField, 'mumbai')).toBe(true);
    expect(conditionMatches(is, textField, ' Mumbai ')).toBe(true);
    expect(conditionMatches(is, textField, 'Pune')).toBe(false);
    expect(conditionMatches(isNot, textField, 'Pune')).toBe(true);
    expect(conditionMatches(isNot, textField, 'MUMBAI')).toBe(false);
  });

  it('compares numbers numerically and rejects blanks or non-numbers', () => {
    const numberField = field({ id: 'nights', label: 'Nights', type: 'number' });
    const is = { fieldId: 'nights', operator: 'is', value: '3.0' } as const;

    expect(conditionMatches(is, numberField, 3)).toBe(true);
    expect(conditionMatches(is, numberField, '3')).toBe(true);
    expect(conditionMatches(is, numberField, 4)).toBe(false);
    expect(conditionMatches(is, numberField, null)).toBe(false);
    expect(conditionMatches(is, numberField, 'not a number')).toBe(false);
    expect(conditionMatches({ ...is, value: 'abc' }, numberField, 3)).toBe(false);
  });

  it('compares dates as ISO strings', () => {
    const dateField = field({ id: 'day', label: 'Day', type: 'date' });
    const is = { fieldId: 'day', operator: 'is', value: '2026-12-28' } as const;

    expect(conditionMatches(is, dateField, '2026-12-28')).toBe(true);
    expect(conditionMatches(is, dateField, '2026-12-29')).toBe(false);
    expect(conditionMatches({ ...is, operator: 'is-not' }, dateField, '2026-12-29')).toBe(true);
    expect(conditionMatches({ ...is, value: 'not-a-date' }, dateField, '2026-12-28')).toBe(false);
  });
});

describe('isFieldVisible', () => {
  it('shows unconditional fields', () => {
    expect(isFieldVisible(CATEGORY, mapOf(CATEGORY), {})).toBe(true);
  });

  it('follows the Hotel name when Category is Travel example', () => {
    const fields = mapOf(CATEGORY, HOTEL);

    expect(isFieldVisible(HOTEL, fields, { category: 'Travel' })).toBe(true);
    expect(isFieldVisible(HOTEL, fields, { category: 'Meals' })).toBe(false);
    expect(isFieldVisible(HOTEL, fields, {})).toBe(false);
  });

  it('supports is-not through the full evaluator', () => {
    const fields = mapOf(CATEGORY, NOTE);

    expect(isFieldVisible(NOTE, fields, { category: 'Meals' })).toBe(true);
    expect(isFieldVisible(NOTE, fields, { category: 'Travel' })).toBe(false);
    expect(isFieldVisible(NOTE, fields, {})).toBe(false);
  });

  it('hides a dependent when its controller is hidden', () => {
    const country = field({ id: 'country', label: 'Country' });
    const category = field({
      id: 'category',
      label: 'Category',
      type: 'select',
      options: ['Travel', 'Meals'],
      condition: { fieldId: 'country', operator: 'is', value: 'India' },
    });
    const hotel = field({
      id: 'hotel',
      label: 'Hotel name',
      condition: { fieldId: 'category', operator: 'is', value: 'Travel' },
    });
    const fields = mapOf(country, category, hotel);

    expect(isFieldVisible(hotel, fields, { country: 'India', category: 'Travel' })).toBe(true);
    expect(isFieldVisible(hotel, fields, { country: 'Spain', category: 'Travel' })).toBe(false);
    expect(isFieldVisible(category, fields, { country: 'India', category: 'Meals' })).toBe(true);
  });

  it('resolves shared dependencies from a single evaluation', () => {
    const country = field({ id: 'country', label: 'Country' });
    const category = field({
      id: 'category',
      label: 'Category',
      type: 'select',
      options: ['Travel', 'Meals'],
      condition: { fieldId: 'country', operator: 'is', value: 'India' },
    });
    const hotel = field({
      id: 'hotel',
      label: 'Hotel name',
      condition: { fieldId: 'category', operator: 'is', value: 'Travel' },
    });
    const fields = [country, category, hotel];

    expect([...getVisibleFieldIds(fields, { country: 'India', category: 'Travel' })]).toEqual([
      'country',
      'category',
      'hotel',
    ]);
    expect([...getVisibleFieldIds(fields, { country: 'Spain', category: 'Travel' })]).toEqual([
      'country',
    ]);
  });

  it('treats a missing controller or invalid operator as unconditional', () => {
    const orphan = field({
      id: 'orphan',
      label: 'Orphan',
      condition: { fieldId: 'missing', operator: 'is', value: 'x' },
    });
    const invalid = field({
      id: 'invalid',
      label: 'Invalid',
      condition: { fieldId: 'category', operator: 'xor', value: 'Travel' } as unknown as FieldCondition,
    });
    const fields = mapOf(CATEGORY, orphan, invalid);

    expect(isFieldVisible(orphan, fields, {})).toBe(true);
    expect(isFieldVisible(invalid, fields, {})).toBe(true);
  });

  it('terminates on a corrupted cycle and hides the cyclic fields', () => {
    const first = field({
      id: 'first',
      label: 'First',
      condition: { fieldId: 'second', operator: 'is', value: 'x' },
    });
    const second = field({
      id: 'second',
      label: 'Second',
      condition: { fieldId: 'first', operator: 'is', value: 'x' },
    });

    expect(isFieldVisible(first, mapOf(first, second), { first: 'x', second: 'x' })).toBe(false);
  });
});

describe('dependency helpers', () => {
  const a = field({ id: 'a', label: 'A' });
  const b = field({
    id: 'b',
    label: 'B',
    condition: { fieldId: 'a', operator: 'is', value: 'yes' },
  });
  const c = field({
    id: 'c',
    label: 'C',
    condition: { fieldId: 'b', operator: 'is', value: 'yes' },
  });
  const d = field({ id: 'd', label: 'D' });
  const e = field({
    id: 'e',
    label: 'E',
    condition: { fieldId: 'a', operator: 'is-not', value: 'no' },
  });
  const fields = [a, b, c, d, e];

  it('lists direct dependents', () => {
    expect(getDependentFields(fields, 'a').map((item) => item.id)).toEqual(['b', 'e']);
    expect(getDependentFields(fields, 'b').map((item) => item.id)).toEqual(['c']);
    expect(getDependentFields(fields, 'd')).toEqual([]);
  });

  it('excludes the field and all transitive dependents from controller candidates', () => {
    expect(getControllerCandidates(fields, 'a').map((item) => item.id)).toEqual(['d']);
    expect(getControllerCandidates(fields, 'b').map((item) => item.id)).toEqual(['a', 'd', 'e']);
    expect(getControllerCandidates(fields, 'd').map((item) => item.id)).toEqual([
      'a',
      'b',
      'c',
      'e',
    ]);
    expect(getControllerCandidates(fields, 'new-field').map((item) => item.id)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ]);
    expect(getControllerCandidates(fields).map((item) => item.id)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ]);
  });

  it('detects cycles, including when the edited field is not in the list', () => {
    expect(wouldCreateCycle(fields, 'a', 'a')).toBe(true);
    expect(wouldCreateCycle(fields, 'a', 'b')).toBe(true);
    expect(wouldCreateCycle(fields, 'a', 'c')).toBe(true);
    expect(wouldCreateCycle(fields, 'a', 'd')).toBe(false);
    expect(wouldCreateCycle(fields, 'b', 'a')).toBe(false);
    expect(wouldCreateCycle(fields, 'b', 'c')).toBe(true);
    expect(wouldCreateCycle(fields, 'c', 'a')).toBe(false);
    expect(wouldCreateCycle(fields, 'a', 'missing')).toBe(false);

    const dependsOnCandidate = field({
      id: 'b',
      label: 'B',
      condition: { fieldId: 'x', operator: 'is', value: 'yes' },
    });
    expect(wouldCreateCycle([dependsOnCandidate], 'x', 'b')).toBe(true);
  });

  it('does not loop forever on a pre-existing cycle', () => {
    const x = field({
      id: 'x',
      label: 'X',
      condition: { fieldId: 'y', operator: 'is', value: 'yes' },
    });
    const y = field({
      id: 'y',
      label: 'Y',
      condition: { fieldId: 'x', operator: 'is', value: 'yes' },
    });
    expect(wouldCreateCycle([x, y, d], 'z', 'x')).toBe(false);
  });

  it('removes a field, clears conditions pointing at it, and keeps other references', () => {
    const original = [...fields];
    const result = removeField(fields, 'a');

    expect(result.clearedConditions).toBe(2);
    expect(result.fields.map((item) => item.id)).toEqual(['b', 'c', 'd', 'e']);
    expect(result.fields.find((item) => item.id === 'b')?.condition).toBeNull();
    expect(result.fields.find((item) => item.id === 'e')?.condition).toBeNull();
    expect(result.fields.find((item) => item.id === 'c')?.condition).toEqual({
      fieldId: 'b',
      operator: 'is',
      value: 'yes',
    });
    expect(result.fields.find((item) => item.id === 'd')).toBe(d);
    expect(fields).toEqual(original);
  });

  it('removes a field with no dependents without clearing anything', () => {
    const result = removeField(fields, 'd');
    expect(result.clearedConditions).toBe(0);
    expect(result.fields.map((item) => item.id)).toEqual(['a', 'b', 'c', 'e']);
  });
});
