import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createId } from '../domain/ids';
import { FIELD_TYPES } from '../domain/schema';
import type { CustomField, FieldCondition, FieldType } from '../domain/types';
import type { FieldErrors } from '../domain/validate';
import type { SaveFieldResult } from '../state/useLedger';
import { Button } from '../ui/Button';
import { FieldShell } from '../ui/FieldShell';
import { ConditionEditor } from './ConditionEditor';
import { FIELD_TYPE_LABELS } from './fieldMeta';

export interface FieldEditorProps {
  fields: readonly CustomField[];
  initialField?: CustomField | null;
  onSave: (field: CustomField) => SaveFieldResult;
  onCancel: () => void;
}

function parseOptions(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function FieldEditor({
  fields,
  initialField = null,
  onSave,
  onCancel,
}: FieldEditorProps) {
  const isEditing = initialField !== null;
  const labelInputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const typeId = useId();
  const requiredId = useId();
  const optionsId = useId();

  const [fieldId] = useState(() => initialField?.id ?? createId('field'));
  const [label, setLabel] = useState(initialField?.label ?? '');
  const [type, setType] = useState<FieldType>(initialField?.type ?? 'text');
  const [required, setRequired] = useState(initialField?.required ?? false);
  const [optionsText, setOptionsText] = useState(
    initialField?.options.join('\n') ?? '',
  );
  const [condition, setCondition] = useState<FieldCondition | null>(
    initialField?.condition ?? null,
  );
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    labelInputRef.current?.focus();
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const candidate: CustomField = {
      id: fieldId,
      label,
      type,
      required,
      options: type === 'select' ? parseOptions(optionsText) : [],
      condition,
    };

    const result = onSave(candidate);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
  };

  return (
    <form className="field-editor" onSubmit={handleSubmit} noValidate>
      <p className="field-editor__heading">
        {isEditing ? `Edit ${initialField.label}` : 'New custom field'}
      </p>

      <div className="field-editor__fields">
        <FieldShell id={labelId} label="Label" required error={errors.label}>
          {(control) => (
            <input
              {...control}
              ref={labelInputRef}
              type="text"
              className="control"
              value={label}
              placeholder="e.g. Category"
              maxLength={80}
              onChange={(event) => {
                setLabel(event.target.value);
                if (errors.label) setErrors((prev) => ({ ...prev, label: undefined }));
              }}
            />
          )}
        </FieldShell>

        <FieldShell
          id={typeId}
          label="Type"
          hint={isEditing ? 'Type is fixed after creation.' : undefined}
          error={errors.type}
        >
          {(control) => (
            <select
              {...control}
              className="control"
              value={type}
              disabled={isEditing}
              onChange={(event) => {
                const nextType = event.target.value as FieldType;
                setType(nextType);
                if (nextType !== 'select') {
                  setErrors((prev) => ({ ...prev, options: undefined }));
                }
              }}
            >
              {FIELD_TYPES.map((fieldType) => (
                <option key={fieldType} value={fieldType}>
                  {FIELD_TYPE_LABELS[fieldType]}
                </option>
              ))}
            </select>
          )}
        </FieldShell>

        <label className="checkbox-row" htmlFor={requiredId}>
          <input
            id={requiredId}
            type="checkbox"
            className="checkbox"
            checked={required}
            onChange={(event) => setRequired(event.target.checked)}
          />
          <span>Required when visible</span>
        </label>

        {type === 'select' ? (
          <FieldShell
            id={optionsId}
            label="Options"
            required
            hint="One option per line."
            error={errors.options}
          >
            {(control) => (
              <textarea
                {...control}
                className="control"
                value={optionsText}
                placeholder={'Travel\nMeals\nOffice'}
                rows={4}
                onChange={(event) => {
                  setOptionsText(event.target.value);
                  if (errors.options) {
                    setErrors((prev) => ({ ...prev, options: undefined }));
                  }
                }}
              />
            )}
          </FieldShell>
        ) : null}

        <ConditionEditor
          fields={fields}
          currentFieldId={isEditing ? fieldId : undefined}
          value={condition}
          error={errors.condition}
          onChange={(next) => {
            setCondition(next);
            if (errors.condition) {
              setErrors((prev) => ({ ...prev, condition: undefined }));
            }
          }}
        />
      </div>

      <div className="field-editor__actions">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm">
          {isEditing ? 'Save field' : 'Add field'}
        </Button>
      </div>
    </form>
  );
}
