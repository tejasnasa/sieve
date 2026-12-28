import { memo, useDeferredValue, useEffect, useId, useMemo, useState, useTransition } from 'react';
import { formatMoney } from '../domain/money';
import {
  DEFAULT_SORT,
  buildSearchIndex,
  customColumnKey,
  filterExpenses,
  formatCustomValue,
  formatMemberNames,
  getCustomFieldId,
  getSplitLabel,
  sortExpenses,
  toggleSort,
} from '../domain/table';
import type { SortColumn, SortState } from '../domain/table';
import type { CustomField, Expense, Person } from '../domain/types';
import { LogoMark } from '../layout/Logo';
import { Button, IconButton } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CloseIcon,
  PencilIcon,
  SamplesIcon,
  SearchIcon,
  TrashIcon,
} from '../ui/icons';

export interface ExpenseTableProps {
  expenses: readonly Expense[];
  people: readonly Person[];
  fields: readonly CustomField[];
  activeExpenseId: string | null;
  resetSignal: number;
  loadingSamples: boolean;
  clearingAll: boolean;
  hasAnyData: boolean;
  onEditExpense: (expenseId: string) => void;
  onRequestDeleteExpense: (expense: Expense) => void;
  onRequestLoadSamples: () => void;
  onRequestClearAll: () => void;
}

interface BuiltInColumnDef {
  key: Exclude<SortColumn, `custom:${string}`>;
  label: string;
  align?: 'right';
}

const BUILT_IN_COLUMNS: readonly BuiltInColumnDef[] = [
  { key: 'title', label: 'Title' },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'date', label: 'Date' },
  { key: 'payer', label: 'Paid by' },
  { key: 'members', label: 'Members' },
  { key: 'split', label: 'Split' },
];

interface SortHeaderProps {
  column: SortColumn;
  label: string;
  sort: SortState;
  align?: 'right';
  onToggle: (column: SortColumn) => void;
}

function SortHeader({ column, label, sort, align, onToggle }: SortHeaderProps) {
  const active = sort.column === column;
  const ariaSort = active
    ? sort.direction === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={align === 'right' ? 'ledger-table__num' : undefined}
    >
      <button
        type="button"
        className={[
          'ledger-sort-btn',
          active ? 'ledger-sort-btn--active' : '',
          align === 'right' ? 'ledger-sort-btn--right' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={() => onToggle(column)}
      >
        <span>{label}</span>
        {active ? (
          <span className="ledger-sort-btn__icon" aria-hidden="true">
            {sort.direction === 'asc' ? (
              <ArrowUpIcon size={12} />
            ) : (
              <ArrowDownIcon size={12} />
            )}
          </span>
        ) : null}
      </button>
    </th>
  );
}

interface ExpenseRowProps {
  expense: Expense;
  peopleById: ReadonlyMap<string, Person>;
  fields: readonly CustomField[];
  active: boolean;
  onEdit: (expenseId: string) => void;
  onDelete: (expense: Expense) => void;
}

const ExpenseRow = memo(function ExpenseRow({
  expense,
  peopleById,
  fields,
  active,
  onEdit,
  onDelete,
}: ExpenseRowProps) {
  const payerName = peopleById.get(expense.payerId)?.name ?? 'Unknown';
  const membersText = formatMemberNames(expense.memberIds, peopleById);
  const splitLabel = getSplitLabel(expense.split.mode);

  return (
    <tr className={active ? 'ledger-row--active' : undefined}>
      <td className="ledger-table__title" title={expense.title}>
        {expense.title}
      </td>
      <td className="ledger-table__num ledger-table__amount">
        {formatMoney(expense.amount)}
      </td>
      <td className="ledger-table__date">{expense.date}</td>
      <td className="ledger-table__payer" title={payerName}>
        {payerName}
      </td>
      <td className="ledger-table__members" title={membersText}>
        {membersText}
      </td>
      <td className="ledger-table__split">{splitLabel}</td>
      {fields.map((field) => {
        const formatted = formatCustomValue(expense.custom[field.id], field);
        const isNumber = field.type === 'number';
        return (
          <td
            key={field.id}
            className={[
              'ledger-table__custom',
              isNumber ? 'ledger-table__num' : '',
              formatted === null ? 'ledger-table__blank' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            title={formatted ?? undefined}
          >
            {formatted !== null ? formatted : <span aria-label="blank">—</span>}
          </td>
        );
      })}
      <td className="ledger-table__actions">
        <div className="ledger-row-actions">
          <IconButton
            label={`Edit ${expense.title}`}
            icon={<PencilIcon size={15} />}
            onClick={() => onEdit(expense.id)}
          />
          <IconButton
            label={`Delete ${expense.title}`}
            icon={<TrashIcon size={15} />}
            tone="danger"
            onClick={() => onDelete(expense)}
          />
        </div>
      </td>
    </tr>
  );
});

const countFormatter = new Intl.NumberFormat('en-IN');

export const ExpenseTable = memo(function ExpenseTable({
  expenses,
  people,
  fields,
  activeExpenseId,
  resetSignal,
  loadingSamples,
  clearingAll,
  hasAnyData,
  onEditExpense,
  onRequestDeleteExpense,
  onRequestLoadSamples,
  onRequestClearAll,
}: ExpenseTableProps) {
  const searchInputId = useId();
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [isSorting, startTransition] = useTransition();

  useEffect(() => {
    setSearchQuery('');
    setSort(DEFAULT_SORT);
  }, [resetSignal]);

  const peopleById = useMemo(
    () => new Map(people.map((person) => [person.id, person])),
    [people],
  );

  const fieldsById = useMemo(
    () => new Map(fields.map((field) => [field.id, field])),
    [fields],
  );

  useEffect(() => {
    const customFieldId = getCustomFieldId(sort.column);
    if (customFieldId && !fieldsById.has(customFieldId)) {
      setSort(DEFAULT_SORT);
    }
  }, [fieldsById, sort.column]);

  const searchIndex = useMemo(
    () => buildSearchIndex(expenses, people, fields),
    [expenses, people, fields],
  );

  const filtered = useMemo(
    () => filterExpenses(expenses, searchIndex, deferredQuery),
    [expenses, searchIndex, deferredQuery],
  );

  const sorted = useMemo(
    () => sortExpenses(filtered, sort, peopleById, fieldsById),
    [filtered, sort, peopleById, fieldsById],
  );

  const handleToggleSort = (column: SortColumn) => {
    startTransition(() => {
      setSort((current) => toggleSort(current, column));
    });
  };

  const hasQuery = searchQuery.trim().length > 0;
  const totalCount = expenses.length;
  const shownCount = sorted.length;
  const busy = loadingSamples || clearingAll;

  return (
    <div className="ledger">
      <div className="ledger-toolbar">
        <div className="ledger-search">
          <label htmlFor={searchInputId} className="sr-only">
            Search expenses
          </label>
          <span className="ledger-search__icon" aria-hidden="true">
            <SearchIcon size={16} />
          </span>
          <input
            id={searchInputId}
            type="search"
            className="control ledger-search__input"
            value={searchQuery}
            placeholder="Search title, payer, member, amount, or custom field…"
            onChange={(event) => setSearchQuery(event.target.value)}
            disabled={totalCount === 0}
          />
          {hasQuery ? (
            <IconButton
              className="ledger-search__clear"
              label="Clear search"
              icon={<CloseIcon size={14} />}
              onClick={() => setSearchQuery('')}
            />
          ) : null}
        </div>

        <div className="ledger-toolbar__actions">
          <Button
            variant="ghost"
            size="sm"
            iconLeft={<SamplesIcon size={15} />}
            loading={loadingSamples}
            disabled={busy}
            onClick={onRequestLoadSamples}
          >
            Load 10,000 samples
          </Button>
          <Button
            variant="danger"
            size="sm"
            iconLeft={<TrashIcon size={15} />}
            loading={clearingAll}
            disabled={busy || !hasAnyData}
            onClick={onRequestClearAll}
          >
            Clear all data
          </Button>
        </div>
      </div>

      <div className="ledger-meta">
        <p className="ledger-meta__count" aria-live="polite">
          Showing {countFormatter.format(shownCount)} of {countFormatter.format(totalCount)}{' '}
          {totalCount === 1 ? 'expense' : 'expenses'}
        </p>
        {isSorting ? (
          <p className="ledger-meta__status" aria-live="polite">
            Sorting…
          </p>
        ) : null}
      </div>

      {totalCount === 0 ? (
        <EmptyState
          icon={<LogoMark size={30} />}
          title="No expenses to sift yet"
          description="Log an expense above, or load 10,000 sample rows to test search and sorting across the full ledger."
          action={
            <Button
              variant="primary"
              size="sm"
              iconLeft={<SamplesIcon size={15} />}
              loading={loadingSamples}
              disabled={busy}
              onClick={onRequestLoadSamples}
            >
              Load 10,000 samples
            </Button>
          }
        />
      ) : shownCount === 0 ? (
        <EmptyState
          icon={<SearchIcon size={26} />}
          title="No matching expenses"
          description={`No rows match "${searchQuery.trim()}". Try fewer words or clear your search.`}
          action={
            <Button variant="ghost" size="sm" onClick={() => setSearchQuery('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div
          className="ledger-viewport"
          role="region"
          aria-label="Expense ledger table"
          tabIndex={0}
        >
          <table className="ledger-table">
            <thead>
              <tr>
                {BUILT_IN_COLUMNS.map((col) => (
                  <SortHeader
                    key={col.key}
                    column={col.key}
                    label={col.label}
                    align={col.align}
                    sort={sort}
                    onToggle={handleToggleSort}
                  />
                ))}
                {fields.map((field) => (
                  <SortHeader
                    key={field.id}
                    column={customColumnKey(field.id)}
                    label={field.label}
                    align={field.type === 'number' ? 'right' : undefined}
                    sort={sort}
                    onToggle={handleToggleSort}
                  />
                ))}
                <th scope="col" className="ledger-table__actions-head">
                  <span className="ledger-actions-label">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((expense) => (
                <ExpenseRow
                  key={expense.id}
                  expense={expense}
                  peopleById={peopleById}
                  fields={fields}
                  active={activeExpenseId === expense.id}
                  onEdit={onEditExpense}
                  onDelete={onRequestDeleteExpense}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
});
