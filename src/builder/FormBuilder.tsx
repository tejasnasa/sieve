import { useState } from 'react';
import { getDependentFields } from '../domain/conditions';
import type { CustomField } from '../domain/types';
import { LogoMark } from '../layout/Logo';
import type { SaveFieldResult } from '../state/useLedger';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { PlusIcon } from '../ui/icons';
import { FieldEditor } from './FieldEditor';
import { FieldRow } from './FieldRow';

export interface FormBuilderProps {
  fields: readonly CustomField[];
  onSaveField: (field: CustomField) => SaveFieldResult;
  onDeleteField: (
    fieldId: string,
  ) => { field: CustomField; clearedConditions: number } | null;
  onMoveField: (fieldId: string, direction: 'up' | 'down') => boolean;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

type EditorState =
  | { mode: 'closed' }
  | { mode: 'add' }
  | { mode: 'edit'; fieldId: string };

export function FormBuilder({
  fields,
  onSaveField,
  onDeleteField,
  onMoveField,
  onNotify,
}: FormBuilderProps) {
  const [editorState, setEditorState] = useState<EditorState>({ mode: 'closed' });
  const [pendingDelete, setPendingDelete] = useState<CustomField | null>(null);

  const dependents = pendingDelete
    ? getDependentFields(fields, pendingDelete.id)
    : [];

  const handleSave = (candidate: CustomField): SaveFieldResult => {
    const isEdit = editorState.mode === 'edit';
    const result = onSaveField(candidate);
    if (result.ok) {
      setEditorState({ mode: 'closed' });
      onNotify?.(
        isEdit ? `Updated ${result.field.label}.` : `Added ${result.field.label}.`,
        'success',
      );
    }
    return result;
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const outcome = onDeleteField(pendingDelete.id);
    setPendingDelete(null);

    if (
      editorState.mode === 'edit' &&
      outcome &&
      editorState.fieldId === outcome.field.id
    ) {
      setEditorState({ mode: 'closed' });
    }

    if (outcome) {
      if (outcome.clearedConditions > 0) {
        const noun = outcome.clearedConditions === 1 ? 'condition' : 'conditions';
        onNotify?.(
          `Deleted ${outcome.field.label}. Cleared ${outcome.clearedConditions} ${noun} that depended on it.`,
          'info',
        );
      } else {
        onNotify?.(`Deleted ${outcome.field.label}.`, 'info');
      }
    }
  };

  if (fields.length === 0 && editorState.mode === 'closed') {
    return (
      <EmptyState
        icon={<LogoMark size={30} />}
        title="No custom fields yet"
        description="Add a field to capture the details your expenses need. Fields can be text, a number, a date, or a fixed list of options."
        action={
          <Button
            variant="primary"
            iconLeft={<PlusIcon size={16} />}
            onClick={() => setEditorState({ mode: 'add' })}
          >
            Add field
          </Button>
        }
      />
    );
  }

  return (
    <div className="builder">
      {fields.length > 0 ? (
        <ul className="field-list" aria-label="Custom fields">
          {fields.map((field, index) => {
            if (editorState.mode === 'edit' && editorState.fieldId === field.id) {
              return (
                <li key={field.id} className="field-list__editor-item">
                  <FieldEditor
                    fields={fields}
                    initialField={field}
                    onSave={handleSave}
                    onCancel={() => setEditorState({ mode: 'closed' })}
                  />
                </li>
              );
            }

            return (
              <FieldRow
                key={field.id}
                field={field}
                allFields={fields}
                isFirst={index === 0}
                isLast={index === fields.length - 1}
                onMoveUp={() => onMoveField(field.id, 'up')}
                onMoveDown={() => onMoveField(field.id, 'down')}
                onEdit={() => setEditorState({ mode: 'edit', fieldId: field.id })}
                onDelete={() => setPendingDelete(field)}
              />
            );
          })}
        </ul>
      ) : null}

      {editorState.mode === 'add' ? (
        <FieldEditor
          fields={fields}
          onSave={handleSave}
          onCancel={() => setEditorState({ mode: 'closed' })}
        />
      ) : null}

      {editorState.mode === 'closed' ? (
        <div className="builder__footer">
          <Button
            variant="ghost"
            size="sm"
            iconLeft={<PlusIcon size={15} />}
            onClick={() => setEditorState({ mode: 'add' })}
          >
            Add field
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete ? `Delete ${pendingDelete.label}?` : 'Delete field?'}
        description={
          dependents.length > 0
            ? 'Removing this field will clear the conditions that point to it:'
            : 'This field will be removed from the builder and ledger columns.'
        }
        confirmLabel="Delete field"
        tone="danger"
        onConfirm={handleConfirmDelete}
        onClose={() => setPendingDelete(null)}
      >
        {dependents.length > 0 ? (
          <ul className="dialog__list">
            {dependents.map((field) => (
              <li key={field.id}>{field.label}</li>
            ))}
          </ul>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
