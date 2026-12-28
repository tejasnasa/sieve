import type { Expense, Person } from './types';

export interface PersonBalance {
  personId: string;
  paid: number;
  owed: number;
  net: number;
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

interface OpenBalance {
  personId: string;
  amount: number;
}

function compareIds(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareOpenBalances(a: OpenBalance, b: OpenBalance): number {
  if (a.amount !== b.amount) return a.amount > b.amount ? -1 : 1;
  return compareIds(a.personId, b.personId);
}

/**
 * A positive net means the person is owed money; a negative net means they owe.
 * Net always sums to zero, including for roster people with no activity.
 */
export function computeBalances(
  people: readonly Person[],
  expenses: readonly Expense[],
): PersonBalance[] {
  const totals = new Map<string, { paid: number; owed: number }>();

  const ensure = (personId: string): { paid: number; owed: number } => {
    const existing = totals.get(personId);
    if (existing) return existing;
    const created = { paid: 0, owed: 0 };
    totals.set(personId, created);
    return created;
  };

  for (const person of people) ensure(person.id);

  for (const expense of expenses) {
    ensure(expense.payerId).paid += expense.amount;

    for (const [memberId, share] of Object.entries(expense.split.shares)) {
      ensure(memberId).owed += share;
    }
  }

  const rosterIds = new Set(people.map((person) => person.id));
  const staleIds = [...totals.keys()].filter((id) => !rosterIds.has(id)).sort(compareIds);
  const orderedIds = [...people.map((person) => person.id), ...staleIds];

  return orderedIds.map((personId) => {
    const total = totals.get(personId) ?? { paid: 0, owed: 0 };
    return {
      personId,
      paid: total.paid,
      owed: total.owed,
      net: total.paid - total.owed,
    };
  });
}

/**
 * Greedy settlement between the largest remaining debtor and creditor.
 * Every transfer clears at least one person, so the result has at most
 * k - 1 transfers for k people with non-zero balances.
 */
export function settleUp(
  balances: readonly Pick<PersonBalance, 'personId' | 'net'>[],
): Transfer[] {
  const debtors: OpenBalance[] = balances
    .filter((balance) => balance.net < 0)
    .map((balance) => ({ personId: balance.personId, amount: -balance.net }));
  const creditors: OpenBalance[] = balances
    .filter((balance) => balance.net > 0)
    .map((balance) => ({ personId: balance.personId, amount: balance.net }));

  const transfers: Transfer[] = [];

  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort(compareOpenBalances);
    creditors.sort(compareOpenBalances);

    const debtor = debtors[0];
    const creditor = creditors[0];
    if (!debtor || !creditor) break;

    const amount = Math.min(debtor.amount, creditor.amount);
    if (amount <= 0) break;

    transfers.push({ from: debtor.personId, to: creditor.personId, amount });

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }

  return transfers;
}
