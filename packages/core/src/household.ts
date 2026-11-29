/**
 * Pairing two phones into one household with a short invite code.
 * The code is the only secret, so it must be hard to guess, easy to read aloud, and short-lived.
 */

/** No 0/O, 1/I/L: easy to read out and type. 31 symbols ^ 8 ≈ 850 billion codes. */
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_LENGTH = 8;
/** Invites stop working after a day. */
export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
/** A household is the two of you. */
export const MAX_MEMBERS = 2;

/** Builds a code from random bytes (pass crypto-quality randomness). */
export function makeInviteCode(randomBytes: Uint8Array): string {
  if (randomBytes.length < INVITE_LENGTH) throw new Error(`Need ${INVITE_LENGTH} random bytes`);
  let code = '';
  for (let i = 0; i < INVITE_LENGTH; i++) {
    // 256 isn't a multiple of 31, so a few symbols are very slightly more likely.
    // Irrelevant for a code that expires in a day.
    code += INVITE_ALPHABET[randomBytes[i]! % INVITE_ALPHABET.length];
  }
  return code;
}

/** "abcd-efgh " → "ABCDEFGH"; undefined when it can't be a valid code. */
export function normalizeInviteCode(input: string): string | undefined {
  const code = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (code.length !== INVITE_LENGTH) return undefined;
  for (const ch of code) if (!INVITE_ALPHABET.includes(ch)) return undefined;
  return code;
}

/** "ABCDEFGH" → "ABCD-EFGH" for display. */
export function formatInviteCode(code: string): string {
  return code.length === INVITE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/**
 * Firestore refuses `undefined` field values. Returns a copy with them removed (also inside
 * arrays and nested objects), so optional card fields can stay optional.
 */
export function withoutUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => withoutUndefined(v)) as T;
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = withoutUndefined(v);
    }
    return out as T;
  }
  return value;
}
