import { formatMoney, formatNumber } from './money';
import type { CustomField, CustomValue, Expense, Person, SplitMode } from './types';

export type SortDirection = 'asc' | 'desc';

export type BuiltInSortColumn =
  | 'title'
  | 'amount'
  | 'date'
  | 'payer'
  | 'members'
  | 'split';

export type CustomSortColumn = `custom:${string}`;
export type SortColumn = BuiltInSortColumn | CustomSortColumn;

export interface SortState {
  column: SortColumn;
  direction: SortDirection;
}

export const DEFAULT_SORT: SortState = {
  column: 'date',
  direction: 'desc',
};

const SPLIT_LABELS: Record<SplitMode, string> = {
  equal: 'Equal',
  percentage: 'Percentage',
  exact: 'Exact',
};

const textCollator = new Intl.Collator(undefined, {
  sensitivity: 'base',
  numeric: true,
});

export function getSplitLabel(mode: SplitMode): string {
  return SPLIT_LABELS[mode];
}

export function customColumnKey(fieldId: string): CustomSortColumn {
  return `custom:${fieldId}`;
}

export function isCustomSortColumn(column: SortColumn): column is CustomSortColumn {
  return column.startsWith('custom:');
}

export function getCustomFieldId(column: SortColumn): string | null {
  return isCustomSortColumn(column) ? column.slice('custom:'.length) : null;
}

/**
 * Clicking a new column sorts ascending; clicking the active column flips
 * direction. There is no unsorted state.
 */
export function toggleSort(current: SortState, column: SortColumn): SortState {
  if (current.column === column) {
    return {
      column,
      direction: current.direction === 'asc' ? 'desc' : 'asc',
    };
  }
  return { column, direction: 'asc' };
}

export function formatCustomValue(
  value: CustomValue | undefined,
  field: CustomField,
): string | null {
  if (value === null || value === undefined) return null;

  if (field.type === 'number') {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? formatNumber(value) : null;
    }
    const trimmed = value.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? formatNumber(parsed) : null;
  }

  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

export function formatMemberNames(
  memberIds: readonly string[],
  peopleById: ReadonlyMap<string, Person>,
): string {
  return memberIds.map((id) => peopleById.get(id)?.name ?? 'Unknown').join(', ');
}

function plainAmount(minor: number): string {
  return (minor / 100).toFixed(2);
}

/**
 * Builds a single lowercased search string per expense so keystroke filtering
 * stays cheap even with 10,000 rows.
 */
export function buildSearchIndex(
  expenses: readonly Expense[],
  people: readonly Person[],
  fields: readonly CustomField[],
): Map<string, string> {
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const index = new Map<string, string>();

  for (const expense of expenses) {
    const payerName = peopleById.get(expense.payerId)?.name ?? '';
    const memberNames = expense.memberIds
      .map((id) => peopleById.get(id)?.name ?? '')
      .join(' ');

    const parts: string[] = [
      expense.title,
      payerName,
      memberNames,
      getSplitLabel(expense.split.mode),
      formatMoney(expense.amount),
      plainAmount(expense.amount),
      expense.date,
    ];

    for (const field of fields) {
      const value = expense.custom[field.id];
      if (value !== null && value !== undefined) {
        parts.push(String(value));
      }
    }

    index.set(expense.id, parts.join(' ').toLowerCase());
  }

  return index;
}

export function parseSearchTokens(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) return [];
  return normalized.split(/\s+/);
}

export function matchesSearch(searchText: string, tokens: readonly string[]): boolean {
  for (const token of tokens) {
    if (!searchText.includes(token)) return false;
  }
  return true;
}

export function filterExpenses(
  expenses: readonly Expense[],
  searchIndex: ReadonlyMap<string, string>,
  query: string,
): Expense[] {
  const tokens = parseSearchTokens(query);
  if (tokens.length === 0) return [...expenses];

  const matched: Expense[] = [];
  for (const expense of expenses) {
    const text = searchIndex.get(expense.id) ?? '';
    if (matchesSearch(text, tokens)) {
      matched.push(expense);
    }
  }
  return matched;
}

function readSortCustomValue(
  expense: Expense,
  field: CustomField,
): string | number | null {
  const raw = expense.custom[field.id];
  if (raw === null || raw === undefined) return null;

  if (field.type === 'number') {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const trimmed = raw.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }

  const text = String(raw).trim();
  return text.length > 0 ? text : null;
}

/**
 * Stable, type-aware sort over the provided expenses. Empty or missing custom
 * values always sort last regardless of direction.
 */
export function sortExpenses(
  expenses: readonly Expense[],
  sort: SortState,
  peopleById: ReadonlyMap<string, Person>,
  fieldsById: ReadonlyMap<string, CustomField>,
): Expense[] {
  if (expenses.length <= 1) return [...expenses];

  const factor = sort.direction === 'asc' ? 1 : -1;
  const customFieldId = getCustomFieldId(sort.column);
  const customField = customFieldId ? fieldsById.get(customFieldId) ?? null : null;

  if (customFieldId && !customField) {
    return [...expenses];
  }

  const entries = expenses.map((expense, index) => {
    let key: string | number | null;

    if (customField) {
      key = readSortCustomValue(expense, customField);
    } else {
      switch (sort.column) {
        case 'title':
          key = expense.title;
          break;
        case 'amount':
          key = expense.amount;
          break;
        case 'date':
          key = expense.date;
          break;
        case 'payer':
          key = peopleById.get(expense.payerId)?.name ?? '';
          break;
        case 'members':
          key = formatMemberNames(expense.memberIds, peopleById);
          break;
        case 'split':
          key = getSplitLabel(expense.split.mode);
          break;
        default:
          key = '';
      }
    }

    return { expense, index, key };
  });

  const isNumeric = sort.column === 'amount' || customField?.type === 'number';
  const isDate = sort.column === 'date' || customField?.type === 'date';

  entries.sort((a, b) => {
    const aEmpty = a.key === null || a.key === '';
    const bEmpty = b.key === null || b.key === '';

    if (aEmpty && bEmpty) return a.index - b.index;
    if (aEmpty) return 1;
    if (bEmpty) return -1;

    let comparison = 0;

    if (isNumeric) {
      comparison = (a.key as number) - (b.key as number);
    } else if (isDate) {
      comparison = (a.key as string) < (b.key as string) ? -1 : (a.key as string) > (b.key as string) ? 1 : 0;
    } else {
      comparison = textCollator.compare(a.key as string, b.key as string);
    }

    if (comparison !== 0) return comparison * factor;
    return a.index - b.index;
  });

  return entries.map((entry) => entry.expense);
}
