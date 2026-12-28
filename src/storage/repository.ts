import { createEmptyWorkspace } from '../domain/defaults';
import type { Expense, WorkspaceMeta } from '../domain/types';
import {
  EXPENSES_STORE,
  META_STORE,
  WORKSPACE_KEY,
  readAll,
  readOne,
  runTransaction,
  withDatabase,
} from './db';

export interface LoadedWorkspace {
  meta: WorkspaceMeta | null;
  expenses: Expense[];
}

let writeTail: Promise<void> = Promise.resolve();

function enqueueWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeTail.then(operation);
  writeTail = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function isWorkspaceMeta(value: unknown): value is WorkspaceMeta {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<WorkspaceMeta>;
  return (
    candidate.version === 1 && Array.isArray(candidate.fields) && Array.isArray(candidate.people)
  );
}

export async function loadWorkspace(): Promise<LoadedWorkspace> {
  return withDatabase((database) =>
    runTransaction(
      database,
      [META_STORE, EXPENSES_STORE],
      'readonly',
      async (transaction) => {
        const metaPromise = readOne<unknown>(transaction, META_STORE, WORKSPACE_KEY);
        const expensesPromise = readAll<Expense>(transaction, EXPENSES_STORE);
        const [storedMeta, expenses] = await Promise.all([metaPromise, expensesPromise]);

        if (storedMeta === undefined) return { meta: null, expenses };
        if (!isWorkspaceMeta(storedMeta)) {
          throw new Error('The saved workspace could not be read.');
        }

        return { meta: storedMeta, expenses };
      },
    ),
  );
}

export function saveWorkspace(meta: WorkspaceMeta): Promise<void> {
  return enqueueWrite(() =>
    withDatabase((database) =>
      runTransaction(database, META_STORE, 'readwrite', (transaction) => {
        transaction.objectStore(META_STORE).put(meta, WORKSPACE_KEY);
      }),
    ),
  );
}

export function putExpense(expense: Expense): Promise<void> {
  return enqueueWrite(() =>
    withDatabase((database) =>
      runTransaction(database, EXPENSES_STORE, 'readwrite', (transaction) => {
        transaction.objectStore(EXPENSES_STORE).put(expense);
      }),
    ),
  );
}

export function deleteExpense(expenseId: string): Promise<void> {
  return enqueueWrite(() =>
    withDatabase((database) =>
      runTransaction(database, EXPENSES_STORE, 'readwrite', (transaction) => {
        transaction.objectStore(EXPENSES_STORE).delete(expenseId);
      }),
    ),
  );
}

/**
 * Adds a batch atomically. When `meta` is provided, the workspace record is
 * written in the same transaction, which lets sample loading bootstrap an
 * empty roster without risking expenses without their people.
 */
export function addExpenses(
  expenses: readonly Expense[],
  meta?: WorkspaceMeta,
): Promise<void> {
  return enqueueWrite(() =>
    withDatabase((database) =>
      runTransaction(
        database,
        meta ? [EXPENSES_STORE, META_STORE] : EXPENSES_STORE,
        'readwrite',
        (transaction) => {
          const expenseStore = transaction.objectStore(EXPENSES_STORE);
          for (const expense of expenses) expenseStore.put(expense);

          if (meta) {
            transaction.objectStore(META_STORE).put(meta, WORKSPACE_KEY);
          }
        },
      ),
    ),
  );
}

/** Clears every expense and stores an explicit empty workspace in one transaction. */
export function clearAll(): Promise<void> {
  return enqueueWrite(() =>
    withDatabase((database) =>
      runTransaction(
        database,
        [META_STORE, EXPENSES_STORE],
        'readwrite',
        (transaction) => {
          transaction.objectStore(EXPENSES_STORE).clear();
          transaction
            .objectStore(META_STORE)
            .put(createEmptyWorkspace(), WORKSPACE_KEY);
        },
      ),
    ),
  );
}
