import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createDefaultPeople,
  createFirstRunWorkspace,
  WORKSPACE_VERSION,
} from '../domain/defaults';
import { createId } from '../domain/ids';
import { generateSampleExpenses } from '../domain/samples';
import type { CustomField, Expense, Person, WorkspaceMeta } from '../domain/types';
import type { FieldErrors } from '../domain/validate';
import {
  addExpenses as storeExpenses,
  clearAll as clearStoredData,
  deleteExpense as deleteStoredExpense,
  loadWorkspace,
  putExpense as storeExpense,
  saveWorkspace,
} from '../storage/repository';
import type { LedgerData } from './ledgerMutations';
import {
  addPersonToData,
  deleteFieldFromData,
  moveFieldInData,
  removeExpenseFromData,
  removePersonFromData,
  renamePersonInData,
  upsertExpenseInData,
  upsertFieldInData,
} from './ledgerMutations';

export type LedgerStatus = 'loading' | 'ready';

export interface LedgerState {
  status: LedgerStatus;
  fields: CustomField[];
  people: Person[];
  expenses: Expense[];
  storageError: string | null;
}

export type PersonActionResult = { ok: true; person: Person } | { ok: false; error: string };
export type SimpleActionResult = { ok: true } | { ok: false; error: string };
export type SaveFieldResult =
  | { ok: true; field: CustomField }
  | { ok: false; errors: FieldErrors; error?: string };

export const DEFAULT_SAMPLE_COUNT = 10_000;

export interface LoadSamplesResult {
  added: number;
  createdRoster: boolean;
}

export interface Ledger extends LedgerState {
  addPerson: (name: string) => PersonActionResult;
  renamePerson: (personId: string, name: string) => SimpleActionResult;
  removePerson: (personId: string) => SimpleActionResult;
  saveField: (field: CustomField) => SaveFieldResult;
  deleteField: (
    fieldId: string,
  ) => { field: CustomField; clearedConditions: number } | null;
  moveField: (fieldId: string, direction: 'up' | 'down') => boolean;
  saveExpense: (expense: Expense) => void;
  removeExpense: (expenseId: string) => boolean;
  loadSamples: (count?: number) => Promise<LoadSamplesResult>;
  clearAll: () => Promise<void>;
  dismissStorageError: () => void;
}

const LOAD_ERROR =
  'Local storage could not be opened. Changes will last only until this tab closes.';

const WRITE_ERROR =
  'Changes could not be saved in this browser. Check storage permissions or free space, then reload.';

const INITIAL_STATE: LedgerState = {
  status: 'loading',
  fields: [],
  people: [],
  expenses: [],
  storageError: null,
};

function metaFrom(state: LedgerState): WorkspaceMeta {
  return {
    version: WORKSPACE_VERSION,
    fields: state.fields,
    people: state.people,
  };
}

function withData(state: LedgerState, data: LedgerData): LedgerState {
  return {
    ...state,
    fields: data.fields,
    people: data.people,
    expenses: data.expenses,
  };
}

export function useLedger(): Ledger {
  const [state, setState] = useState<LedgerState>(INITIAL_STATE);
  const stateRef = useRef<LedgerState>(INITIAL_STATE);

  const commit = useCallback((next: LedgerState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const update = useCallback(
    (updater: (previous: LedgerState) => LedgerState) => {
      commit(updater(stateRef.current));
    },
    [commit],
  );

  const setStorageError = useCallback(
    (message: string | null) => {
      update((previous) =>
        previous.storageError === message ? previous : { ...previous, storageError: message },
      );
    },
    [update],
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const loaded = await loadWorkspace();
        if (cancelled) return;

        const meta = loaded.meta ?? createFirstRunWorkspace();
        commit({
          status: 'ready',
          fields: meta.fields,
          people: meta.people,
          expenses: loaded.expenses,
          storageError: null,
        });
      } catch {
        if (cancelled) return;

        const fallback = createFirstRunWorkspace();
        commit({
          status: 'ready',
          fields: fallback.fields,
          people: fallback.people,
          expenses: [],
          storageError: LOAD_ERROR,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [commit]);

  const reportWriteFailure = useCallback(() => {
    setStorageError(WRITE_ERROR);
  }, [setStorageError]);

  const persistMeta = useCallback(
    (next: LedgerState) => {
      void saveWorkspace(metaFrom(next)).catch(reportWriteFailure);
    },
    [reportWriteFailure],
  );

  const addPerson = useCallback(
    (name: string): PersonActionResult => {
      const current = stateRef.current;
      if (current.status !== 'ready') {
        return { ok: false, error: 'The ledger is still loading.' };
      }

      const result = addPersonToData(current, createId('person'), name);
      if ('error' in result) return { ok: false, error: result.error };

      const next = withData(current, result.data);
      commit(next);
      persistMeta(next);
      return { ok: true, person: result.person };
    },
    [commit, persistMeta],
  );

  const renamePerson = useCallback(
    (personId: string, name: string): SimpleActionResult => {
      const current = stateRef.current;
      if (current.status !== 'ready') {
        return { ok: false, error: 'The ledger is still loading.' };
      }

      const result = renamePersonInData(current, personId, name);
      if ('error' in result) return { ok: false, error: result.error };

      const next = withData(current, result.data);
      commit(next);
      persistMeta(next);
      return { ok: true };
    },
    [commit, persistMeta],
  );

  const removePerson = useCallback(
    (personId: string): SimpleActionResult => {
      const current = stateRef.current;
      if (current.status !== 'ready') {
        return { ok: false, error: 'The ledger is still loading.' };
      }

      const result = removePersonFromData(current, personId);
      if ('error' in result) return { ok: false, error: result.error };

      const next = withData(current, result.data);
      commit(next);
      persistMeta(next);
      return { ok: true };
    },
    [commit, persistMeta],
  );

  const saveField = useCallback(
    (candidate: CustomField): SaveFieldResult => {
      const current = stateRef.current;
      if (current.status !== 'ready') {
        return { ok: false, errors: {}, error: 'The ledger is still loading.' };
      }

      const result = upsertFieldInData(current, candidate);
      if ('errors' in result) return { ok: false, errors: result.errors };

      const next = withData(current, result.data);
      commit(next);
      persistMeta(next);
      return { ok: true, field: result.field };
    },
    [commit, persistMeta],
  );

  const deleteField = useCallback(
    (fieldId: string): { field: CustomField; clearedConditions: number } | null => {
      const current = stateRef.current;
      if (current.status !== 'ready') return null;

      const result = deleteFieldFromData(current, fieldId);
      if (!result) return null;

      const next = withData(current, result.data);
      commit(next);
      persistMeta(next);
      return { field: result.field, clearedConditions: result.clearedConditions };
    },
    [commit, persistMeta],
  );

  const moveField = useCallback(
    (fieldId: string, direction: 'up' | 'down'): boolean => {
      const current = stateRef.current;
      if (current.status !== 'ready') return false;

      const result = moveFieldInData(current, fieldId, direction);
      if (!result) return false;

      const next = withData(current, result.data);
      commit(next);
      persistMeta(next);
      return true;
    },
    [commit, persistMeta],
  );

  const saveExpense = useCallback(
    (expense: Expense) => {
      const current = stateRef.current;
      if (current.status !== 'ready') return;

      const result = upsertExpenseInData(current, expense);
      commit(withData(current, result.data));
      void storeExpense(expense).catch(reportWriteFailure);
    },
    [commit, reportWriteFailure],
  );

  const removeExpense = useCallback(
    (expenseId: string): boolean => {
      const current = stateRef.current;
      if (current.status !== 'ready') return false;

      const result = removeExpenseFromData(current, expenseId);
      if (!result) return false;

      commit(withData(current, result.data));
      void deleteStoredExpense(expenseId).catch(reportWriteFailure);
      return true;
    },
    [commit, reportWriteFailure],
  );

  const loadSamples = useCallback(
    async (count = DEFAULT_SAMPLE_COUNT): Promise<LoadSamplesResult> => {
      const current = stateRef.current;
      if (current.status !== 'ready') {
        throw new Error('The ledger is still loading.');
      }

      const createdRoster = current.people.length === 0;
      const people = createdRoster ? createDefaultPeople() : current.people;
      const samples = generateSampleExpenses({
        count,
        seed: 1337,
        people,
        fields: current.fields,
        now: Date.now(),
      });

      const metaToSave: WorkspaceMeta | undefined = createdRoster
        ? {
            version: WORKSPACE_VERSION,
            fields: current.fields,
            people,
          }
        : undefined;

      try {
        await storeExpenses(samples, metaToSave);
      } catch (error) {
        setStorageError(WRITE_ERROR);
        throw error;
      }

      const latest = stateRef.current;
      commit({
        ...latest,
        people: createdRoster ? people : latest.people,
        expenses: [...latest.expenses, ...samples],
        storageError: null,
      });

      return { added: samples.length, createdRoster };
    },
    [commit, setStorageError],
  );

  const clearAll = useCallback(async (): Promise<void> => {
    if (stateRef.current.status !== 'ready') {
      throw new Error('The ledger is still loading.');
    }

    try {
      await clearStoredData();
    } catch (error) {
      setStorageError(WRITE_ERROR);
      throw error;
    }

    const current = stateRef.current;
    commit({
      ...current,
      fields: [],
      people: [],
      expenses: [],
      storageError: null,
    });
  }, [commit, setStorageError]);

  const dismissStorageError = useCallback(() => {
    setStorageError(null);
  }, [setStorageError]);

  return {
    ...state,
    addPerson,
    renamePerson,
    removePerson,
    saveField,
    deleteField,
    moveField,
    saveExpense,
    removeExpense,
    loadSamples,
    clearAll,
    dismissStorageError,
  };
}
