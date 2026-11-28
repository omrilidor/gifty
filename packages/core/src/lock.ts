/** How long the app may sit in the background before it asks for the fingerprint again. */
export const LOCK_GRACE_MS = 60_000;

/**
 * Whether the app should lock when it comes back to the foreground.
 * `backgroundedAt` is when it left the foreground (ms), or undefined if it never did.
 */
export function shouldLockOnResume(
  backgroundedAt: number | undefined,
  now: number,
  graceMs: number = LOCK_GRACE_MS,
): boolean {
  if (backgroundedAt === undefined) return false;
  // A clock that moved backwards is suspicious, so lock.
  if (now < backgroundedAt) return true;
  return now - backgroundedAt >= graceMs;
}
