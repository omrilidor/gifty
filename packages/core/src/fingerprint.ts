/**
 * Stable, platform-independent fingerprint of a message (FNV-1a, 64-bit as hex).
 * Used only to detect duplicates, not for security. Whitespace and case are normalised
 * so the same SMS forwarded or re-formatted still matches.
 */
export function fingerprint(...parts: (string | undefined)[]): string {
  const text = parts
    .filter((p): p is string => !!p)
    .join('\u0000')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x811c9dc5 | 1) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}
