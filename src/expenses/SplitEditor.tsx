import { formatMoney } from '../domain/money';
import { allocate } from '../domain/split';
import type { Person, SplitMode } from '../domain/types';
import { Button } from '../ui/Button';
import {
  distributeEvenlyBps,
  formatBpsToPercent,
  formatMinorToInput,
  parseExactToMinor,
  parsePercentToBps,
} from './splitInputs';

export interface SplitEditorProps {
  amountMinor: number | null;
  members: readonly Person[];
  mode: SplitMode;
  percentInputs: Readonly<Record<string, string>>;
  exactInputs: Readonly<Record<string, string>>;
  onModeChange: (mode: SplitMode) => void;
  onPercentChange: (personId: string, value: string) => void;
  onExactChange: (personId: string, value: string) => void;
  onBulkPercentChange: (next: Record<string, string>) => void;
  error?: string;
}

const MODES: Array<{ value: SplitMode; label: string }> = [
  { value: 'equal', label: 'Equal' },
  { value: 'percentage', label: 'Percentage' },
  { value: 'exact', label: 'Exact' },
];

export function SplitEditor({
  amountMinor,
  members,
  mode,
  percentInputs,
  exactInputs,
  onModeChange,
  onPercentChange,
  onExactChange,
  onBulkPercentChange,
  error,
}: SplitEditorProps) {
  const memberIds = members.map((member) => member.id);

  let parsedBpsSum = 0;
  let allPercentsValid = members.length > 0;
  const bpsMap: Record<string, number> = {};

  for (const member of members) {
    const raw = percentInputs[member.id] ?? '';
    const parsed = parsePercentToBps(raw);
    if (parsed === null) {
      allPercentsValid = false;
    } else {
      bpsMap[member.id] = parsed;
      parsedBpsSum += parsed;
    }
  }

  let parsedExactSum = 0;
  let allExactValid = members.length > 0;
  const exactMap: Record<string, number> = {};

  for (const member of members) {
    const raw = exactInputs[member.id] ?? '';
    const parsed = parseExactToMinor(raw);
    if (parsed === null) {
      allExactValid = false;
    } else {
      exactMap[member.id] = parsed;
      parsedExactSum += parsed;
    }
  }

  const previewResult =
    amountMinor !== null && memberIds.length > 0
      ? allocate(
          amountMinor,
          memberIds,
          mode,
          mode === 'percentage' ? bpsMap : mode === 'exact' ? exactMap : {},
        )
      : null;

  const remainingBps = 10_000 - parsedBpsSum;
  const remainingMinor = amountMinor !== null ? amountMinor - parsedExactSum : null;

  const blankExactMembers = members.filter(
    (member) => (exactInputs[member.id] ?? '').trim() === '',
  );
  const canFillRemaining =
    amountMinor !== null &&
    blankExactMembers.length === 1 &&
    remainingMinor !== null &&
    remainingMinor >= 0;

  const handleFillRemaining = () => {
    const target = blankExactMembers[0];
    if (!target || remainingMinor === null || remainingMinor < 0) return;
    onExactChange(target.id, formatMinorToInput(remainingMinor));
  };

  let equalSummary = 'Enter an amount and pick members to preview shares.';
  if (mode === 'equal' && previewResult && 'shares' in previewResult) {
    const values = memberIds.map((id) => previewResult.shares[id] ?? 0);
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min === max) {
      equalSummary = `Each pays ${formatMoney(min)}.`;
    } else {
      const highCount = values.filter((value) => value === max).length;
      const lowCount = values.length - highCount;
      equalSummary = `${highCount} pay ${formatMoney(max)}, ${lowCount} pay ${formatMoney(min)}.`;
    }
  }

  return (
    <fieldset className="split-editor">
      <legend className="field__label">Split mode</legend>

      <div className="split-segments" role="radiogroup" aria-label="Split mode">
        {MODES.map((item) => {
          const active = mode === item.value;
          return (
            <label
              key={item.value}
              className={['split-segment', active ? 'split-segment--active' : '']
                .filter(Boolean)
                .join(' ')}
            >
              <input
                type="radio"
                name="split-mode"
                value={item.value}
                checked={active}
                className="sr-only"
                onChange={() => onModeChange(item.value)}
              />
              <span>{item.label}</span>
            </label>
          );
        })}
      </div>

      {mode === 'equal' ? (
        <p className="split-editor__summary" aria-live="polite">
          {equalSummary}
        </p>
      ) : null}

      {mode === 'percentage' ? (
        <div className="split-editor__body">
          <div className="split-editor__toolbar">
            <span
              className={[
                'split-editor__remaining',
                remainingBps === 0 && allPercentsValid
                  ? 'split-editor__remaining--ok'
                  : 'split-editor__remaining--warn',
              ].join(' ')}
              aria-live="polite"
            >
              {remainingBps === 0 && allPercentsValid
                ? 'Total: 100%'
                : remainingBps > 0
                  ? `${formatBpsToPercent(remainingBps)}% remaining`
                  : `${formatBpsToPercent(Math.abs(remainingBps))}% over 100%`}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={members.length === 0}
              onClick={() => onBulkPercentChange(distributeEvenlyBps(memberIds))}
            >
              Distribute evenly
            </Button>
          </div>

          {members.length > 0 ? (
            <ul className="split-rows">
              {members.map((member, index) => {
                const previewShare =
                  previewResult && 'shares' in previewResult
                    ? previewResult.shares[member.id]
                    : undefined;
                return (
                  <li key={member.id} className="split-row">
                    <label
                      htmlFor={`split-pct-${member.id}`}
                      className="split-row__name"
                    >
                      <span className="split-row__index">{index + 1}</span>
                      <span>{member.name}</span>
                    </label>
                    <div className="split-row__control">
                      <input
                        id={`split-pct-${member.id}`}
                        type="text"
                        inputMode="decimal"
                        className="control control--compact split-row__input"
                        value={percentInputs[member.id] ?? ''}
                        placeholder="0"
                        onChange={(event) =>
                          onPercentChange(member.id, event.target.value)
                        }
                      />
                      <span className="split-row__unit" aria-hidden="true">
                        %
                      </span>
                    </div>
                    <span className="split-row__preview">
                      {previewShare !== undefined ? formatMoney(previewShare) : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="field__hint">Select at least one member above.</p>
          )}
        </div>
      ) : null}

      {mode === 'exact' ? (
        <div className="split-editor__body">
          <div className="split-editor__toolbar">
            <span
              className={[
                'split-editor__remaining',
                remainingMinor === 0 && allExactValid
                  ? 'split-editor__remaining--ok'
                  : 'split-editor__remaining--warn',
              ].join(' ')}
              aria-live="polite"
            >
              {remainingMinor === null
                ? 'Enter the expense amount to check totals.'
                : remainingMinor === 0 && allExactValid
                  ? 'Exact total matches.'
                  : remainingMinor > 0
                    ? `${formatMoney(remainingMinor)} remaining`
                    : `${formatMoney(Math.abs(remainingMinor))} over total`}
            </span>
            {canFillRemaining ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleFillRemaining}
              >
                Fill remaining
              </Button>
            ) : null}
          </div>

          {members.length > 0 ? (
            <ul className="split-rows">
              {members.map((member, index) => (
                <li key={member.id} className="split-row">
                  <label
                    htmlFor={`split-exact-${member.id}`}
                    className="split-row__name"
                  >
                    <span className="split-row__index">{index + 1}</span>
                    <span>{member.name}</span>
                  </label>
                  <div className="split-row__control">
                    <span className="split-row__unit" aria-hidden="true">
                      ₹
                    </span>
                    <input
                      id={`split-exact-${member.id}`}
                      type="text"
                      inputMode="decimal"
                      className="control control--compact split-row__input"
                      value={exactInputs[member.id] ?? ''}
                      placeholder="0.00"
                      onChange={(event) => onExactChange(member.id, event.target.value)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="field__hint">Select at least one member above.</p>
          )}
        </div>
      ) : null}

      {error ? (
        <p className="field__error" role="alert" aria-live="polite">
          {error}
        </p>
      ) : previewResult && 'error' in previewResult && mode !== 'equal' ? (
        <p className="field__hint" aria-live="polite">
          {previewResult.error}
        </p>
      ) : null}
    </fieldset>
  );
}
