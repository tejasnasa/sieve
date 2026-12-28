import { isIsoDateString } from './schema';
import type { CustomField, CustomValue, FieldCondition } from './types';

export type ConditionValues = Readonly<Record<string, CustomValue | undefined>>;

function isBlank(value: CustomValue | undefined): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

function asFiniteNumber(value: CustomValue | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Compares a controller's current value with a condition. An unanswered
 * controller matches neither `is` nor `is-not`, so dependent fields do not
 * appear before the controller has a real value.
 */
export function conditionMatches(
  condition: FieldCondition,
  controller: CustomField,
  controllerValue: CustomValue | undefined,
): boolean {
  if (isBlank(controllerValue)) return false;

  let equal: boolean;

  switch (controller.type) {
    case 'select':
      equal = typeof controllerValue === 'string' && controllerValue === condition.value;
      break;
    case 'text': {
      if (typeof controllerValue !== 'string') {
        equal = false;
      } else {
        equal =
          controllerValue.trim().toLowerCase() === condition.value.trim().toLowerCase();
      }
      break;
    }
    case 'date':
      if (!isIsoDateString(condition.value)) return false;
      equal = typeof controllerValue === 'string' && controllerValue === condition.value;
      break;
    case 'number': {
      const actual = asFiniteNumber(controllerValue);
      const target = asFiniteNumber(condition.value);
      if (actual === null || target === null) return false;
      equal = actual === target;
      break;
    }
    default:
      return false;
  }

  if (condition.operator === 'is') return equal;
  if (condition.operator === 'is-not') return !equal;
  return false;
}

/**
 * Evaluates a field's visibility, including the visibility of its controller.
 * Memo and visiting are injectable so a whole form can share one evaluation.
 */
export function isFieldVisible(
  field: CustomField,
  fieldsById: ReadonlyMap<string, CustomField>,
  values: ConditionValues,
  memo: Map<string, boolean> = new Map(),
  visiting: Set<string> = new Set(),
): boolean {
  const cached = memo.get(field.id);
  if (cached !== undefined) return cached;

  if (visiting.has(field.id)) return false;

  const condition = field.condition;
  if (!condition) {
    memo.set(field.id, true);
    return true;
  }

  if (condition.operator !== 'is' && condition.operator !== 'is-not') {
    memo.set(field.id, true);
    return true;
  }

  const controller = fieldsById.get(condition.fieldId);
  if (!controller) {
    memo.set(field.id, true);
    return true;
  }

  visiting.add(field.id);
  const controllerVisible = isFieldVisible(controller, fieldsById, values, memo, visiting);
  visiting.delete(field.id);

  const visible =
    controllerVisible && conditionMatches(condition, controller, values[controller.id]);
  memo.set(field.id, visible);
  return visible;
}

function buildFieldsById(fields: readonly CustomField[]): Map<string, CustomField> {
  return new Map(fields.map((field) => [field.id, field]));
}

/** Direct fields whose condition points at the given controller. */
export function getDependentFields(
  fields: readonly CustomField[],
  fieldId: string,
): CustomField[] {
  return fields.filter((field) => field.condition?.fieldId === fieldId);
}

/**
 * Controllers that would not create a cycle for `fieldId`.
 * For a new field (no id passed), every existing field is eligible.
 */
export function getControllerCandidates(
  fields: readonly CustomField[],
  fieldId?: string,
): CustomField[] {
  if (fieldId === undefined) return [...fields];

  const dependents = new Map<string, string[]>();
  for (const field of fields) {
    const controllerId = field.condition?.fieldId;
    if (!controllerId) continue;
    const existing = dependents.get(controllerId);
    if (existing) existing.push(field.id);
    else dependents.set(controllerId, [field.id]);
  }

  const excluded = new Set<string>([fieldId]);
  const queue = [fieldId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) continue;

    for (const dependentId of dependents.get(current) ?? []) {
      if (excluded.has(dependentId)) continue;
      excluded.add(dependentId);
      queue.push(dependentId);
    }
  }

  return fields.filter((field) => !excluded.has(field.id));
}

/** True when pointing `fieldId` at `controllerId` would close a dependency loop. */
export function wouldCreateCycle(
  fields: readonly CustomField[],
  fieldId: string,
  controllerId: string,
): boolean {
  if (fieldId === controllerId) return true;

  const fieldsById = buildFieldsById(fields);
  const visited = new Set<string>();
  let currentId: string | undefined = controllerId;

  while (currentId !== undefined) {
    if (currentId === fieldId) return true;
    if (visited.has(currentId)) return false;
    visited.add(currentId);

    const current = fieldsById.get(currentId);
    if (!current) return false;
    currentId = current.condition?.fieldId;
  }

  return false;
}

export interface RemoveFieldResult {
  fields: CustomField[];
  clearedConditions: number;
}

/** Removes a field and makes every condition pointing at it unconditional. */
export function removeField(
  fields: readonly CustomField[],
  fieldId: string,
): RemoveFieldResult {
  const next: CustomField[] = [];
  let clearedConditions = 0;

  for (const field of fields) {
    if (field.id === fieldId) continue;

    if (field.condition?.fieldId === fieldId) {
      clearedConditions += 1;
      next.push({ ...field, condition: null });
    } else {
      next.push(field);
    }
  }

  return { fields: next, clearedConditions };
}

/**
 * Convenience for forms: evaluate visibility for each field in order.
 * One memo is shared so each field is resolved once.
 */
export function getVisibleFieldIds(
  fields: readonly CustomField[],
  values: ConditionValues,
): Set<string> {
  const fieldsById = buildFieldsById(fields);
  const memo = new Map<string, boolean>();
  const visible = new Set<string>();

  for (const field of fields) {
    if (isFieldVisible(field, fieldsById, values, memo)) visible.add(field.id);
  }

  return visible;
}
