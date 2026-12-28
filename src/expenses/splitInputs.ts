export function parsePercentToBps(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;

  const wholePart = Number(match[1]);
  const fractionPart = Number((match[2] ?? '').padEnd(2, '0'));
  const bps = wholePart * 100 + fractionPart;

  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10_000) return null;
  return bps;
}

export function parseExactToMinor(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;

  const wholePart = Number(match[1]);
  const fractionPart = Number((match[2] ?? '').padEnd(2, '0'));
  const minor = wholePart * 100 + fractionPart;

  if (!Number.isSafeInteger(minor) || minor < 0) return null;
  return minor;
}

export function formatBpsToPercent(bps: number): string {
  const whole = Math.floor(bps / 100);
  const fraction = bps % 100;
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(2, '0').replace(/0$/, '')}`;
}

export function formatMinorToInput(minor: number): string {
  const whole = Math.floor(minor / 100);
  const fraction = minor % 100;
  return `${whole}.${String(fraction).padStart(2, '0')}`;
}

export function distributeEvenlyBps(
  memberIds: readonly string[],
): Record<string, string> {
  const result: Record<string, string> = {};
  if (memberIds.length === 0) return result;

  const base = Math.floor(10_000 / memberIds.length);
  const remainder = 10_000 - base * memberIds.length;

  memberIds.forEach((id, index) => {
    const bps = base + (index === 0 ? remainder : 0);
    result[id] = formatBpsToPercent(bps);
  });

  return result;
}
