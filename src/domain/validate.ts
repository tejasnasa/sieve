import { wouldCreateCycle } from './conditions';
import { isFieldType, isIsoDateString } from './schema';
import type { CustomField } from './types';

export interface FieldErrors {
  label?: string;
  type?: string;
  options?: string;
  condition?: string;
}

export interface FieldValidationResult {
  valid: boolean;
  errors: FieldErrors;
}

function validateConditionValue(
  controller: CustomField,
  condition: NonNullable<CustomField['condition']>,
): string | null {
  const value = condition.value;

  switch (controller.type) {
    case 'select':
      return controller.options.includes(value)
        ? null
        : `"${controller.label}" has no option "${value}". Update the condition first.`;
    case 'number':
      return value.trim() !== '' && Number.isFinite(Number(value.trim()))
        ? null
        : 'Enter a number for the condition value.';
    case 'date':
      return isIsoDateString(value) ? null : 'Enter a valid date for the condition value.';
    case 'text':
      return value.trim() !== '' ? null : 'Enter a value for the condition.';
    default:
      return 'Choose a valid controller field.';
  }
}

/**
 * Validates a new or edited field. `otherFields` must exclude the candidate's
 * previous version so lookups, duplicate checks, and cycle checks see the
 * schema as it will exist after saving.
 */
export function validateField(
  otherFields: readonly CustomField[],
  candidate: CustomField,
): FieldValidationResult {
  const errors: FieldErrors = {};
  const label = candidate.label.trim();

  if (label.length === 0) {
    errors.label = 'Enter a field label.';
  } else if (
    otherFields.some((field) => field.label.trim().toLowerCase() === label.toLowerCase())
  ) {
    errors.label = `A field named "${label}" already exists.`;
  }

  if (!isFieldType(candidate.type)) {
    errors.type = 'Choose a valid field type.';
  }

  if (candidate.type === 'select') {
    const options = candidate.options.map((option) => option.trim());

    if (options.length === 0) {
      errors.options = 'Add at least one option.';
    } else if (options.some((option) => option.length === 0)) {
      errors.options = 'Options cannot be blank.';
    } else {
      const seen = new Set<string>();
      const duplicate = options.some((option) => {
        const key = option.toLowerCase();
        if (seen.has(key)) return true;
        seen.add(key);
        return false;
      });
      if (duplicate) errors.options = 'Options must be unique.';
    }

    if (!errors.options) {
      const optionSet = new Set(options);
      const broken = otherFields.find(
        (field) =>
          field.condition?.fieldId === candidate.id &&
          !optionSet.has(field.condition.value),
      );

      if (broken?.condition) {
        errors.options = `${broken.label} depends on the option "${broken.condition.value}". Update its condition first.`;
      }
    }
  } else if (candidate.options.length > 0) {
    errors.options = 'Only dropdown fields can have options.';
  }

  const condition = candidate.condition;
  if (condition) {
    if (condition.operator !== 'is' && condition.operator !== 'is-not') {
      errors.condition = 'Choose a valid condition operator.';
    } else if (condition.fieldId.length === 0) {
      errors.condition = 'Choose a field for the condition.';
    } else if (condition.fieldId === candidate.id) {
      errors.condition = 'A field cannot depend on itself.';
    } else {
      const controller = otherFields.find((field) => field.id === condition.fieldId);

      if (!controller) {
        errors.condition = 'Choose an existing custom field for the condition.';
      } else if (wouldCreateCycle(otherFields, candidate.id, controller.id)) {
        errors.condition = 'This would make the condition depend on itself.';
      } else {
        const valueError = validateConditionValue(controller, condition);
        if (valueError) errors.condition = valueError;
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
