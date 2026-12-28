import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { getVisibleFieldIds } from '../domain/conditions';
import { createId } from '../domain/ids';
import { parseAmountToMinor } from '../domain/money';
import { isIsoDateString } from '../domain/schema';
import { createSplit } from '../domain/split';
import type {
  CustomField,
  CustomValue,
  Expense,
  Person,
  SplitMode,
} from '../domain/types';
import { LogoMark } from '../layout/Logo';
import { Button, ButtonLink } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { FieldShell } from '../ui/FieldShell';
import { CustomFields } from './CustomFields';
import { SplitEditor } from './SplitEditor';
import {
  formatBpsToPercent,
  formatMinorToInput,
  parseExactToMinor,
  parsePercentToBps,
} from './splitInputs';

export interface ExpenseFormProps {
  people: readonly Person[];
  fields: readonly CustomField[];
  editingExpense?: Expense | null;
  onSaveExpense: (expense: Expense) => void;
  onCancelEdit?: () => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

interface FormErrors {
  title?: string;
  amount?: string;
  date?: string;
  payerId?: string;
  memberIds?: string;
  split?: string;
  custom: Record<string, string>;
}

function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createEmptyErrors(): FormErrors {
  return { custom: {} };
}

function hasErrors(errors: FormErrors): boolean {
  return Boolean(
    errors.title ||
      errors.amount ||
      errors.date ||
      errors.payerId ||
      errors.memberIds ||
      errors.split ||
      Object.keys(errors.custom).length > 0,
  );
}

function collectErrorMessages(errors: FormErrors): string[] {
  const messages: string[] = [];
  if (errors.title) messages.push(errors.title);
  if (errors.amount) messages.push(errors.amount);
  if (errors.date) messages.push(errors.date);
  if (errors.payerId) messages.push(errors.payerId);
  if (errors.memberIds) messages.push(errors.memberIds);
  if (errors.split) messages.push(errors.split);
  for (const message of Object.values(errors.custom)) {
    messages.push(message);
  }
  return messages;
}

export function ExpenseForm({
  people,
  fields,
  editingExpense = null,
  onSaveExpense,
  onCancelEdit,
  onNotify,
}: ExpenseFormProps) {
  const titleId = useId();
  const amountId = useId();
  const dateId = useId();
  const payerIdField = useId();

  const titleInputRef = useRef<HTMLInputElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const prevPeopleCountRef = useRef<number>(people.length);

  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(todayIso);
  const [payerId, setPayerId] = useState<string>(() => people[0]?.id ?? '');
  const [memberIds, setMemberIds] = useState<string[]>(() =>
    people.map((person) => person.id),
  );
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [percentInputs, setPercentInputs] = useState<Record<string, string>>({});
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<FormErrors>(createEmptyErrors);

  const resetDraft = (roster: readonly Person[] = people) => {
    setTitle('');
    setAmountText('');
    setDate(todayIso());
    setPayerId(roster[0]?.id ?? '');
    setMemberIds(roster.map((person) => person.id));
    setSplitMode('equal');
    setPercentInputs({});
    setExactInputs({});
    setCustomValues({});
    setErrors(createEmptyErrors());
  };

  useEffect(() => {
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountText(formatMinorToInput(editingExpense.amount));
      setDate(editingExpense.date);
      setPayerId(editingExpense.payerId);
      setMemberIds([...editingExpense.memberIds]);
      setSplitMode(editingExpense.split.mode);

      if (editingExpense.split.mode === 'percentage') {
        const nextPercents: Record<string, string> = {};
        for (const [id, bps] of Object.entries(editingExpense.split.percentsBps)) {
          nextPercents[id] = formatBpsToPercent(bps);
        }
        setPercentInputs(nextPercents);
        setExactInputs({});
      } else if (editingExpense.split.mode === 'exact') {
        const nextExact: Record<string, string> = {};
        for (const [id, minor] of Object.entries(editingExpense.split.amounts)) {
          nextExact[id] = formatMinorToInput(minor);
        }
        setExactInputs(nextExact);
        setPercentInputs({});
      } else {
        setPercentInputs({});
        setExactInputs({});
      }

      const nextCustom: Record<string, string> = {};
      for (const [fieldId, value] of Object.entries(editingExpense.custom)) {
        if (value !== null && value !== undefined) {
          nextCustom[fieldId] = String(value);
        }
      }
      setCustomValues(nextCustom);
      setErrors(createEmptyErrors());

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      document
        .getElementById('expense-form')
        ?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      window.setTimeout(() => titleInputRef.current?.focus(), prefersReduced ? 0 : 120);
      return;
    }

    resetDraft(people);
    // Reset only when switching out of edit mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingExpense]);

  useEffect(() => {
    const prevCount = prevPeopleCountRef.current;
    prevPeopleCountRef.current = people.length;

    if (editingExpense) return;

    const validIds = new Set(people.map((person) => person.id));

    if (prevCount === 0 && people.length > 0) {
      setPayerId(people[0]?.id ?? '');
      setMemberIds(people.map((person) => person.id));
      return;
    }

    setPayerId((current) => (validIds.has(current) ? current : (people[0]?.id ?? '')));
    setMemberIds((current) => current.filter((id) => validIds.has(id)));
  }, [people, editingExpense]);

  const peopleById = useMemo(
    () => new Map(people.map((person) => [person.id, person])),
    [people],
  );

  const selectedMembers = useMemo(
    () =>
      memberIds
        .map((id) => peopleById.get(id))
        .filter((person): person is Person => Boolean(person)),
    [memberIds, peopleById],
  );

  const amountMinor = parseAmountToMinor(amountText);

  const toggleMember = (personId: string) => {
    setMemberIds((current) => {
      if (current.includes(personId)) {
        return current.filter((id) => id !== personId);
      }
      return [...current, personId];
    });
    if (errors.memberIds || errors.split) {
      setErrors((prev) => ({ ...prev, memberIds: undefined, split: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors = createEmptyErrors();
    const trimmedTitle = title.trim();

    if (trimmedTitle.length === 0) {
      nextErrors.title = 'Enter a title for this expense.';
    } else if (trimmedTitle.length > 120) {
      nextErrors.title = 'Title must be 120 characters or fewer.';
    }

    const parsedAmount = parseAmountToMinor(amountText);
    if (parsedAmount === null) {
      nextErrors.amount = 'Enter a positive amount with at most two decimal places.';
    }

    if (!isIsoDateString(date)) {
      nextErrors.date = 'Choose a valid date.';
    }

    if (!peopleById.has(payerId)) {
      nextErrors.payerId = 'Choose who paid for this expense.';
    }

    const validMemberIds = memberIds.filter((id) => peopleById.has(id));
    if (validMemberIds.length === 0) {
      nextErrors.memberIds = 'Select at least one member.';
    }

    let builtSplit: Expense['split'] | null = null;
    if (parsedAmount !== null && validMemberIds.length > 0) {
      const splitInputs: Record<string, number> = {};
      let inputsValid = true;

      if (splitMode === 'percentage') {
        for (const id of validMemberIds) {
          const parsed = parsePercentToBps(percentInputs[id] ?? '');
          if (parsed === null) {
            nextErrors.split =
              'Enter a percentage (0–100, up to two decimals) for every member.';
            inputsValid = false;
            break;
          }
          splitInputs[id] = parsed;
        }
      } else if (splitMode === 'exact') {
        for (const id of validMemberIds) {
          const parsed = parseExactToMinor(exactInputs[id] ?? '');
          if (parsed === null) {
            nextErrors.split =
              'Enter an exact amount (0 or more, up to two decimals) for every member.';
            inputsValid = false;
            break;
          }
          splitInputs[id] = parsed;
        }
      }

      if (inputsValid) {
        const result = createSplit(parsedAmount, validMemberIds, splitMode, splitInputs);
        if ('error' in result) {
          nextErrors.split = result.error;
        } else {
          builtSplit = result.split;
        }
      }
    }

    const visibleIds = getVisibleFieldIds(fields, customValues);
    const savedCustom: Record<string, CustomValue> = {};

    for (const field of fields) {
      if (!visibleIds.has(field.id)) continue;

      const raw = (customValues[field.id] ?? '').trim();
      if (raw.length === 0) {
        if (field.required) {
          nextErrors.custom[field.id] = `${field.label} is required.`;
        }
        continue;
      }

      if (field.type === 'number') {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          nextErrors.custom[field.id] = `${field.label} must be a valid number.`;
        } else {
          savedCustom[field.id] = num;
        }
      } else if (field.type === 'date') {
        if (!isIsoDateString(raw)) {
          nextErrors.custom[field.id] = `${field.label} must be a valid date.`;
        } else {
          savedCustom[field.id] = raw;
        }
      } else if (field.type === 'select') {
        if (!field.options.includes(raw)) {
          nextErrors.custom[field.id] = `Choose a valid option for ${field.label}.`;
        } else {
          savedCustom[field.id] = raw;
        }
      } else {
        savedCustom[field.id] = raw;
      }
    }

    if (hasErrors(nextErrors) || parsedAmount === null || !builtSplit) {
      setErrors(nextErrors);
      window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }

    const expense: Expense = {
      id: editingExpense ? editingExpense.id : createId('exp'),
      title: trimmedTitle,
      amount: parsedAmount,
      date,
      payerId,
      memberIds: validMemberIds,
      split: builtSplit,
      custom: savedCustom,
      createdAt: editingExpense ? editingExpense.createdAt : Date.now(),
    };

    onSaveExpense(expense);

    if (editingExpense) {
      onNotify?.(`Updated "${expense.title}".`, 'success');
      onCancelEdit?.();
    } else {
      onNotify?.(`Logged "${expense.title}".`, 'success');
      resetDraft(people);
    }
  };

  if (people.length === 0) {
    return (
      <EmptyState
        icon={<LogoMark size={30} />}
        title="Add people first"
        description="Your roster is empty. Add at least one person in Balances so Sieve knows who paid and who shares each expense."
        action={
          <ButtonLink href="#people-add-input" variant="primary" size="sm">
            Go to roster
          </ButtonLink>
        }
      />
    );
  }

  const errorMessages = collectErrorMessages(errors);

  return (
    <form className="expense-form" onSubmit={handleSubmit} noValidate>
      {errorMessages.length > 0 ? (
        <div
          ref={errorSummaryRef}
          className="error-summary"
          role="alert"
          tabIndex={-1}
        >
          <p className="error-summary__title">
            {errorMessages.length === 1
              ? 'Please fix 1 issue before saving:'
              : `Please fix ${errorMessages.length} issues before saving:`}
          </p>
          <ul className="error-summary__list">
            {errorMessages.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="expense-form__grid">
        <FieldShell
          id={titleId}
          label="Title"
          required
          error={errors.title}
          className="expense-form__full"
        >
          {(control) => (
            <input
              {...control}
              ref={titleInputRef}
              type="text"
              className="control"
              value={title}
              placeholder="e.g. Team dinner"
              maxLength={120}
              onChange={(event) => {
                setTitle(event.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
            />
          )}
        </FieldShell>

        <FieldShell id={amountId} label="Amount (₹)" required error={errors.amount}>
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="decimal"
              className="control"
              value={amountText}
              placeholder="0.00"
              onChange={(event) => {
                setAmountText(event.target.value);
                if (errors.amount || errors.split) {
                  setErrors((prev) => ({
                    ...prev,
                    amount: undefined,
                    split: undefined,
                  }));
                }
              }}
            />
          )}
        </FieldShell>

        <FieldShell id={dateId} label="Date" required error={errors.date}>
          {(control) => (
            <input
              {...control}
              type="date"
              className="control"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
            />
          )}
        </FieldShell>

        <FieldShell
          id={payerIdField}
          label="Paid by"
          required
          error={errors.payerId}
          className="expense-form__full"
        >
          {(control) => (
            <select
              {...control}
              className="control"
              value={payerId}
              onChange={(event) => {
                setPayerId(event.target.value);
                if (errors.payerId) {
                  setErrors((prev) => ({ ...prev, payerId: undefined }));
                }
              }}
            >
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          )}
        </FieldShell>
      </div>

      <fieldset className="members-fieldset">
        <div className="members-fieldset__head">
          <legend className="field__label">
            <span>Split between</span>
            <span className="field__required" aria-hidden="true">
              *
            </span>
          </legend>
          <div className="members-fieldset__links">
            <button
              type="button"
              className="text-link-btn"
              onClick={() => {
                setMemberIds(people.map((person) => person.id));
                setErrors((prev) => ({
                  ...prev,
                  memberIds: undefined,
                  split: undefined,
                }));
              }}
            >
              Select all
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => {
                setMemberIds([]);
                setErrors((prev) => ({ ...prev, split: undefined }));
              }}
            >
              Clear
            </button>
          </div>
        </div>

        <div className="member-chips">
          {people.map((person) => {
            const selected = memberIds.includes(person.id);
            return (
              <label
                key={person.id}
                className={['member-chip', selected ? 'member-chip--selected' : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={selected}
                  onChange={() => toggleMember(person.id)}
                />
                <span>{person.name}</span>
              </label>
            );
          })}
        </div>

        {errors.memberIds ? (
          <p className="field__error" role="alert">
            {errors.memberIds}
          </p>
        ) : null}
      </fieldset>

      <SplitEditor
        amountMinor={amountMinor}
        members={selectedMembers}
        mode={splitMode}
        percentInputs={percentInputs}
        exactInputs={exactInputs}
        onModeChange={(nextMode) => {
          setSplitMode(nextMode);
          if (errors.split) setErrors((prev) => ({ ...prev, split: undefined }));
        }}
        onPercentChange={(personId, value) => {
          setPercentInputs((prev) => ({ ...prev, [personId]: value }));
          if (errors.split) setErrors((prev) => ({ ...prev, split: undefined }));
        }}
        onExactChange={(personId, value) => {
          setExactInputs((prev) => ({ ...prev, [personId]: value }));
          if (errors.split) setErrors((prev) => ({ ...prev, split: undefined }));
        }}
        onBulkPercentChange={(next) => {
          setPercentInputs(next);
          if (errors.split) setErrors((prev) => ({ ...prev, split: undefined }));
        }}
        error={errors.split}
      />

      {fields.length > 0 ? (
        <div className="expense-form__custom">
          <p className="pixel-label expense-form__custom-label">Custom fields</p>
          <CustomFields
            fields={fields}
            values={customValues}
            errors={errors.custom}
            onChange={(fieldId, value) => {
              setCustomValues((prev) => ({ ...prev, [fieldId]: value }));
              setErrors((prev) => {
                if (!prev.custom[fieldId]) return prev;
                const nextCustom = { ...prev.custom };
                delete nextCustom[fieldId];
                return { ...prev, custom: nextCustom };
              });
            }}
          />
        </div>
      ) : null}

      <div className="expense-form__actions">
        {editingExpense ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onCancelEdit?.();
              resetDraft(people);
            }}
          >
            Cancel
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            onClick={() => resetDraft(people)}
          >
            Reset
          </Button>
        )}
        <Button type="submit" variant="primary">
          {editingExpense ? 'Save changes' : 'Save expense'}
        </Button>
      </div>
    </form>
  );
}
