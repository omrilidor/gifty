import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export interface DownloadProgress {
  received: number;
  /** -1 when the server didn't say. */
  total: number;
}

interface Subscription {
  remove(): void;
}

interface NativeModule {
  versionCode(): number;
  canInstall(): boolean;
  openInstallPermission(): void;
  downloadAndInstall(url: string): Promise<'started'>;
  addListener(event: 'onProgress', listener: (p: DownloadProgress) => void): Subscription;
}

// Missing in Expo Go, in builds made before this module existed, and on other platforms.
const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeModule>('GiftyApkUpdater') : null;

export const apkUpdaterAvailable = !!native;

/** android:versionCode of the installed APK (0 when unknown). */
export function installedVersionCode(): number {
  try {
    return native?.versionCode() ?? 0;
  } catch {
    return 0;
  }
}

/** Gifty may open the installer (the phone's "Install unknown apps" switch is on for Gifty). */
export function canInstallApks(): boolean {
  try {
    return native?.canInstall() ?? false;
  } catch {
    return false;
  }
}

/** Opens Gifty's "Install unknown apps" switch in the phone settings. */
export function openInstallPermission(): void {
  native?.openInstallPermission();
}

/** Downloads the APK and opens the system "Update this app?" window. */
export async function downloadAndInstall(url: string, onProgress?: (p: DownloadProgress) => void): Promise<void> {
  if (!native) throw new Error('Not available in this build');
  const sub = onProgress ? native.addListener('onProgress', onProgress) : undefined;
  try {
    await native.downloadAndInstall(url);
  } finally {
    sub?.remove();
  }
}
