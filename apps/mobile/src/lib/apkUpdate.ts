import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { APK_MANIFEST_URL, newerApk, parseApkRelease, type ApkRelease } from '@gifty/core';
import {
  apkUpdaterAvailable,
  canInstallApks,
  downloadAndInstall,
  installedVersionCode,
  openInstallPermission,
} from '../../modules/apk-updater';

/**
 * New-APK updates, for native changes that over-the-air updates can't deliver. The newest GitHub
 * Release of the repo carries Gifty.apk + gifty-update.json (docs/APK_UPDATES.md). Installing it
 * is an Android app update (same signing key), so cards and settings stay.
 */
export type ApkPhase =
  | 'idle'
  | 'checking'
  | 'latest'
  | 'checkError'
  | 'permission' // the user was sent to "Install unknown apps"
  | 'downloading'
  | 'installer' // the system "Update this app?" window is open
  | 'installError';

export interface ApkUpdateState {
  available: boolean;
  installed: number;
  release?: ApkRelease;
  phase: ApkPhase;
  /** 0–1 while downloading, undefined when the size is unknown. */
  progress?: number;
}

const RECHECK_MS = 6 * 60 * 60 * 1000;
let lastCheck = 0;
let state: ApkUpdateState = { available: apkUpdaterAvailable, installed: installedVersionCode(), phase: 'idle' };
const listeners = new Set<() => void>();

function set(patch: Partial<ApkUpdateState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useApkUpdate(): ApkUpdateState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Looks for a newer APK. `manual`: the user tapped "Check", so report "latest" / errors. */
export async function checkForApk(manual = false): Promise<void> {
  if (!state.available || state.phase === 'checking' || state.phase === 'downloading') return;
  lastCheck = Date.now();
  if (manual) set({ phase: 'checking' });
  try {
    const res = await fetch(APK_MANIFEST_URL, { headers: { 'Cache-Control': 'no-cache' } });
    // 404: no release published yet.
    const release = res.ok ? newerApk(parseApkRelease(await res.json()), state.installed) : undefined;
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    set(manual ? { release, phase: release ? 'idle' : 'latest' } : { release });
  } catch {
    if (manual) set({ phase: 'checkError' });
  }
}

/** Downloads the new APK and opens the installer; first asks for the install permission if needed. */
export async function installApk(): Promise<void> {
  const release = state.release;
  if (!release || state.phase === 'downloading') return;
  if (!canInstallApks()) {
    set({ phase: 'permission' });
    openInstallPermission();
    return;
  }
  set({ phase: 'downloading', progress: undefined });
  try {
    await downloadAndInstall(release.url, ({ received, total }) => {
      set({ progress: total > 0 ? Math.min(1, received / total) : undefined });
    });
    set({ phase: 'installer', progress: undefined });
  } catch {
    set({ phase: 'installError', progress: undefined });
  }
}

/** Checks on start and when Gifty comes back (at most every 6 hours). Back from the permission screen → continue. */
export function useCheckForApkOnResume(): void {
  useEffect(() => {
    if (!state.available) return;
    if (!lastCheck) void checkForApk();
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      if (state.phase === 'permission' && canInstallApks()) void installApk();
      else if (Date.now() - lastCheck > RECHECK_MS) void checkForApk();
    });
    return () => sub.remove();
  }, []);
}
