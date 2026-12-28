import type { Shares, Split, SplitMode } from './types';

export type AllocationResult = { shares: Shares } | { error: string };
export type SplitResult = { split: Split } | { error: string };

const BASIS_POINTS = 10_000;
const BASIS_POINTS_BIGINT = BigInt(BASIS_POINTS);

function fail(error: string): { error: string } {
  return { error };
}

function memberError(memberIds: readonly string[]): string | null {
  if (memberIds.length === 0) return 'Select at least one member.';

  const seen = new Set<string>();
  for (const id of memberIds) {
    if (id.length === 0) return 'Each member needs a valid id.';
    if (seen.has(id)) return 'Each member can appear only once.';
    seen.add(id);
  }

  return null;
}

function readNonNegativeInteger(inputs: Record<string, number>, id: string): number | null {
  const value = inputs[id];
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function allocateEqual(amount: number, memberIds: readonly string[]): AllocationResult {
  const base = Math.floor(amount / memberIds.length);
  const remainder = amount % memberIds.length;
  const shares: Shares = {};

  memberIds.forEach((id, index) => {
    shares[id] = base + (index < remainder ? 1 : 0);
  });

  return { shares };
}

function allocatePercentage(
  amount: number,
  memberIds: readonly string[],
  inputs: Record<string, number>,
): AllocationResult {
  const entries: Array<{ id: string; bps: number }> = [];
  let totalBps = 0;

  for (const id of memberIds) {
    const bps = readNonNegativeInteger(inputs, id);
    if (bps === null) {
      return fail('Enter a percentage for every member using at most two decimals.');
    }
    totalBps += bps;
    if (totalBps > BASIS_POINTS) return fail('Percentages must add up to 100%.');
    entries.push({ id, bps });
  }

  if (totalBps !== BASIS_POINTS) return fail('Percentages must add up to 100%.');

  const amountBig = BigInt(amount);
  const parts: Array<{ id: string; floor: number; remainder: bigint; index: number }> = [];
  let allocated = 0;

  entries.forEach(({ id, bps }, index) => {
    const numerator = amountBig * BigInt(bps);
    const floor = numerator / BASIS_POINTS_BIGINT;
    const remainder = numerator % BASIS_POINTS_BIGINT;
    allocated += Number(floor);
    parts.push({ id, floor: Number(floor), remainder, index });
  });

  const leftover = amount - allocated;
  const ranked = [...parts].sort((a, b) => {
    if (a.remainder !== b.remainder) return a.remainder > b.remainder ? -1 : 1;
    return a.index - b.index;
  });
  const bonusIds = new Set(ranked.slice(0, leftover).map((part) => part.id));

  const shares: Shares = {};
  for (const part of parts) {
    shares[part.id] = part.floor + (bonusIds.has(part.id) ? 1 : 0);
  }

  return { shares };
}

function allocateExact(
  amount: number,
  memberIds: readonly string[],
  inputs: Record<string, number>,
): AllocationResult {
  const shares: Shares = {};
  let total = 0;

  for (const id of memberIds) {
    const value = readNonNegativeInteger(inputs, id);
    if (value === null) {
      return fail('Enter exact amounts for every member using at most two decimals.');
    }
    total += value;
    if (total > amount) return fail('Exact amounts must add up to the expense total.');
    shares[id] = value;
  }

  if (total !== amount) return fail('Exact amounts must add up to the expense total.');

  return { shares };
}

/**
 * Turn any supported split into exact member shares in minor units.
 * Inputs are interpreted according to the mode: basis points for percentage,
 * minor units for exact, and ignored for equal.
 */
export function allocate(
  amount: number,
  memberIds: readonly string[],
  mode: SplitMode,
  inputs: Record<string, number> = {},
): AllocationResult {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return fail('Amount must be greater than zero.');
  }

  const invalidMembers = memberError(memberIds);
  if (invalidMembers) return fail(invalidMembers);

  switch (mode) {
    case 'equal':
      return allocateEqual(amount, memberIds);
    case 'percentage':
      return allocatePercentage(amount, memberIds, inputs);
    case 'exact':
      return allocateExact(amount, memberIds, inputs);
    default:
      return fail('Choose a valid split mode.');
  }
}

function pickInputs(
  memberIds: readonly string[],
  inputs: Record<string, number>,
): Record<string, number> {
  const picked: Record<string, number> = {};
  for (const id of memberIds) {
    const value = inputs[id];
    if (typeof value === 'number') picked[id] = value;
  }
  return picked;
}

export function createSplit(
  amount: number,
  memberIds: readonly string[],
  mode: SplitMode,
  inputs: Record<string, number> = {},
): SplitResult {
  const result = allocate(amount, memberIds, mode, inputs);
  if ('error' in result) return result;

  switch (mode) {
    case 'equal':
      return { split: { mode: 'equal', shares: result.shares } };
    case 'percentage':
      return {
        split: {
          mode: 'percentage',
          percentsBps: pickInputs(memberIds, inputs),
          shares: result.shares,
        },
      };
    case 'exact':
      return {
        split: {
          mode: 'exact',
          amounts: pickInputs(memberIds, inputs),
          shares: result.shares,
        },
      };
  }
}
