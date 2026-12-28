import { formatCompactMoney, formatNumber } from '../domain/money';

export interface StatStripProps {
  loading: boolean;
  totalMinor: number;
  peopleCount: number;
  fieldCount: number;
  expenseCount: number;
}

export function StatStrip({
  loading,
  totalMinor,
  peopleCount,
  fieldCount,
  expenseCount,
}: StatStripProps) {
  const display = (value: string) => (loading ? '—' : value);

  return (
    <div className="stat-strip-wrap">
      <dl className="stat-strip" aria-busy={loading || undefined}>
        <div className="stat">
          <dt className="stat__label">Total tracked</dt>
          <dd className="stat__value">{display(formatCompactMoney(totalMinor))}</dd>
        </div>
        <div className="stat">
          <dt className="stat__label">People</dt>
          <dd className="stat__value stat__value--accent">{display(formatNumber(peopleCount))}</dd>
        </div>
        <div className="stat">
          <dt className="stat__label">Custom fields</dt>
          <dd className="stat__value stat__value--cyan">{display(formatNumber(fieldCount))}</dd>
        </div>
        <div className="stat">
          <dt className="stat__label">Trips through the sieve</dt>
          <dd className="stat__value">{display(formatNumber(expenseCount))}</dd>
        </div>
      </dl>
      <p className="sr-only" role="status" aria-live="polite">
        {loading ? 'Sifting your ledger…' : ''}
      </p>
    </div>
  );
}
