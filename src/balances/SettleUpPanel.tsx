import type { Transfer } from '../domain/balances';
import { formatMoney } from '../domain/money';
import type { Person } from '../domain/types';
import { EmptyState } from '../ui/EmptyState';
import { ArrowRightIcon, CheckIcon } from '../ui/icons';

export interface SettleUpPanelProps {
  people: readonly Person[];
  transfers: readonly Transfer[];
}

export function SettleUpPanel({ people, transfers }: SettleUpPanelProps) {
  const namesById = new Map(people.map((person) => [person.id, person.name]));

  if (transfers.length === 0) {
    return (
      <EmptyState
        icon={<CheckIcon size={22} />}
        title="Everyone is square"
        description="When balances need settling, up to n − 1 payments appear here, pairing the largest debts and credits first."
      />
    );
  }

  return (
    <div className="settle-up">
      <p className="settle-up__summary">
        {transfers.length === 1
          ? '1 payment remains to square up.'
          : `${transfers.length} payments remain to square up.`}
      </p>

      <ul className="settle-list" aria-label="Suggested settlements">
        {transfers.map((transfer, index) => {
          const fromName = namesById.get(transfer.from) ?? 'Former member';
          const toName = namesById.get(transfer.to) ?? 'Former member';
          return (
            <li
              key={`${transfer.from}-${transfer.to}-${index}`}
              className="settle-item"
            >
              <span className="settle-item__flow">
                <span className="settle-item__from">{fromName}</span>
                <ArrowRightIcon size={14} className="settle-item__arrow" />
                <span className="settle-item__to">{toName}</span>
              </span>
              <span className="settle-item__amount">{formatMoney(transfer.amount)}</span>
            </li>
          );
        })}
      </ul>

      <p className="settle-up__note">
        Greedy settlement guarantees at most n − 1 payments for n active people.
      </p>
    </div>
  );
}
