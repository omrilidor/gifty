import Storage from 'expo-sqlite/kv-store';

const APP_LOCK_KEY = 'settings.appLock';

/** App lock is on unless the user turned it off. */
export function getAppLockEnabled(): boolean {
  return Storage.getItemSync(APP_LOCK_KEY) !== '0';
}

export async function setAppLockEnabled(enabled: boolean): Promise<void> {
  await Storage.setItemAsync(APP_LOCK_KEY, enabled ? '1' : '0');
}
