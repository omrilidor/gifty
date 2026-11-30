import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

/**
 * Over-the-air updates (EAS Update). Off in development, in Expo Go, and in builds made without
 * the private expo-project.json (see app.config.js and docs/OTA_UPDATES.md).
 */
export const updatesEnabled = Updates.isEnabled;

/** expo-updates checks by itself on every cold start; this adds a check when the app comes back. */
const RECHECK_MS = 60 * 60 * 1000;
let lastCheck = Date.now();
let running: Promise<'downloaded' | 'latest'> | undefined;

/**
 * Asks the update server for a newer version and downloads it. Once downloaded, `useUpdates()`
 * reports `isUpdatePending` and the next start (or `restartToUpdate`) runs it.
 */
export function checkForUpdate(): Promise<'downloaded' | 'latest'> {
  running ??= (async () => {
    try {
      lastCheck = Date.now();
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable && !result.isRollBackToEmbedded) return 'latest';
      await Updates.fetchUpdateAsync();
      return 'downloaded' as const;
    } finally {
      running = undefined;
    }
  })();
  return running;
}

export function restartToUpdate(): Promise<void> {
  return Updates.reloadAsync();
}

/** Quietly checks for a new version when Gifty returns to the foreground (at most once an hour). */
export function useCheckForUpdatesOnResume(): void {
  useEffect(() => {
    if (!updatesEnabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastCheck > RECHECK_MS) {
        checkForUpdate().catch(() => {
          // Offline or the server is unreachable: try again next time.
        });
      }
    });
    return () => sub.remove();
  }, []);
}
