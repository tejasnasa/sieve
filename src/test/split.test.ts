import { describe, expect, it } from 'vitest';
import { allocate, createSplit } from '../domain/split';
import type { AllocationResult, SplitResult } from '../domain/split';
import type { Shares } from '../domain/types';

const [A, B, C] = ['a', 'b', 'c'] as const;

function sharesOf(result: AllocationResult): Shares {
  if ('error' in result) throw new Error(`Expected shares, got: ${result.error}`);
  return result.shares;
}

function errorOf(result: AllocationResult | SplitResult): string {
  if (!('error' in result)) throw new Error('Expected an error result');
  return result.error;
}

function total(shares: Shares): number {
  return Object.values(shares).reduce((sum, value) => sum + value, 0);
}

describe('allocate - equal', () => {
  it('splits evenly when the amount divides cleanly', () => {
    expect(sharesOf(allocate(10000, [A, B], 'equal'))).toEqual({ a: 5000, b: 5000 });
  });

  it('gives remainder units to the earliest members in selection order', () => {
    const shares = sharesOf(allocate(100, [A, B, C], 'equal'));
    expect(shares).toEqual({ a: 34, b: 33, c: 33 });
    expect(total(shares)).toBe(100);
  });

  it('assigns multiple remainder units deterministically', () => {
    expect(sharesOf(allocate(101, [A, B, C], 'equal'))).toEqual({ a: 34, b: 34, c: 33 });
  });

  it('handles a single member and ignores extra inputs', () => {
    expect(sharesOf(allocate(999, [A], 'equal', { a: 5000, b: 5000 }))).toEqual({ a: 999 });
  });

  it('rejects zero members, duplicates, and invalid amounts', () => {
    expect('error' in allocate(100, [], 'equal')).toBe(true);
    expect('error' in allocate(100, [A, A], 'equal')).toBe(true);
    expect('error' in allocate(0, [A], 'equal')).toBe(true);
    expect('error' in allocate(-5, [A], 'equal')).toBe(true);
    expect('error' in allocate(10.5, [A], 'equal')).toBe(true);
  });
});

describe('allocate - percentage', () => {
  it('allocates exact basis points', () => {
    const shares = sharesOf(allocate(10000, [A, B, C], 'percentage', { a: 5000, b: 3000, c: 2000 }));
    expect(shares).toEqual({ a: 5000, b: 3000, c: 2000 });
  });

  it('uses largest remainder to keep the total exact', () => {
    const shares = sharesOf(
      allocate(100, [A, B, C], 'percentage', { a: 3333, b: 3333, c: 3334 }),
    );
    expect(shares).toEqual({ a: 33, b: 33, c: 34 });
    expect(total(shares)).toBe(100);
  });

  it('breaks remainder ties by member order', () => {
    const shares = sharesOf(
      allocate(101, [A, B, C], 'percentage', { a: 3334, b: 3333, c: 3333 }),
    );
    expect(shares).toEqual({ a: 34, b: 34, c: 33 });
    expect(total(shares)).toBe(101);
  });

  it('allows zero-share members', () => {
    expect(sharesOf(allocate(1000, [A, B], 'percentage', { a: 10000, b: 0 }))).toEqual({
      a: 1000,
      b: 0,
    });
  });

  const invalidPercentages: Array<[inputs: Record<string, number>, label: string]> = [
    [{ a: 9999, b: 0 }, 'under 100%'],
    [{ a: 10001, b: 0 }, 'over 100%'],
    [{ a: 5000 }, 'missing member'],
    [{ a: -1, b: 10001 }, 'negative member'],
    [{ a: 5000.5, b: 4999.5 }, 'fractional basis points'],
  ];

  it.each(invalidPercentages)('rejects invalid percentages (%#: %s)', (inputs) => {
    const result = allocate(10000, Object.keys(inputs), 'percentage', inputs);
    expect('error' in result).toBe(true);
  });

  it('is not fooled by extra non-member inputs', () => {
    const shares = sharesOf(allocate(1000, [A, B], 'percentage', { a: 10000, b: 0, c: 5000 }));
    expect(shares).toEqual({ a: 1000, b: 0 });
  });

  it('keeps exact totals for very large safe amounts', () => {
    const amount = Number.MAX_SAFE_INTEGER;
    const shares = sharesOf(
      allocate(amount, [A, B, C], 'percentage', { a: 3334, b: 3333, c: 3333 }),
    );
    expect(total(shares)).toBe(amount);
    expect(Object.values(shares).every((value) => Number.isSafeInteger(value))).toBe(true);
  });

  it('sums exactly across a range of amounts and splits', () => {
    const splits: Array<Record<string, number>> = [
      { a: 3333, b: 3333, c: 3334 },
      { a: 1, b: 9999 },
      { a: 5000, b: 5000 },
      { a: 1234, b: 2345, c: 3456, d: 2965 },
      { a: 0, b: 10000 },
    ];

    for (const inputs of splits) {
      const members = Object.keys(inputs);
      for (let amount = 1; amount <= 150; amount += 1) {
        const shares = sharesOf(allocate(amount, members, 'percentage', inputs));
        expect(total(shares)).toBe(amount);
      }
    }
  });
});

describe('allocate - exact', () => {
  it('accepts exact inputs and zero shares', () => {
    const shares = sharesOf(
      allocate(1000, [A, B, C], 'exact', { a: 600, b: 400, c: 0 }),
    );
    expect(shares).toEqual({ a: 600, b: 400, c: 0 });
  });

  it('rejects totals that are short or over', () => {
    expect('error' in allocate(1000, [A, B], 'exact', { a: 600, b: 399 })).toBe(true);
    expect('error' in allocate(1000, [A, B], 'exact', { a: 600, b: 401 })).toBe(true);
  });

  it('rejects missing, negative, or fractional inputs', () => {
    expect(errorOf(allocate(1000, [A, B], 'exact', { a: 1000 }))).toMatch(/every member/i);
    expect('error' in allocate(1000, [A], 'exact', { a: -1000 })).toBe(true);
    expect('error' in allocate(1000, [A], 'exact', { a: 1000.5 })).toBe(true);
  });
});

describe('createSplit', () => {
  it('stores only the shares for an equal split', () => {
    const result = createSplit(100, [A, B, C], 'equal');
    expect('error' in result).toBe(false);
    if ('split' in result) {
      expect(result.split).toEqual({
        mode: 'equal',
        shares: { a: 34, b: 33, c: 33 },
      });
    }
  });

  it('keeps member inputs and shares for percentage and exact splits', () => {
    const percentage = createSplit(100, [A, B], 'percentage', { a: 6000, b: 4000, c: 5000 });
    expect('split' in percentage && percentage.split).toEqual({
      mode: 'percentage',
      percentsBps: { a: 6000, b: 4000 },
      shares: { a: 60, b: 40 },
    });

    const exact = createSplit(100, [A, B], 'exact', { a: 70, b: 30, c: 99 });
    expect('split' in exact && exact.split).toEqual({
      mode: 'exact',
      amounts: { a: 70, b: 30 },
      shares: { a: 70, b: 30 },
    });
  });

  it('passes allocation errors through', () => {
    expect(errorOf(createSplit(100, [A, B], 'exact', { a: 40, b: 40 }))).toMatch(/total/i);
  });
});
