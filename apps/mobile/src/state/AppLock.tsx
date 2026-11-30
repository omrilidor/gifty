import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { shouldLockOnResume } from '@gifty/core';
import { authenticateWithDeviceCredential, isDeviceCredentialAvailable } from '../../modules/device-credential';
import { Button } from '../components/ui';
import { t } from '../lib/i18n';
import { getAppLockEnabled, setAppLockEnabled } from '../lib/settings';
import { space, useTheme } from '../lib/theme';

interface AppLockApi {
  /** The user wants the app locked. */
  enabled: boolean;
  /** The phone has a PIN, pattern or password set up, so locking can work. */
  available: boolean;
  /** Turning the lock off asks for authentication first. Returns whether the change was made. */
  setEnabled(enabled: boolean): Promise<boolean>;
}

const AppLockContext = createContext<AppLockApi | null>(null);

type Outcome = 'ok' | 'failed' | 'unavailable';

/**
 * Asks for the phone's own PIN, pattern or password. Fingerprint and face are never offered
 * (owner decision): the native prompt only allows the screen lock.
 */
async function authenticate(): Promise<Outcome> {
  const result = await authenticateWithDeviceCredential(t('lockPrompt'));
  if (result === 'ok') return 'ok';
  // Only let someone in without a check if the phone truly has no screen lock.
  // Any other result (cancel, lockout, error) keeps the app locked.
  return isLockAvailable() ? 'failed' : 'unavailable';
}

function isLockAvailable(): boolean {
  return isDeviceCredentialAvailable();
}

/**
 * Covers the app with a lock screen on start and after it has been in the background
 * for a while. The screens stay mounted underneath, so unlocking returns to where you were.
 */
export function AppLockProvider({ children }: { children: ReactNode }) {
  const c = useTheme();
  const [enabled, setEnabledState] = useState(getAppLockEnabled);
  const [available, setAvailable] = useState(isLockAvailable);
  const [locked, setLocked] = useState(() => enabled && isLockAvailable());
  const [failed, setFailed] = useState(false);
  const authenticating = useRef(false);
  const backgroundedAt = useRef<number | undefined>(undefined);
  const enabledRef = useRef(enabled);
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    try {
      const outcome = await authenticate();
      // State changes only after the prompt answers (not synchronously from the effect that calls this).
      setFailed(outcome === 'failed');
      if (outcome !== 'failed') setLocked(false);
    } catch {
      setFailed(true);
    } finally {
      authenticating.current = false;
    }
  }, []);

  // Ask straight away whenever the lock screen appears.
  useEffect(() => {
    // unlock() only sets state after the PIN/pattern prompt answers, not during this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (locked) void unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // The PIN/pattern prompt is a system screen, which sends the app to the background; ignore that.
      if (authenticating.current) return;
      if (state === 'background') {
        backgroundedAt.current ??= Date.now();
      } else if (state === 'active') {
        // The screen lock may have been added or removed in the phone settings meanwhile.
        const canLock = isLockAvailable();
        setAvailable(canLock);
        const since = backgroundedAt.current;
        backgroundedAt.current = undefined;
        if (canLock && enabledRef.current && shouldLockOnResume(since, Date.now())) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  const setEnabled = useCallback(async (next: boolean) => {
    if (!next) {
      authenticating.current = true;
      try {
        if ((await authenticate()) === 'failed') return false;
      } finally {
        authenticating.current = false;
      }
    }
    await setAppLockEnabled(next);
    setEnabledState(next);
    return true;
  }, []);

  return (
    <AppLockContext.Provider value={{ enabled, available, setEnabled }}>
      {children}
      {locked ? (
        <View style={[StyleSheet.absoluteFill, styles.lock, { backgroundColor: c.bg }]}>
          <Text style={{ fontSize: 56 }}>🔒</Text>
          <Text style={[styles.title, { color: c.text }]}>{t('lockTitle')}</Text>
          {failed ? <Text style={{ color: c.textMuted, textAlign: 'center' }}>{t('lockFailed')}</Text> : null}
          <Button title={t('unlock')} onPress={() => void unlock()} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : null}
    </AppLockContext.Provider>
  );
}

export function useAppLock(): AppLockApi {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used inside AppLockProvider');
  return ctx;
}

const styles = StyleSheet.create({
  lock: { alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, zIndex: 1000, elevation: 1000 },
  title: { fontSize: 22, fontWeight: '800' },
});
