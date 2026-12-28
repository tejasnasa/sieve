import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Person } from '../domain/types';
import type { PersonActionResult, SimpleActionResult } from '../state/useLedger';
import { Button, IconButton } from '../ui/Button';
import { CheckIcon, CloseIcon, PencilIcon, PlusIcon, TrashIcon } from '../ui/icons';

export interface PeoplePanelProps {
  people: readonly Person[];
  onAddPerson: (name: string) => PersonActionResult;
  onRenamePerson: (personId: string, name: string) => SimpleActionResult;
  onRemovePerson: (personId: string) => SimpleActionResult;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

export function PeoplePanel({
  people,
  onAddPerson,
  onRenamePerson,
  onRemovePerson,
  onNotify,
}: PeoplePanelProps) {
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [rowError, setRowError] = useState<{ personId: string; message: string } | null>(
    null,
  );

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onAddPerson(newName);
    if (!result.ok) {
      setAddError(result.error);
      return;
    }
    setNewName('');
    setAddError(null);
    onNotify?.(`Added ${result.person.name}.`, 'success');
  };

  const startRename = (person: Person) => {
    setEditingId(person.id);
    setEditName(person.name);
    setRowError(null);
  };

  const submitRename = (personId: string) => {
    const result = onRenamePerson(personId, editName);
    if (!result.ok) {
      setRowError({ personId, message: result.error });
      return;
    }
    setEditingId(null);
    setEditName('');
    setRowError(null);
    onNotify?.('Updated person name.', 'success');
  };

  const handleRemove = (person: Person) => {
    const result = onRemovePerson(person.id);
    if (!result.ok) {
      setRowError({ personId: person.id, message: result.error });
      return;
    }
    setRowError(null);
    onNotify?.(`Removed ${person.name}.`, 'info');
  };

  return (
    <div className="people-manager">
      <form className="people-manager__add" onSubmit={handleAdd} noValidate>
        <div className="people-manager__input-wrap">
          <label htmlFor="people-add-input" className="sr-only">
            Add person name
          </label>
          <input
            id="people-add-input"
            type="text"
            className="control control--compact"
            value={newName}
            placeholder="Add a person…"
            maxLength={60}
            aria-invalid={addError ? true : undefined}
            aria-describedby={addError ? 'people-add-error' : undefined}
            onChange={(event) => {
              setNewName(event.target.value);
              if (addError) setAddError(null);
            }}
          />
        </div>
        <Button type="submit" variant="ghost" size="sm" iconLeft={<PlusIcon size={15} />}>
          Add
        </Button>
      </form>

      {addError ? (
        <p id="people-add-error" className="field__error" role="alert">
          {addError}
        </p>
      ) : null}

      {people.length > 0 ? (
        <ul className="people-chips" aria-label="Roster">
          {people.map((person) => {
            const isEditing = editingId === person.id;
            const errorForPerson =
              rowError?.personId === person.id ? rowError.message : null;

            return (
              <li key={person.id} className="people-chip-wrap">
                {isEditing ? (
                  <div className="people-chip people-chip--editing">
                    <label htmlFor={`rename-${person.id}`} className="sr-only">
                      Rename {person.name}
                    </label>
                    <input
                      id={`rename-${person.id}`}
                      type="text"
                      className="people-chip__input"
                      value={editName}
                      maxLength={60}
                      autoFocus
                      aria-invalid={errorForPerson ? true : undefined}
                      onChange={(event) => {
                        setEditName(event.target.value);
                        if (errorForPerson) setRowError(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          submitRename(person.id);
                        } else if (event.key === 'Escape') {
                          setEditingId(null);
                          setRowError(null);
                        }
                      }}
                    />
                    <IconButton
                      label={`Save name for ${person.name}`}
                      icon={<CheckIcon size={14} />}
                      onClick={() => submitRename(person.id)}
                    />
                    <IconButton
                      label="Cancel rename"
                      icon={<CloseIcon size={14} />}
                      onClick={() => {
                        setEditingId(null);
                        setRowError(null);
                      }}
                    />
                  </div>
                ) : (
                  <div className="people-chip">
                    <span className="people-chip__name">{person.name}</span>
                    <IconButton
                      label={`Rename ${person.name}`}
                      icon={<PencilIcon size={13} />}
                      onClick={() => startRename(person)}
                    />
                    <IconButton
                      label={`Remove ${person.name}`}
                      icon={<TrashIcon size={13} />}
                      tone="danger"
                      onClick={() => handleRemove(person)}
                    />
                  </div>
                )}

                {errorForPerson ? (
                  <p className="field__error people-chip__error" role="alert">
                    {errorForPerson}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="field__hint">
          No one is on the roster yet. Add a person to start logging and splitting expenses.
        </p>
      )}
    </div>
  );
}
