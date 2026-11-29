import { describe, expect, it } from 'vitest';
import {
  INVITE_ALPHABET,
  formatInviteCode,
  makeInviteCode,
  normalizeInviteCode,
  withoutUndefined,
} from './index';

describe('invite codes', () => {
  it('makes 8-symbol codes from the readable alphabet', () => {
    const code = makeInviteCode(new Uint8Array([0, 1, 30, 31, 62, 255, 100, 7]));
    expect(code).toHaveLength(8);
    for (const ch of code) expect(INVITE_ALPHABET).toContain(ch);
    expect(code.startsWith('AB9A')).toBe(true);
  });

  it('refuses too little randomness', () => {
    expect(() => makeInviteCode(new Uint8Array(4))).toThrow();
  });

  it('accepts what people type and rejects junk', () => {
    expect(normalizeInviteCode(' abcd-efgh ')).toBe('ABCDEFGH');
    expect(normalizeInviteCode('ABCD EFGH')).toBe('ABCDEFGH');
    expect(normalizeInviteCode('ABC')).toBeUndefined();
    // O, I and L aren't in the alphabet; they become 0 and 1, which aren't either.
    expect(normalizeInviteCode('OOOOOOOO')).toBeUndefined();
    expect(normalizeInviteCode('ABCD!FGH')).toBeUndefined();
  });

  it('shows codes in two halves', () => {
    expect(formatInviteCode('ABCDEFGH')).toBe('ABCD-EFGH');
  });
});

describe('withoutUndefined', () => {
  it('drops undefined fields at every depth and keeps everything else', () => {
    const out = withoutUndefined({
      a: 1,
      b: undefined,
      c: null,
      d: [{ x: undefined, y: 'y' }],
      e: { f: undefined, g: false },
    });
    expect(out).toEqual({ a: 1, c: null, d: [{ y: 'y' }], e: { g: false } });
    expect('b' in out).toBe(false);
  });
});
