import type { PersonBalance } from '../domain/balances';
import { formatMoney } from '../domain/money';
import type { Person } from '../domain/types';
import { LogoMark } from '../layout/Logo';
import { PeoplePanel } from '../people/PeoplePanel';
import type { PersonActionResult, SimpleActionResult } from '../state/useLedger';
import { EmptyState } from '../ui/EmptyState';

export interface BalancesPanelProps {
  people: readonly Person[];
  balances: readonly PersonBalance[];
  hasExpenses: boolean;
  onAddPerson: (name: string) => PersonActionResult;
  onRenamePerson: (personId: string, name: string) => SimpleActionResult;
  onRemovePerson: (personId: string) => SimpleActionResult;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

export function BalancesPanel({
  people,
  balances,
  hasExpenses,
  onAddPerson,
  onRenamePerson,
  onRemovePerson,
  onNotify,
}: BalancesPanelProps) {
  const namesById = new Map(people.map((person) => [person.id, person.name]));
  const totalPaid = balances.reduce((sum, row) => sum + row.paid, 0);
  const totalOwed = balances.reduce((sum, row) => sum + row.owed, 0);
  const totalNet = balances.reduce((sum, row) => sum + row.net, 0);

  return (
    <div className="balances-wrap">
      <PeoplePanel
        people={people}
        onAddPerson={onAddPerson}
        onRenamePerson={onRenamePerson}
        onRemovePerson={onRemovePerson}
        onNotify={onNotify}
      />

      {balances.length === 0 ? (
        <EmptyState
          icon={<LogoMark size={28} />}
          title="No balances yet"
          description="Add people to your roster above, then log an expense to see each person's paid, share, and net balance."
        />
      ) : (
        <div className="balances-table-wrap">
          <table className="balances-table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col" className="num">
                  Paid
                </th>
                <th scope="col" className="num">
                  Share
                </th>
                <th scope="col" className="num">
                  Net
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((row) => {
                const name = namesById.get(row.personId) ?? 'Former member';
                const status =
                  row.net > 0 ? 'is owed' : row.net < 0 ? 'owes' : 'settled';
                const toneClass =
                  row.net > 0
                    ? 'balance-credit'
                    : row.net < 0
                      ? 'balance-debit'
                      : 'balance-settled';

                return (
                  <tr key={row.personId}>
                    <td className="balances-table__name">{name}</td>
                    <td className="num">{formatMoney(row.paid)}</td>
                    <td className="num">{formatMoney(row.owed)}</td>
                    <td className={`num ${toneClass}`}>
                      {row.net > 0 ? `+${formatMoney(row.net)}` : formatMoney(row.net)}
                    </td>
                    <td className={`balances-table__status ${toneClass}`}>{status}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="num">{formatMoney(totalPaid)}</td>
                <td className="num">{formatMoney(totalOwed)}</td>
                <td className="num">{formatMoney(totalNet)}</td>
                <td className="balances-table__status balance-settled">
                  {hasExpenses ? 'balanced' : 'empty'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
