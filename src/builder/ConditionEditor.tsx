import { useId } from 'react';
import { getControllerCandidates } from '../domain/conditions';
import type { ConditionOperator, CustomField, FieldCondition } from '../domain/types';

export interface ConditionEditorProps {
  fields: readonly CustomField[];
  currentFieldId?: string;
  value: FieldCondition | null;
  error?: string;
  onChange: (next: FieldCondition | null) => void;
}

export function ConditionEditor({
  fields,
  currentFieldId,
  value,
  error,
  onChange,
}: ConditionEditorProps) {
  const toggleId = useId();
  const controllerId = useId();
  const operatorId = useId();
  const valueId = useId();
  const errorId = useId();

  const candidates = getControllerCandidates(fields, currentFieldId);
  const enabled = value !== null;
  const selectedController = value
    ? candidates.find((field) => field.id === value.fieldId) ?? null
    : null;

  const handleToggle = (checked: boolean) => {
    if (!checked) {
      onChange(null);
      return;
    }

    const first = candidates[0];
    if (!first) return;

    onChange({
      fieldId: first.id,
      operator: 'is',
      value: first.type === 'select' ? (first.options[0] ?? '') : '',
    });
  };

  const handleControllerChange = (nextControllerId: string) => {
    const controller = candidates.find((field) => field.id === nextControllerId);
    if (!controller) return;

    onChange({
      fieldId: controller.id,
      operator: value?.operator ?? 'is',
      value: controller.type === 'select' ? (controller.options[0] ?? '') : '',
    });
  };

  const handleOperatorChange = (operator: ConditionOperator) => {
    if (!value) return;
    onChange({ ...value, operator });
  };

  const handleValueChange = (nextValue: string) => {
    if (!value) return;
    onChange({ ...value, value: nextValue });
  };

  return (
    <fieldset className="condition-editor" aria-describedby={error ? errorId : undefined}>
      <legend className="sr-only">Conditional visibility</legend>

      <label className="checkbox-row" htmlFor={toggleId}>
        <input
          id={toggleId}
          type="checkbox"
          className="checkbox"
          checked={enabled}
          disabled={!enabled && candidates.length === 0}
          onChange={(event) => handleToggle(event.target.checked)}
        />
        <span>Only show when another field matches</span>
      </label>

      {!enabled && candidates.length === 0 ? (
        <p className="field__hint">
          Add another eligible field first to create a condition.
        </p>
      ) : null}

      {enabled && value ? (
        <div className="condition-editor__grid">
          <div className="field">
            <label className="field__label" htmlFor={controllerId}>
              Show when
            </label>
            <select
              id={controllerId}
              className="control"
              value={value.fieldId}
              aria-invalid={error ? true : undefined}
              onChange={(event) => handleControllerChange(event.target.value)}
            >
              {!selectedController ? (
                <option value={value.fieldId}>Unavailable field</option>
              ) : null}
              {candidates.map((field) => (
                <option key={field.id} value={field.id}>
                  {field.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor={operatorId}>
              Comparison
            </label>
            <select
              id={operatorId}
              className="control"
              value={value.operator}
              aria-invalid={error ? true : undefined}
              onChange={(event) =>
                handleOperatorChange(event.target.value as ConditionOperator)
              }
            >
              <option value="is">is</option>
              <option value="is-not">is not</option>
            </select>
          </div>

          <div className="field condition-editor__value">
            <label className="field__label" htmlFor={valueId}>
              Value
            </label>
            {selectedController?.type === 'select' ? (
              <select
                id={valueId}
                className="control"
                value={value.value}
                aria-invalid={error ? true : undefined}
                onChange={(event) => handleValueChange(event.target.value)}
              >
                {selectedController.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : selectedController?.type === 'number' ? (
              <input
                id={valueId}
                type="number"
                step="any"
                className="control"
                value={value.value}
                aria-invalid={error ? true : undefined}
                onChange={(event) => handleValueChange(event.target.value)}
                placeholder="e.g. 500"
              />
            ) : selectedController?.type === 'date' ? (
              <input
                id={valueId}
                type="date"
                className="control"
                value={value.value}
                aria-invalid={error ? true : undefined}
                onChange={(event) => handleValueChange(event.target.value)}
              />
            ) : (
              <input
                id={valueId}
                type="text"
                className="control"
                value={value.value}
                aria-invalid={error ? true : undefined}
                onChange={(event) => handleValueChange(event.target.value)}
                placeholder="Value to match"
              />
            )}
          </div>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} className="field__error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
