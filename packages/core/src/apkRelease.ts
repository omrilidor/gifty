/**
 * New-APK updates (for native changes that over-the-air updates can't deliver). Each APK is a
 * GitHub Release on the Gifty repo with two files: Gifty.apk and gifty-update.json (this shape).
 */
export interface ApkRelease {
  /** android.versionCode of the APK; higher than the installed one = newer. */
  versionCode: number;
  /** Human version, e.g. "1.1.0". */
  version: string;
  /** Direct https link to the APK. */
  url: string;
  /** Optional short "what's new". */
  notes?: string;
}

export const APK_REPO = 'omrilidor/gifty';
/** Always the newest release's manifest (GitHub redirects /latest/download/ to it). */
export const APK_MANIFEST_URL = `https://github.com/${APK_REPO}/releases/latest/download/gifty-update.json`;
/** Downloads are only accepted from this repo's releases. */
const ALLOWED_URL_PREFIX = `https://github.com/${APK_REPO}/releases/download/`;

/** Checks a downloaded gifty-update.json; undefined if it's malformed or points somewhere else. */
export function parseApkRelease(json: unknown): ApkRelease | undefined {
  if (!json || typeof json !== 'object') return undefined;
  const o = json as Record<string, unknown>;
  const { versionCode, version, url, notes } = o;
  if (typeof versionCode !== 'number' || !Number.isInteger(versionCode) || versionCode < 1) return undefined;
  if (typeof version !== 'string' || !version.trim()) return undefined;
  if (typeof url !== 'string' || !url.startsWith(ALLOWED_URL_PREFIX) || /[\s"'<>\\]|\.\./.test(url)) return undefined;
  return {
    versionCode,
    version: version.trim().slice(0, 40),
    url,
    ...(typeof notes === 'string' && notes.trim() ? { notes: notes.trim().slice(0, 500) } : {}),
  };
}

/** The release if it's newer than the installed APK. */
export function newerApk(release: ApkRelease | undefined, installedVersionCode: number): ApkRelease | undefined {
  return release && release.versionCode > installedVersionCode ? release : undefined;
}
