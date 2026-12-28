import type { CustomField, FieldCondition, FieldType } from '../domain/types';

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  select: 'Dropdown',
};

export function formatConditionSentence(
  condition: FieldCondition,
  fields: readonly CustomField[],
): string {
  const controller = fields.find((field) => field.id === condition.fieldId);
  if (!controller) return 'Condition references a missing field';
  const verb = condition.operator === 'is' ? 'is' : 'is not';
  return `Show when ${controller.label} ${verb} ${condition.value}`;
}

export function formatConditionHint(
  condition: FieldCondition,
  fields: readonly CustomField[],
): string | undefined {
  const controller = fields.find((field) => field.id === condition.fieldId);
  if (!controller) return undefined;
  const verb = condition.operator === 'is' ? 'is' : 'is not';
  return `Shown because ${controller.label} ${verb} ${condition.value}.`;
}
