import { describe, expect, it } from 'vitest';
import { LOCK_GRACE_MS, shouldLockOnResume } from './lock';

describe('shouldLockOnResume', () => {
  const t0 = 1_000_000;

  it('does not lock if the app never went to the background', () => {
    expect(shouldLockOnResume(undefined, t0)).toBe(false);
  });

  it('does not lock after a short trip away (e.g. pasting a code elsewhere)', () => {
    expect(shouldLockOnResume(t0, t0 + LOCK_GRACE_MS - 1)).toBe(false);
  });

  it('locks once the grace period has passed', () => {
    expect(shouldLockOnResume(t0, t0 + LOCK_GRACE_MS)).toBe(true);
    expect(shouldLockOnResume(t0, t0 + 10 * LOCK_GRACE_MS)).toBe(true);
  });

  it('locks if the clock moved backwards', () => {
    expect(shouldLockOnResume(t0, t0 - 1)).toBe(true);
  });

  it('respects a custom grace period', () => {
    expect(shouldLockOnResume(t0, t0 + 5, 0)).toBe(true);
  });
});
