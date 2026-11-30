/** Minimal Firestore REST encoding (https://firebase.google.com/docs/firestore/reference/rest). */

export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values: FirestoreValue[] } }
  | { mapValue: { fields: Record<string, FirestoreValue> } };

export function toValue(v: unknown): FirestoreValue {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.filter((x) => x !== undefined).map(toValue) } };
  if (typeof v === 'object') return { mapValue: { fields: toFields(v as Record<string, unknown>) } };
  throw new Error(`Can't store ${typeof v} in Firestore`);
}

/** Object → Firestore `fields`; undefined values are left out. */
export function toFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const out: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = toValue(v);
  return out;
}

/** The REST URL that creates `collectionPath/documentId` (fails with 409 if it exists). */
export function createUrl(projectId: string, collectionPath: string, documentId: string): string {
  return (
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/` +
    `${collectionPath.split('/').map(encodeURIComponent).join('/')}?documentId=${encodeURIComponent(documentId)}`
  );
}
