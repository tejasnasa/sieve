import { createSplit } from '../domain/split';
import type { CustomField, Expense, Person, Shares } from '../domain/types';

export function person(id: string, name = id.toUpperCase()): Person {
  return { id, name };
}

export function field(
  overrides: Partial<CustomField> & Pick<CustomField, 'id' | 'label'>,
): CustomField {
  return {
    type: 'text',
    required: false,
    options: [],
    condition: null,
    ...overrides,
  };
}

export function expense(
  id: string,
  payerId: string,
  shares: Shares,
  date = '2026-01-01',
  createdAt = 0,
): Expense {
  const memberIds = Object.keys(shares);
  const amount = Object.values(shares).reduce((sum, value) => sum + value, 0);
  const result = createSplit(amount, memberIds, 'exact', shares);
  if ('error' in result) throw new Error(result.error);

  return {
    id,
    title: `Expense ${id}`,
    amount,
    date,
    payerId,
    memberIds,
    split: result.split,
    custom: {},
    createdAt,
  };
}
