import { isFieldVisible } from './conditions';
import { createId } from './ids';
import { createSplit } from './split';
import type { CustomField, CustomValue, Expense, Person, SplitMode } from './types';

export interface GenerateSampleOptions {
  count: number;
  seed?: number;
  people: readonly Person[];
  fields: readonly CustomField[];
  now?: number;
  idPrefix?: string;
}

const TITLE_GROUPS: readonly (readonly string[])[] = [
  [
    'Team dinner',
    'Working lunch',
    'Coffee run',
    'Breakfast pastries',
    'Friday snacks',
    'Client lunch',
    'Takeout order',
    'Bakery treats',
  ],
  [
    'Airport cab',
    'Train tickets',
    'Metro pass',
    'Ride share',
    'Fuel refill',
    'Parking pass',
    'Highway toll',
    'Flight booking',
  ],
  [
    'Printer paper',
    'Desk supplies',
    'Whiteboard markers',
    'USB-C adapters',
    'Notebook pack',
    'Cable ties',
    'Monitor stand',
    'Shipping box',
  ],
  [
    'Cloud hosting',
    'Domain renewal',
    'CI minutes',
    'Design seats',
    'Monitoring plan',
    'Error tracking',
    'Staging database',
    'Password vault',
  ],
  [
    'Electric bill',
    'Fiber internet',
    'Water delivery',
    'Office cleaning',
    'Maintenance fee',
    'Backup generator',
  ],
  [
    'Offsite venue',
    'Workshop kits',
    'Team bowling',
    'Trivia night',
    'Welcome lunch',
    'Conference pass',
  ],
];

const SAMPLE_TITLES: readonly string[] = TITLE_GROUPS.flat();

const AMOUNT_BANDS_MINOR: readonly (readonly [number, number])[] = [
  [12_000, 85_000],
  [85_000, 320_000],
  [320_000, 1_200_000],
  [1_200_000, 4_500_000],
];

const TEXT_WORDS: readonly string[] = [
  'alpha',
  'north',
  'south',
  'metro',
  'client',
  'sprint',
  'launch',
  'onsite',
  'vendor',
  'urgent',
  'approved',
  'shared',
  'receipt',
  'project',
  'field',
  'branch',
];

const DAY_MS = 86_400_000;
const BASIS_POINTS = 10_000;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function randomInt(rng: () => number, minInclusive: number, maxInclusive: number): number {
  return minInclusive + Math.floor(rng() * (maxInclusive - minInclusive + 1));
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)] as T;
}

function toIsoDate(timestampMs: number): string {
  const date = new Date(timestampMs);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function pickSplitMode(rng: () => number): SplitMode {
  const roll = rng();
  if (roll < 0.6) return 'equal';
  if (roll < 0.8) return 'percentage';
  return 'exact';
}

function pickMembers(
  rng: () => number,
  people: readonly Person[],
  payerId: string,
): string[] {
  if (people.length <= 1) return people.map((person) => person.id);

  const minCount = Math.min(2, people.length);
  const maxCount = Math.min(5, people.length);
  const targetCount = randomInt(rng, minCount, maxCount);

  const pool = people.map((person) => person.id);
  const selected: string[] = [];

  if (rng() < 0.8) {
    selected.push(payerId);
  }

  const remaining = pool.filter((id) => id !== selected[0]);
  for (let index = remaining.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    const current = remaining[index] as string;
    remaining[index] = remaining[swapIndex] as string;
    remaining[swapIndex] = current;
  }

  while (selected.length < targetCount && remaining.length > 0) {
    const next = remaining.pop();
    if (next) selected.push(next);
  }

  return selected;
}

function buildPercentageInputs(
  rng: () => number,
  memberIds: readonly string[],
): Record<string, number> {
  const weights = memberIds.map(() => randomInt(rng, 10, 60));
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const inputs: Record<string, number> = {};
  let allocated = 0;

  memberIds.forEach((id, index) => {
    if (index === memberIds.length - 1) {
      inputs[id] = BASIS_POINTS - allocated;
      return;
    }

    const bps = Math.floor(((weights[index] ?? 1) / weightSum) * BASIS_POINTS);
    inputs[id] = bps;
    allocated += bps;
  });

  return inputs;
}

function buildExactInputs(
  rng: () => number,
  amount: number,
  memberIds: readonly string[],
): Record<string, number> {
  const weights = memberIds.map(() => randomInt(rng, 10, 80));
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const inputs: Record<string, number> = {};
  let allocated = 0;

  memberIds.forEach((id, index) => {
    if (index === memberIds.length - 1) {
      inputs[id] = amount - allocated;
      return;
    }

    const share = Math.floor(((weights[index] ?? 1) / weightSum) * amount);
    inputs[id] = share;
    allocated += share;
  });

  return inputs;
}

/**
 * Orders fields so controllers appear before their dependents.
 * Falls back gracefully if a malformed input ever contains a cycle.
 */
function orderFieldsByDependency(fields: readonly CustomField[]): CustomField[] {
  const byId = new Map(fields.map((field) => [field.id, field]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: CustomField[] = [];

  const visit = (field: CustomField) => {
    if (visited.has(field.id) || visiting.has(field.id)) return;
    visiting.add(field.id);

    const controllerId = field.condition?.fieldId;
    if (controllerId) {
      const controller = byId.get(controllerId);
      if (controller) visit(controller);
    }

    visiting.delete(field.id);
    visited.add(field.id);
    ordered.push(field);
  };

  for (const field of fields) visit(field);
  return ordered;
}

function generateFieldValue(
  rng: () => number,
  field: CustomField,
  nowMs: number,
): CustomValue | null {
  switch (field.type) {
    case 'select': {
      if (field.options.length === 0) return null;
      return pick(rng, field.options);
    }
    case 'text': {
      const first = pick(rng, TEXT_WORDS);
      const second = pick(rng, TEXT_WORDS);
      const label = first === second ? first : `${first} ${second}`;
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    case 'number': {
      if (rng() < 0.25) return randomInt(rng, 1, 200) / 10;
      return randomInt(rng, 1, 500);
    }
    case 'date': {
      const offsetDays = randomInt(rng, 0, 364);
      return toIsoDate(nowMs - offsetDays * DAY_MS);
    }
    default:
      return null;
  }
}

function generateAmountMinor(rng: () => number): number {
  const band = pick(rng, AMOUNT_BANDS_MINOR);
  const min = band[0];
  const max = band[1];
  const raw = randomInt(rng, min, max);
  if (rng() < 0.2) return Math.round(raw / 100) * 100;
  return raw;
}

function resolveIdPrefix(explicit?: string): string {
  if (explicit && explicit.length > 0) return explicit;
  return createId('sample');
}

/**
 * Generates realistic expenses deterministically for a given seed and clock.
 * When `idPrefix` is omitted, each call uses a fresh prefix so repeated loads
 * with the same seed never overwrite earlier rows.
 */
export function generateSampleExpenses({
  count,
  seed = 1337,
  people,
  fields,
  now = Date.now(),
  idPrefix,
}: GenerateSampleOptions): Expense[] {
  if (count <= 0 || people.length === 0) return [];

  const rng = mulberry32(seed);
  const prefix = resolveIdPrefix(idPrefix);
  const orderedFields = orderFieldsByDependency(fields);
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  const expenses: Expense[] = new Array(count);

  const dependentControllerIds = new Set<string>();
  for (const field of fields) {
    if (field.condition?.fieldId) {
      dependentControllerIds.add(field.condition.fieldId);
    }
  }

  for (let index = 0; index < count; index += 1) {
    const title = pick(rng, SAMPLE_TITLES);
    const amount = generateAmountMinor(rng);
    const offsetDays = randomInt(rng, 0, 364);
    const createdAt = now - offsetDays * DAY_MS - (count - index);
    const date = toIsoDate(now - offsetDays * DAY_MS);
    const payer = pick(rng, people);
    const memberIds = pickMembers(rng, people, payer.id);
    const mode = pickSplitMode(rng);

    let splitInputs: Record<string, number> = {};
    if (mode === 'percentage') {
      splitInputs = buildPercentageInputs(rng, memberIds);
    } else if (mode === 'exact') {
      splitInputs = buildExactInputs(rng, amount, memberIds);
    }

    const splitResult = createSplit(amount, memberIds, mode, splitInputs);
    const split =
      'error' in splitResult
        ? (() => {
            const fallback = createSplit(amount, memberIds, 'equal');
            if ('error' in fallback) {
              throw new Error(fallback.error);
            }
            return fallback.split;
          })()
        : splitResult.split;

    const custom: Record<string, CustomValue> = {};
    const memo = new Map<string, boolean>();

    for (const field of orderedFields) {
      const visible = isFieldVisible(field, fieldsById, custom, memo);
      if (!visible) continue;

      const isController = dependentControllerIds.has(field.id);
      const shouldFill = field.required || isController || rng() < 0.72;
      if (!shouldFill) continue;

      const value = generateFieldValue(rng, field, now);
      if (value !== null) {
        custom[field.id] = value;
      }
    }

    expenses[index] = {
      id: `${prefix}_${index + 1}`,
      title,
      amount,
      date,
      payerId: payer.id,
      memberIds,
      split,
      custom,
      createdAt,
    };
  }

  return expenses;
}
