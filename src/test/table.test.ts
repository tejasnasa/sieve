import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SORT,
  buildSearchIndex,
  customColumnKey,
  filterExpenses,
  formatCustomValue,
  sortExpenses,
  toggleSort,
} from '../domain/table';
import type { CustomField, Expense, Person } from '../domain/types';

const PEOPLE: Person[] = [
  { id: 'p_you', name: 'You' },
  { id: 'p_alex', name: 'Alex' },
  { id: 'p_priya', name: 'Priya' },
];

const FIELDS: CustomField[] = [
  {
    id: 'f_note',
    label: 'Note',
    type: 'text',
    required: false,
    options: [],
    condition: null,
  },
  {
    id: 'f_qty',
    label: 'Qty',
    type: 'number',
    required: false,
    options: [],
    condition: null,
  },
  {
    id: 'f_due',
    label: 'Due',
    type: 'date',
    required: false,
    options: [],
    condition: null,
  },
];

const EXPENSES: Expense[] = [
  {
    id: 'e1',
    title: 'Airport cab',
    amount: 45_000,
    date: '2026-03-01',
    payerId: 'p_alex',
    memberIds: ['p_alex', 'p_you'],
    split: { mode: 'equal', shares: { p_alex: 22_500, p_you: 22_500 } },
    custom: { f_note: 'Terminal 2', f_qty: 10 },
    createdAt: 1,
  },
  {
    id: 'e2',
    title: 'Team dinner',
    amount: 120_050,
    date: '2026-03-10',
    payerId: 'p_priya',
    memberIds: ['p_you', 'p_alex', 'p_priya'],
    split: {
      mode: 'percentage',
      percentsBps: { p_you: 3333, p_alex: 3333, p_priya: 3334 },
      shares: { p_you: 40_013, p_alex: 40_013, p_priya: 40_024 },
    },
    custom: { f_note: 'Pizza night', f_qty: 2, f_due: '2026-04-01' },
    createdAt: 2,
  },
  {
    id: 'e3',
    title: 'Coffee run',
    amount: 18_000,
    date: '2026-03-05',
    payerId: 'p_you',
    memberIds: ['p_you', 'p_priya'],
    split: {
      mode: 'exact',
      amounts: { p_you: 9_000, p_priya: 9_000 },
      shares: { p_you: 9_000, p_priya: 9_000 },
    },
    custom: { f_note: 'alpha', f_due: '2026-03-20' },
    createdAt: 3,
  },
];

const peopleById = new Map(PEOPLE.map((person) => [person.id, person]));
const fieldsById = new Map(FIELDS.map((field) => [field.id, field]));

describe('toggleSort', () => {
  it('sorts ascending when switching columns and flips direction on repeat click', () => {
    expect(DEFAULT_SORT).toEqual({ column: 'date', direction: 'desc' });
    expect(toggleSort(DEFAULT_SORT, 'amount')).toEqual({
      column: 'amount',
      direction: 'asc',
    });
    expect(toggleSort({ column: 'amount', direction: 'asc' }, 'amount')).toEqual({
      column: 'amount',
      direction: 'desc',
    });
    expect(toggleSort({ column: 'amount', direction: 'desc' }, 'amount')).toEqual({
      column: 'amount',
      direction: 'asc',
    });
  });
});

describe('search indexing and filtering', () => {
  it('matches all whitespace-separated tokens across built-in and custom values', () => {
    const index = buildSearchIndex(EXPENSES, PEOPLE, FIELDS);

    expect(filterExpenses(EXPENSES, index, '').map((e) => e.id)).toEqual([
      'e1',
      'e2',
      'e3',
    ]);
    expect(filterExpenses(EXPENSES, index, 'alex terminal').map((e) => e.id)).toEqual([
      'e1',
    ]);
    expect(filterExpenses(EXPENSES, index, '1200.50').map((e) => e.id)).toEqual(['e2']);
    expect(filterExpenses(EXPENSES, index, 'exact priya').map((e) => e.id)).toEqual(['e3']);
    expect(filterExpenses(EXPENSES, index, 'nonexistent')).toEqual([]);
  });
});

describe('sortExpenses', () => {
  it('sorts amount numerically in both directions', () => {
    const asc = sortExpenses(
      EXPENSES,
      { column: 'amount', direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(asc.map((e) => e.id)).toEqual(['e3', 'e1', 'e2']);

    const desc = sortExpenses(
      EXPENSES,
      { column: 'amount', direction: 'desc' },
      peopleById,
      fieldsById,
    );
    expect(desc.map((e) => e.id)).toEqual(['e2', 'e1', 'e3']);
  });

  it('sorts date descending and ascending', () => {
    const desc = sortExpenses(
      EXPENSES,
      { column: 'date', direction: 'desc' },
      peopleById,
      fieldsById,
    );
    expect(desc.map((e) => e.id)).toEqual(['e2', 'e3', 'e1']);

    const asc = sortExpenses(
      EXPENSES,
      { column: 'date', direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(asc.map((e) => e.id)).toEqual(['e1', 'e3', 'e2']);
  });

  it('sorts custom number columns numerically with missing values last', () => {
    const asc = sortExpenses(
      EXPENSES,
      { column: customColumnKey('f_qty'), direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(asc.map((e) => e.id)).toEqual(['e2', 'e1', 'e3']);

    const desc = sortExpenses(
      EXPENSES,
      { column: customColumnKey('f_qty'), direction: 'desc' },
      peopleById,
      fieldsById,
    );
    expect(desc.map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);
  });

  it('sorts custom date columns with missing values last', () => {
    const asc = sortExpenses(
      EXPENSES,
      { column: customColumnKey('f_due'), direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(asc.map((e) => e.id)).toEqual(['e3', 'e2', 'e1']);
  });

  it('sorts payer and split labels case-insensitively', () => {
    const byPayer = sortExpenses(
      EXPENSES,
      { column: 'payer', direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(byPayer.map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);

    const bySplit = sortExpenses(
      EXPENSES,
      { column: 'split', direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(bySplit.map((e) => e.id)).toEqual(['e1', 'e3', 'e2']);
  });

  it('preserves input order on ties', () => {
    const tied: Expense[] = [
      { ...EXPENSES[0]!, id: 'a', amount: 100 },
      { ...EXPENSES[1]!, id: 'b', amount: 100 },
      { ...EXPENSES[2]!, id: 'c', amount: 100 },
    ];

    const sorted = sortExpenses(
      tied,
      { column: 'amount', direction: 'asc' },
      peopleById,
      fieldsById,
    );
    expect(sorted.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('formatCustomValue', () => {
  it('formats numbers and treats blank values as null', () => {
    expect(formatCustomValue(1234.5, FIELDS[1]!)).toBe('1,234.5');
    expect(formatCustomValue(null, FIELDS[1]!)).toBeNull();
    expect(formatCustomValue('', FIELDS[0]!)).toBeNull();
    expect(formatCustomValue('  hello  ', FIELDS[0]!)).toBe('hello');
  });
});
