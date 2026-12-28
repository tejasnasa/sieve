import { describe, expect, it } from 'vitest';
import { getVisibleFieldIds } from '../domain/conditions';
import { generateSampleExpenses } from '../domain/samples';
import { isIsoDateString } from '../domain/schema';
import type { CustomField, Person } from '../domain/types';

const PEOPLE: Person[] = [
  { id: 'p_you', name: 'You' },
  { id: 'p_alex', name: 'Alex' },
  { id: 'p_priya', name: 'Priya' },
  { id: 'p_sam', name: 'Sam' },
];

const FIXED_NOW = Date.UTC(2026, 11, 29, 12, 0, 0);

describe('generateSampleExpenses', () => {
  it('is deterministic for a fixed seed, clock, and idPrefix', () => {
    const first = generateSampleExpenses({
      count: 25,
      seed: 42,
      people: PEOPLE,
      fields: [],
      now: FIXED_NOW,
      idPrefix: 'det',
    });

    const second = generateSampleExpenses({
      count: 25,
      seed: 42,
      people: PEOPLE,
      fields: [],
      now: FIXED_NOW,
      idPrefix: 'det',
    });

    expect(second).toEqual(first);
  });

  it('produces unique ids across separate loads with the same seed', () => {
    const first = generateSampleExpenses({
      count: 10,
      seed: 7,
      people: PEOPLE,
      fields: [],
      now: FIXED_NOW,
    });

    const second = generateSampleExpenses({
      count: 10,
      seed: 7,
      people: PEOPLE,
      fields: [],
      now: FIXED_NOW,
    });

    const ids = new Set([...first, ...second].map((expense) => expense.id));
    expect(ids.size).toBe(20);
  });

  it('creates exact count with valid references, dates, shares, and all split modes', () => {
    const peopleIds = new Set(PEOPLE.map((person) => person.id));
    const expenses = generateSampleExpenses({
      count: 200,
      seed: 99,
      people: PEOPLE,
      fields: [],
      now: FIXED_NOW,
      idPrefix: 'batch',
    });

    expect(expenses).toHaveLength(200);

    const modes = new Set<string>();
    for (const expense of expenses) {
      expect(expense.title.trim().length).toBeGreaterThan(0);
      expect(expense.amount).toBeGreaterThan(0);
      expect(Number.isSafeInteger(expense.amount)).toBe(true);
      expect(isIsoDateString(expense.date)).toBe(true);
      expect(peopleIds.has(expense.payerId)).toBe(true);
      expect(expense.memberIds.length).toBeGreaterThan(0);

      for (const memberId of expense.memberIds) {
        expect(peopleIds.has(memberId)).toBe(true);
      }

      const shareSum = Object.values(expense.split.shares).reduce(
        (sum, value) => sum + value,
        0,
      );
      expect(shareSum).toBe(expense.amount);
      modes.add(expense.split.mode);
    }

    expect(modes).toEqual(new Set(['equal', 'percentage', 'exact']));
  });

  it('respects custom field types, required flags, and conditional visibility', () => {
    const fields: CustomField[] = [
      {
        id: 'f_hotel',
        label: 'Hotel name',
        type: 'text',
        required: true,
        options: [],
        condition: { fieldId: 'f_category', operator: 'is', value: 'Travel' },
      },
      {
        id: 'f_category',
        label: 'Category',
        type: 'select',
        required: true,
        options: ['Travel', 'Meals', 'Office'],
        condition: null,
      },
      {
        id: 'f_nights',
        label: 'Nights',
        type: 'number',
        required: true,
        options: [],
        condition: { fieldId: 'f_category', operator: 'is', value: 'Travel' },
      },
      {
        id: 'f_empty_select',
        label: 'Empty select',
        type: 'select',
        required: false,
        options: [],
        condition: null,
      },
    ];

    const expenses = generateSampleExpenses({
      count: 150,
      seed: 2026,
      people: PEOPLE,
      fields,
      now: FIXED_NOW,
      idPrefix: 'cond',
    });

    let travelCount = 0;
    let nonTravelCount = 0;

    for (const expense of expenses) {
      const category = expense.custom.f_category;
      expect(['Travel', 'Meals', 'Office']).toContain(category);
      expect(expense.custom.f_empty_select).toBeUndefined();

      const visible = getVisibleFieldIds(fields, expense.custom);
      if (category === 'Travel') {
        travelCount += 1;
        expect(visible.has('f_hotel')).toBe(true);
        expect(visible.has('f_nights')).toBe(true);
        expect(typeof expense.custom.f_hotel).toBe('string');
        expect((expense.custom.f_hotel as string).length).toBeGreaterThan(0);
        expect(typeof expense.custom.f_nights).toBe('number');
        expect(Number.isFinite(expense.custom.f_nights as number)).toBe(true);
      } else {
        nonTravelCount += 1;
        expect(visible.has('f_hotel')).toBe(false);
        expect(visible.has('f_nights')).toBe(false);
        expect(expense.custom.f_hotel).toBeUndefined();
        expect(expense.custom.f_nights).toBeUndefined();
      }
    }

    expect(travelCount).toBeGreaterThan(0);
    expect(nonTravelCount).toBeGreaterThan(0);
  });

  it('returns an empty list when count is zero or roster is empty', () => {
    expect(
      generateSampleExpenses({ count: 0, people: PEOPLE, fields: [], now: FIXED_NOW }),
    ).toEqual([]);
    expect(
      generateSampleExpenses({ count: 10, people: [], fields: [], now: FIXED_NOW }),
    ).toEqual([]);
  });
});
