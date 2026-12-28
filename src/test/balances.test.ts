import { describe, expect, it } from 'vitest';
import { computeBalances, settleUp } from '../domain/balances';
import type { PersonBalance, Transfer } from '../domain/balances';
import { expense, person } from './helpers';

function netMap(balances: readonly Pick<PersonBalance, 'personId' | 'net'>[]): Record<string, number> {
  return Object.fromEntries(balances.map((balance) => [balance.personId, balance.net]));
}

function applyTransfers(
  startingNets: Record<string, number>,
  transfers: readonly Transfer[],
): Record<string, number> {
  const nets = { ...startingNets };
  for (const transfer of transfers) {
    nets[transfer.from] = (nets[transfer.from] ?? 0) + transfer.amount;
    nets[transfer.to] = (nets[transfer.to] ?? 0) - transfer.amount;
  }
  return nets;
}

const PEOPLE = [person('a'), person('b'), person('c')];

describe('computeBalances', () => {
  it('returns zero balances for an empty ledger', () => {
    expect(computeBalances(PEOPLE, [])).toEqual([
      { personId: 'a', paid: 0, owed: 0, net: 0 },
      { personId: 'b', paid: 0, owed: 0, net: 0 },
      { personId: 'c', paid: 0, owed: 0, net: 0 },
    ]);
  });

  it('credits the payer and charges each member share', () => {
    const balances = computeBalances(PEOPLE, [expense('e1', 'a', { a: 334, b: 333, c: 333 })]);

    expect(balances).toEqual([
      { personId: 'a', paid: 1000, owed: 334, net: 666 },
      { personId: 'b', paid: 0, owed: 333, net: -333 },
      { personId: 'c', paid: 0, owed: 333, net: -333 },
    ]);
    expect(balances.reduce((sum, balance) => sum + balance.net, 0)).toBe(0);
  });

  it('credits a payer who is not a member of the expense', () => {
    const balances = computeBalances(PEOPLE, [expense('e1', 'a', { b: 500, c: 500 })]);
    expect(netMap(balances)).toEqual({ a: 1000, b: -500, c: -500 });
  });

  it('aggregates multiple expenses and includes members with zero shares', () => {
    const expenses = [
      expense('e1', 'a', { b: 500, c: 500 }),
      expense('e2', 'b', { a: 150, b: 150, c: 0 }),
    ];
    const balances = computeBalances(PEOPLE, expenses);

    expect(balances).toEqual([
      { personId: 'a', paid: 1000, owed: 150, net: 850 },
      { personId: 'b', paid: 300, owed: 650, net: -350 },
      { personId: 'c', paid: 0, owed: 500, net: -500 },
    ]);
    expect(balances.reduce((sum, balance) => sum + balance.net, 0)).toBe(0);
  });

  it('keeps nets reconciling when a stored reference is no longer in the roster', () => {
    const balances = computeBalances([person('a')], [expense('e1', 'a', { b: 500, c: 500 })]);
    expect(Object.keys(netMap(balances)).sort()).toEqual(['a', 'b', 'c']);
    expect(balances.reduce((sum, balance) => sum + balance.net, 0)).toBe(0);
  });
});

describe('settleUp', () => {
  it('returns nothing for empty or already settled ledgers', () => {
    expect(settleUp([])).toEqual([]);
    expect(
      settleUp([
        { personId: 'a', net: 0 },
        { personId: 'b', net: 0 },
      ]),
    ).toEqual([]);
  });

  it('settles a simple two-person debt', () => {
    const result = settleUp([
      { personId: 'a', net: 500 },
      { personId: 'b', net: -500 },
    ]);
    expect(result).toEqual([{ from: 'b', to: 'a', amount: 500 }]);
  });

  it('settles mixed balances and leaves every person at zero', () => {
    const balances: PersonBalance[] = [
      { personId: 'a', paid: 700, owed: 0, net: 700 },
      { personId: 'b', paid: 300, owed: 0, net: 300 },
      { personId: 'c', paid: 0, owed: 500, net: -500 },
      { personId: 'd', paid: 0, owed: 500, net: -500 },
    ];
    const transfers = settleUp(balances);

    expect(transferTotal(transfers)).toBe(1000);
    expect(Object.values(applyTransfers(netMap(balances), transfers))).toEqual([0, 0, 0, 0]);
    expect(transfers.length).toBeLessThanOrEqual(3);
    expect(transfers).toEqual([
      { from: 'c', to: 'a', amount: 500 },
      { from: 'd', to: 'b', amount: 300 },
      { from: 'd', to: 'a', amount: 200 },
    ]);
  });

  it('is deterministic and does not mutate its input', () => {
    const input = [
      { personId: 'c', net: -40 },
      { personId: 'a', net: 60 },
      { personId: 'b', net: -20 },
    ];
    const snapshot = structuredClone(input);

    expect(settleUp(input)).toEqual(settleUp([...input].reverse()));
    expect(input).toEqual(snapshot);
  });

  it.each([
    [500, -200, -300, 0],
    [1000, 800, -600, -900, -300],
    [100, 100, 100, -150, -150],
    [10, -10],
    [50, -20, -30],
    [1, -1, 2, -2, 3, -3],
    [999, 1, -500, -250, -250],
    [0, 0, 0],
    [7, -3, -4, 0, 0],
  ])('satisfies the settlement invariants for nets %j', (...nets) => {
    const balances = nets.map((net, index) => ({
      personId: `p${index}`,
      paid: net > 0 ? net : 0,
      owed: net < 0 ? -net : 0,
      net,
    }));
    const nonZeroPeople = nets.filter((net) => net !== 0).length;
    const transfers = settleUp(balances);
    const after = applyTransfers(netMap(balances), transfers);

    expect(Object.values(after).every((net) => net === 0)).toBe(true);
    expect(transferTotal(transfers)).toBe(nets.filter((net) => net > 0).reduce((sum, net) => sum + net, 0));
    expect(transfers.every((transfer) => transfer.amount > 0)).toBe(true);
    expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZeroPeople - 1));
  });

  it('never exceeds n - 1 payments as generated ledger size grows', () => {
    const roster = [person('a'), person('b'), person('c'), person('d'), person('e')];
    const expenses = [
      expense('e1', 'a', { a: 1000, b: 1000, c: 1000 }),
      expense('e2', 'b', { b: 333, c: 333, d: 334 }),
      expense('e3', 'c', { a: 1, c: 2, d: 3, e: 4 }),
      expense('e4', 'e', { a: 500, b: 0, e: 0 }),
      expense('e5', 'd', { b: 700, d: 300 }),
    ];
    const balances = computeBalances(roster, expenses);
    const nonZeroPeople = balances.filter((balance) => balance.net !== 0).length;
    const transfers = settleUp(balances);

    expect(Object.values(applyTransfers(netMap(balances), transfers)).every((net) => net === 0)).toBe(true);
    expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZeroPeople - 1));
    expect(transfers.length).toBeLessThanOrEqual(roster.length - 1);
  });
});

function transferTotal(transfers: readonly Transfer[]): number {
  return transfers.reduce((sum, transfer) => sum + transfer.amount, 0);
}
