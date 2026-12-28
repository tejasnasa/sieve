export const DB_NAME = 'sieve';
export const DB_VERSION = 1;
export const META_STORE = 'meta';
export const EXPENSES_STORE = 'expenses';
export const WORKSPACE_KEY = 'workspace';

export type StoreName = typeof META_STORE | typeof EXPENSES_STORE;

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let settled = false;

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(META_STORE)) {
        database.createObjectStore(META_STORE);
      }
      if (!database.objectStoreNames.contains(EXPENSES_STORE)) {
        database.createObjectStore(EXPENSES_STORE, { keyPath: 'id' });
      }
    };

    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          'The local database is blocked by another tab. Close other Sieve tabs and reload.',
        ),
      );
    };

    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(request.error ?? new Error('Could not open the local database.'));
    };

    request.onsuccess = () => {
      const database = request.result;

      if (settled) {
        database.close();
        return;
      }

      settled = true;
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

export async function withDatabase<T>(
  operation: (database: IDBDatabase) => Promise<T>,
): Promise<T> {
  const database = await openDb();
  try {
    return await operation(database);
  } finally {
    database.close();
  }
}

/**
 * Runs an operation inside an IndexedDB transaction and resolves only after
 * both the operation and the transaction have completed. Errors reject and
 * abort the transaction when it is still active.
 */
export function runTransaction<T>(
  database: IDBDatabase,
  storeNames: StoreName | StoreName[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let transaction: IDBTransaction;

    try {
      transaction = database.transaction(storeNames, mode);
    } catch (error) {
      reject(error);
      return;
    }

    let settled = false;
    let operationDone = false;
    let operationError: unknown;
    let result: T;

    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    transaction.oncomplete = () => {
      if (settled) return;

      if (operationError !== undefined) {
        settled = true;
        reject(operationError);
        return;
      }

      if (!operationDone) {
        settled = true;
        reject(new Error('The database transaction finished before its work completed.'));
        return;
      }

      settled = true;
      resolve(result);
    };

    transaction.onerror = () => {
      if (operationError === undefined) {
        operationError = transaction.error ?? new Error('The database transaction failed.');
      }
    };

    transaction.onabort = () => {
      fail(
        operationError ??
          transaction.error ??
          new Error('The database transaction was aborted.'),
      );
    };

    Promise.resolve()
      .then(() => operation(transaction))
      .then(
        (value) => {
          result = value;
          operationDone = true;
        },
        (error: unknown) => {
          operationError = error;
          try {
            transaction.abort();
          } catch {
            fail(error);
          }
        },
      );
  });
}

export function readAll<T>(transaction: IDBTransaction, storeName: StoreName): Promise<T[]> {
  return requestToPromise(
    transaction.objectStore(storeName).getAll() as IDBRequest<T[]>,
  );
}

export function readOne<T>(
  transaction: IDBTransaction,
  storeName: StoreName,
  key: IDBValidKey,
): Promise<T | undefined> {
  return requestToPromise(
    transaction.objectStore(storeName).get(key) as IDBRequest<T | undefined>,
  );
}
