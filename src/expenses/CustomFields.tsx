import { useMemo } from 'react';
import { formatConditionHint } from '../builder/fieldMeta';
import { getVisibleFieldIds } from '../domain/conditions';
import type { CustomField, CustomValue } from '../domain/types';
import { FieldShell } from '../ui/FieldShell';

export interface CustomFieldsProps {
  fields: readonly CustomField[];
  values: Readonly<Record<string, CustomValue | undefined>>;
  errors?: Readonly<Record<string, string | undefined>>;
  onChange: (fieldId: string, value: string) => void;
  idPrefix?: string;
  disabled?: boolean;
}

function toInputValue(value: CustomValue | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

export function CustomFields({
  fields,
  values,
  errors,
  onChange,
  idPrefix = 'custom-field',
  disabled = false,
}: CustomFieldsProps) {
  const visibleIds = useMemo(
    () => getVisibleFieldIds(fields, values),
    [fields, values],
  );

  const visibleFields = fields.filter((field) => visibleIds.has(field.id));

  if (visibleFields.length === 0) return null;

  return (
    <div className="custom-fields">
      {visibleFields.map((field) => {
        const hint = field.condition
          ? formatConditionHint(field.condition, fields)
          : undefined;
        const value = toInputValue(values[field.id]);
        const error = errors?.[field.id];

        return (
          <div key={field.id} className="custom-fields__item">
            <FieldShell
              id={`${idPrefix}-${field.id}`}
              label={field.label}
              required={field.required}
              hint={hint}
              error={error}
            >
              {(control) => {
                if (field.type === 'select') {
                  return (
                    <select
                      {...control}
                      className="control"
                      value={value}
                      disabled={disabled}
                      onChange={(event) => onChange(field.id, event.target.value)}
                    >
                      <option value="">Select an option…</option>
                      {field.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  );
                }

                if (field.type === 'number') {
                  return (
                    <input
                      {...control}
                      type="number"
                      step="any"
                      className="control"
                      value={value}
                      disabled={disabled}
                      onChange={(event) => onChange(field.id, event.target.value)}
                    />
                  );
                }

                if (field.type === 'date') {
                  return (
                    <input
                      {...control}
                      type="date"
                      className="control"
                      value={value}
                      disabled={disabled}
                      onChange={(event) => onChange(field.id, event.target.value)}
                    />
                  );
                }

                return (
                  <input
                    {...control}
                    type="text"
                    className="control"
                    value={value}
                    disabled={disabled}
                    onChange={(event) => onChange(field.id, event.target.value)}
                  />
                );
              }}
            </FieldShell>
          </div>
        );
      })}
    </div>
  );
}
