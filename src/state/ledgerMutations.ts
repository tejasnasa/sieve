import { removeField } from '../domain/conditions';
import { normalizeField } from '../domain/schema';
import type { CustomField, Expense, Person } from '../domain/types';
import { validateField } from '../domain/validate';
import type { FieldErrors } from '../domain/validate';

export interface LedgerData {
  fields: CustomField[];
  people: Person[];
  expenses: Expense[];
}

export type PersonDataResult = { data: LedgerData; person: Person } | { error: string };
export type DataResult = { data: LedgerData } | { error: string };
export type FieldDataResult = { data: LedgerData; field: CustomField } | { errors: FieldErrors };
export type FieldDeleteResult = {
  data: LedgerData;
  field: CustomField;
  clearedConditions: number;
} | null;
export type ExpenseUpsertResult = { data: LedgerData; created: boolean };

export const MAX_PERSON_NAME_LENGTH = 60;

function readPersonName(rawName: string): { name: string } | { error: string } {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (name.length === 0) return { error: 'Enter a name.' };
  if (name.length > MAX_PERSON_NAME_LENGTH) {
    return { error: `Keep names to ${MAX_PERSON_NAME_LENGTH} characters or fewer.` };
  }
  return { name };
}

function validatePersonName(
  people: readonly Person[],
  rawName: string,
  excludePersonId?: string,
): { name: string } | { error: string } {
  const read = readPersonName(rawName);
  if ('error' in read) return read;

  const key = read.name.toLowerCase();
  const duplicate = people.some(
    (person) => person.id !== excludePersonId && person.name.toLowerCase() === key,
  );

  return duplicate ? { error: `A person named "${read.name}" already exists.` } : read;
}

export function countPersonReferences(
  expenses: readonly Expense[],
  personId: string,
): number {
  let count = 0;

  for (const expense of expenses) {
    const inShares = Object.prototype.hasOwnProperty.call(expense.split.shares, personId);
    if (expense.payerId === personId || expense.memberIds.includes(personId) || inShares) {
      count += 1;
    }
  }

  return count;
}

export function addPersonToData(
  data: LedgerData,
  personId: string,
  rawName: string,
): PersonDataResult {
  const validated = validatePersonName(data.people, rawName);
  if ('error' in validated) return validated;

  const person: Person = { id: personId, name: validated.name };
  return {
    data: { ...data, people: [...data.people, person] },
    person,
  };
}

export function renamePersonInData(
  data: LedgerData,
  personId: string,
  rawName: string,
): PersonDataResult {
  const existing = data.people.find((person) => person.id === personId);
  if (!existing) return { error: 'That person no longer exists.' };

  const validated = validatePersonName(data.people, rawName, personId);
  if ('error' in validated) return validated;

  const person: Person = { ...existing, name: validated.name };
  return {
    data: {
      ...data,
      people: data.people.map((item) => (item.id === personId ? person : item)),
    },
    person,
  };
}

export function removePersonFromData(data: LedgerData, personId: string): DataResult {
  const existing = data.people.find((person) => person.id === personId);
  if (!existing) return { error: 'That person no longer exists.' };

  const references = countPersonReferences(data.expenses, personId);
  if (references > 0) {
    const noun = references === 1 ? 'expense' : 'expenses';
    return {
      error: `${existing.name} is used by ${references} ${noun}. Rename them instead, or remove those expenses first.`,
    };
  }

  return {
    data: { ...data, people: data.people.filter((person) => person.id !== personId) },
  };
}

export function upsertFieldInData(data: LedgerData, candidate: CustomField): FieldDataResult {
  const field = normalizeField(candidate);
  const existing = data.fields.find((item) => item.id === field.id);

  if (existing && existing.type !== field.type) {
    return { errors: { type: 'A field type cannot be changed after creation.' } };
  }

  const others = data.fields.filter((item) => item.id !== field.id);
  const validation = validateField(others, field);
  if (!validation.valid) return { errors: validation.errors };

  const fields = existing
    ? data.fields.map((item) => (item.id === field.id ? field : item))
    : [...data.fields, field];

  return { data: { ...data, fields }, field };
}

export function deleteFieldFromData(
  data: LedgerData,
  fieldId: string,
): FieldDeleteResult {
  const field = data.fields.find((item) => item.id === fieldId);
  if (!field) return null;

  const result = removeField(data.fields, fieldId);
  return {
    data: { ...data, fields: result.fields },
    field,
    clearedConditions: result.clearedConditions,
  };
}

export function moveFieldInData(
  data: LedgerData,
  fieldId: string,
  direction: 'up' | 'down',
): { data: LedgerData } | null {
  const index = data.fields.findIndex((field) => field.id === fieldId);
  if (index < 0) return null;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= data.fields.length) return null;

  const fields = [...data.fields];
  const moving = fields[index];
  const displaced = fields[targetIndex];
  if (!moving || !displaced) return null;

  fields[index] = displaced;
  fields[targetIndex] = moving;

  return { data: { ...data, fields } };
}

export function upsertExpenseInData(data: LedgerData, expense: Expense): ExpenseUpsertResult {
  const exists = data.expenses.some((item) => item.id === expense.id);
  const expenses = exists
    ? data.expenses.map((item) => (item.id === expense.id ? expense : item))
    : [...data.expenses, expense];

  return { data: { ...data, expenses }, created: !exists };
}

export function removeExpenseFromData(
  data: LedgerData,
  expenseId: string,
): { data: LedgerData } | null {
  if (!data.expenses.some((expense) => expense.id === expenseId)) return null;

  return {
    data: {
      ...data,
      expenses: data.expenses.filter((expense) => expense.id !== expenseId),
    },
  };
}
