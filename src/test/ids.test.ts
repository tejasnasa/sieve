import { describe, expect, it } from 'vitest';
import { createId } from '../domain/ids';

describe('createId', () => {
  it('returns unique ids with an optional prefix', () => {
    const plain = createId();
    const prefixed = createId('field');

    expect(plain.length).toBeGreaterThan(0);
    expect(prefixed.startsWith('field_')).toBe(true);
    expect(prefixed).not.toBe(plain);
  });

  it('does not collide across many calls', () => {
    const ids = new Set(Array.from({ length: 200 }, () => createId('row')));
    expect(ids.size).toBe(200);
  });
});
