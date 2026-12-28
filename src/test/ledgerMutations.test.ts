import { describe, expect, it } from 'vitest';
import { createEmptyWorkspace, createFirstRunWorkspace, DEFAULT_PEOPLE } from '../domain/defaults';
import { createSplit } from '../domain/split';
import type { CustomField, Expense, Person } from '../domain/types';
import {
  addPersonToData,
  countPersonReferences,
  deleteFieldFromData,
  moveFieldInData,
  removeExpenseFromData,
  removePersonFromData,
  renamePersonInData,
  upsertExpenseInData,
  upsertFieldInData,
} from '../state/ledgerMutations';
import type { LedgerData } from '../state/ledgerMutations';
import { expense, person } from './helpers';

const CATEGORY: CustomField = {
  id: 'category',
  label: 'Category',
  type: 'select',
  required: true,
  options: ['Travel', 'Meals'],
  condition: null,
};

const HOTEL: CustomField = {
  id: 'hotel',
  label: 'Hotel name',
  type: 'text',
  required: false,
  options: [],
  condition: { fieldId: 'category', operator: 'is', value: 'Travel' },
};

function makeData(overrides: Partial<LedgerData> = {}): LedgerData {
  return {
    fields: [],
    people: [person('a', 'Alex'), person('b', 'Priya'), person('c', 'Sam')],
    expenses: [],
    ...overrides,
  };
}

function shareExpense(id: string, payerId: string, shares: Record<string, number>): Expense {
  const memberIds = Object.keys(shares);
  const amount = Object.values(shares).reduce((sum, value) => sum + value, 0);
  const result = createSplit(amount, memberIds, 'exact', shares);
  if ('error' in result) throw new Error(result.error);
  return {
    id,
    title: `Expense ${id}`,
    amount,
    date: '2026-12-28',
    payerId,
    memberIds,
    split: result.split,
    custom: {},
    createdAt: 0,
  };
}

describe('workspace defaults', () => {
  it('starts first-run workspaces with four fresh sample people and no fields', () => {
    const first = createFirstRunWorkspace();
    const second = createFirstRunWorkspace();

    expect(first.version).toBe(1);
    expect(first.fields).toEqual([]);
    expect(first.people.map((item) => item.name)).toEqual(['You', 'Alex', 'Priya', 'Sam']);
    expect(first.people).not.toBe(second.people);
    expect(first.people[0]).not.toBe(second.people[0]);
    expect(DEFAULT_PEOPLE).toHaveLength(4);
  });

  it('creates an explicitly empty workspace for clear-all', () => {
    expect(createEmptyWorkspace()).toEqual({ version: 1, fields: [], people: [] });
  });
});

describe('people mutations', () => {
  it('adds a trimmed, whitespace-collapsed person without touching other data', () => {
    const data = makeData({ fields: [CATEGORY] });
    const result = addPersonToData(data, 'person_new', '  Maya   Lin  ');

    expect('error' in result).toBe(false);
    if ('error' in result) return;

    expect(result.person).toEqual({ id: 'person_new', name: 'Maya Lin' });
    expect(result.data.people.map((item) => item.name)).toEqual([
      'Alex',
      'Priya',
      'Sam',
      'Maya Lin',
    ]);
    expect(result.data.people).not.toBe(data.people);
    expect(result.data.fields).toBe(data.fields);
    expect(result.data.expenses).toBe(data.expenses);
  });

  it('rejects blank, overlong, and duplicate names', () => {
    const data = makeData();
    expect(addPersonToData(data, 'x', '   ')).toEqual({ error: 'Enter a name.' });
    expect(addPersonToData(data, 'x', 'x'.repeat(61))).toEqual({
      error: 'Keep names to 60 characters or fewer.',
    });
    expect(addPersonToData(data, 'x', ' aLeX ')).toEqual({
      error: 'A person named "aLeX" already exists.',
    });
  });

  it('renames a person, including changing only the casing of their own name', () => {
    const data = makeData();
    const renamed = renamePersonInData(data, 'a', '  ALEX  ');
    expect('error' in renamed).toBe(false);
    if ('error' in renamed) return;

    expect(renamed.person).toEqual({ id: 'a', name: 'ALEX' });
    expect(renamed.data.people.map((item) => item.name)).toEqual(['ALEX', 'Priya', 'Sam']);
    expect(data.people[0]?.name).toBe('Alex');
  });

  it('rejects renaming to a missing person, blank name, or another person name', () => {
    const data = makeData();
    expect(renamePersonInData(data, 'ghost', 'New')).toEqual({
      error: 'That person no longer exists.',
    });
    expect(renamePersonInData(data, 'a', '  ')).toEqual({ error: 'Enter a name.' });
    expect(renamePersonInData(data, 'a', 'priya')).toEqual({
      error: 'A person named "priya" already exists.',
    });
  });

  it('removes an unused person', () => {
    const data = makeData();
    const result = removePersonFromData(data, 'c');
    expect('error' in result).toBe(false);
    if ('error' in result) return;
    expect(result.data.people.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('blocks removing a person referenced as payer, member, or share holder', () => {
    const data = makeData({
      expenses: [
        shareExpense('e1', 'a', { b: 500, c: 500 }),
        shareExpense('e2', 'b', { b: 100 }),
      ],
    });

    expect(countPersonReferences(data.expenses, 'a')).toBe(1);
    expect(countPersonReferences(data.expenses, 'b')).toBe(2);
    expect(countPersonReferences(data.expenses, 'c')).toBe(1);

    expect(removePersonFromData(data, 'a')).toEqual({
      error: 'Alex is used by 1 expense. Rename them instead, or remove those expenses first.',
    });
    expect(removePersonFromData(data, 'b')).toEqual({
      error: 'Priya is used by 2 expenses. Rename them instead, or remove those expenses first.',
    });
    expect(removePersonFromData(data, 'ghost')).toEqual({
      error: 'That person no longer exists.',
    });
  });
});

describe('field mutations', () => {
  it('appends a new normalized field', () => {
    const data = makeData();
    const result = upsertFieldInData(data, {
      ...CATEGORY,
      label: '  Category  ',
      options: [' Travel ', 'Meals  '],
    });

    expect('errors' in result).toBe(false);
    if ('errors' in result) return;

    expect(result.field).toEqual({ ...CATEGORY, label: 'Category', options: ['Travel', 'Meals'] });
    expect(result.data.fields).toEqual([result.field]);
    expect(data.fields).toEqual([]);
  });

  it('updates an existing field in place and keeps the condition', () => {
    const data = makeData({ fields: [CATEGORY, HOTEL] });
    const result = upsertFieldInData(data, {
      ...HOTEL,
      label: '  Hotel  ',
      required: true,
      condition: { fieldId: 'category', operator: 'is', value: 'Travel' },
    });

    expect('errors' in result).toBe(false);
    if ('errors' in result) return;

    expect(result.data.fields.map((item) => item.id)).toEqual(['category', 'hotel']);
    expect(result.data.fields[1]).toMatchObject({ label: 'Hotel', required: true });
    expect(result.data.fields[1]?.condition).toEqual({
      fieldId: 'category',
      operator: 'is',
      value: 'Travel',
    });
  });

  it('returns validation errors and leaves the data unchanged', () => {
    const data = makeData({ fields: [CATEGORY, HOTEL] });

    const blank = upsertFieldInData(data, {
      ...CATEGORY,
      label: ' ',
      options: ['Travel', 'Meals'],
    });
    expect(blank).toEqual({ errors: { label: 'Enter a field label.' } });

    const duplicate = upsertFieldInData(data, {
      ...HOTEL,
      id: 'other',
      condition: null,
    });
    expect(duplicate).toEqual({ errors: { label: 'A field named "Hotel name" already exists.' } });

    const removesOption = upsertFieldInData(data, { ...CATEGORY, options: ['Meals'] });
    expect('errors' in removesOption && removesOption.errors.options).toContain('Hotel name');

    const createsCycle = upsertFieldInData(data, {
      ...CATEGORY,
      condition: { fieldId: 'hotel', operator: 'is', value: 'x' },
    });
    expect('errors' in createsCycle && createsCycle.errors.condition).toMatch(/depend on itself/i);

    expect(data.fields).toEqual([CATEGORY, HOTEL]);
  });

  it('does not allow changing a field type after creation', () => {
    const data = makeData({ fields: [CATEGORY] });
    const result = upsertFieldInData(data, {
      ...CATEGORY,
      type: 'text',
      options: [],
    });
    expect(result).toEqual({
      errors: { type: 'A field type cannot be changed after creation.' },
    });
  });

  it('deletes a field and clears conditions that pointed at it', () => {
    const data = makeData({ fields: [CATEGORY, HOTEL] });
    const result = deleteFieldFromData(data, 'category');

    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.field).toBe(CATEGORY);
    expect(result.clearedConditions).toBe(1);
    expect(result.data.fields).toEqual([{ ...HOTEL, condition: null }]);
    expect(data.fields[1]?.condition).not.toBeNull();
    expect(deleteFieldFromData(data, 'ghost')).toBeNull();
  });

  it('moves fields up and down and refuses moves past the edges', () => {
    const data = makeData({ fields: [CATEGORY, HOTEL] });

    const down = moveFieldInData(data, 'category', 'down');
    expect(down?.data.fields.map((item) => item.id)).toEqual(['hotel', 'category']);

    const up = moveFieldInData(data, 'category', 'up');
    expect(up).toBeNull();
    expect(moveFieldInData({ ...data, fields: down?.data.fields ?? [] }, 'category', 'down')).toBeNull();
    expect(moveFieldInData(data, 'hotel', 'up')?.data.fields.map((item) => item.id)).toEqual([
      'hotel',
      'category',
    ]);
    expect(moveFieldInData(data, 'ghost', 'up')).toBeNull();
  });
});

describe('expense mutations', () => {
  const first = expense('e1', 'a', { b: 500, c: 500 });
  const second = expense('e2', 'b', { a: 100, b: 100 });

  it('appends new expenses and replaces existing ones by id', () => {
    const data = makeData({ fields: [CATEGORY], expenses: [first] });

    const appended = upsertExpenseInData(data, second);
    expect(appended.created).toBe(true);
    expect(appended.data.expenses.map((item) => item.id)).toEqual(['e1', 'e2']);
    expect(appended.data.fields).toBe(data.fields);

    const edited = { ...first, title: 'Edited', amount: 1200 };
    const replaced = upsertExpenseInData(data, edited);
    expect(replaced.created).toBe(false);
    expect(replaced.data.expenses).toEqual([edited]);
    expect(data.expenses).toEqual([first]);
  });

  it('removes an expense by id and reports missing ids', () => {
    const data = makeData({ expenses: [first, second] });
    const removed = removeExpenseFromData(data, 'e1');
    expect(removed?.data.expenses.map((item) => item.id)).toEqual(['e2']);
    expect(removeExpenseFromData(data, 'ghost')).toBeNull();
    expect(data.expenses).toHaveLength(2);
  });

  it('treats a payer-only reference as a reference', () => {
    const payerOnly: Person = person('z', 'Zed');
    expect(countPersonReferences([first, expense('e3', 'z', { b: 50 })], payerOnly.id)).toBe(1);
  });
});
