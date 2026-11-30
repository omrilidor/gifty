import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

/** What happened when the phone's screen lock was asked for. */
export type CredentialResult = 'ok' | 'cancel' | 'not_enrolled' | 'lockout' | 'busy' | 'error';

interface NativeModule {
  isAvailable(): boolean;
  authenticate(title: string): Promise<CredentialResult>;
}

// Missing in Expo Go and on other platforms; then the lock can't be used.
const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeModule>('GiftyDeviceCredential') : null;

/** The module is in this build and the phone has a PIN, pattern or password. */
export function isDeviceCredentialAvailable(): boolean {
  try {
    return native?.isAvailable() ?? false;
  } catch {
    return false;
  }
}

/** Shows the system screen-lock prompt (PIN / pattern / password only, never fingerprint or face). */
export async function authenticateWithDeviceCredential(title: string): Promise<CredentialResult> {
  if (!native) return 'not_enrolled';
  return native.authenticate(title);
}
