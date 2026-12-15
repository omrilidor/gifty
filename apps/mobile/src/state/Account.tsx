import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Constants from 'expo-constants';
import Storage from 'expo-sqlite/kv-store';
import type { User } from '@react-native-firebase/auth';
import { normalizeInviteCode } from '@gifty/core';
import type { Household, JoinResult } from '../data/household';

/**
 * Who is signed in and which household's cards to show.
 *
 * Sharing is optional: without signing in, cards stay on this phone (Phase 1 behaviour).
 * Firebase is only loaded when the build has a google-services.json (see app.config.js), so a
 * build without one still works.
 */
const webClientId = Constants.expoConfig?.extra?.googleWebClientId as string | undefined;
export const sharingAvailable = !!webClientId;

/** Remembered so the shared list shows at once, even offline, before Firestore answers. */
const HOUSEHOLD_KEY = 'account.householdId';

type SignInResult = 'ok' | 'cancelled' | 'setup' | 'noPlayServices' | 'error';

interface AccountApi {
  available: boolean;
  /** False until the first auth state is known. */
  ready: boolean;
  user: User | null;
  /** The household whose cards are shown; null = cards on this phone only. */
  householdId: string | null;
  members: number;
  signIn(): Promise<SignInResult>;
  signOut(): Promise<void>;
  createHousehold(): Promise<void>;
  createInvite(): Promise<{ code: string; expiresAt: Date }>;
  join(input: string): Promise<JoinResult>;
}

const AccountContext = createContext<AccountApi | null>(null);

// Loaded lazily so a build without Firebase never touches the native modules.
const auth = () => require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth');
const google = () =>
  require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
const hh = () => require('../data/household') as typeof import('../data/household');
const migrate = () => require('../data/migrate') as typeof import('../data/migrate');

export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!sharingAvailable);
  const [user, setUser] = useState<User | null>(null);
  const [householdId, setHouseholdId] = useState<string | null>(() =>
    sharingAvailable ? Storage.getItemSync(HOUSEHOLD_KEY) : null,
  );
  const [members, setMembers] = useState(0);

  const applyHousehold = useCallback(async (h: Household | null) => {
    if (h) {
      await Storage.setItemAsync(HOUSEHOLD_KEY, h.id);
      setMembers(h.members.length);
    } else {
      await Storage.removeItemAsync(HOUSEHOLD_KEY);
    }
    setHouseholdId(h?.id ?? null);
    if (h) void migrate().uploadLocalCards(h.id).catch(() => undefined);
  }, []);

  // Follow the signed-in user, and find their household.
  useEffect(() => {
    if (!sharingAvailable) return;
    google().GoogleSignin.configure({ webClientId });
    const { getAuth, onAuthStateChanged } = auth();
    return onAuthStateChanged(getAuth(), (u) => {
      setUser(u);
      setReady(true);
      if (!u) {
        void applyHousehold(null);
        return;
      }
      hh()
        .findHousehold(u.uid)
        .then((h) => applyHousehold(h))
        // Offline: keep the remembered household.
        .catch(() => undefined);
    });
  }, [applyHousehold]);

  // Live member count, so the inviter sees when the partner joins.
  useEffect(() => {
    if (!householdId || !user) return;
    return hh().watchHousehold(householdId, (h) => {
      if (h) setMembers(h.members.length);
    });
  }, [householdId, user]);

  const api = useMemo<AccountApi>(
    () => ({
      available: sharingAvailable,
      ready,
      user,
      householdId: user || !ready ? householdId : null,
      members,
      async signIn() {
        const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = google();
        try {
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
          const res = await GoogleSignin.signIn();
          if (!isSuccessResponse(res)) return 'cancelled';
          const { getAuth, GoogleAuthProvider, signInWithCredential } = auth();
          await signInWithCredential(getAuth(), GoogleAuthProvider.credential(res.data.idToken));
          return 'ok';
        } catch (e) {
          if (isErrorWithCode(e)) {
            if (e.code === statusCodes.SIGN_IN_CANCELLED) return 'cancelled';
            if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return 'noPlayServices';
            // "DEVELOPER_ERROR" (10): this app's SHA-1 isn't registered in Firebase.
            if (String(e.code) === '10' || /DEVELOPER_ERROR/.test(String(e.message))) return 'setup';
          }
          return 'error';
        }
      },
      async signOut() {
        const { getAuth, signOut } = auth();
        // Stop the other phone's "new card" notifications reaching this phone. Firestore only answers
        // once the server has it, so don't wait long when offline.
        if (user && householdId) {
          const { removeDevice } = require('../data/devices') as typeof import('../data/devices');
          const removed = removeDevice(householdId, user.uid).catch(() => undefined);
          await Promise.race([removed, new Promise((resolve) => setTimeout(resolve, 3000))]);
        }
        await google().GoogleSignin.signOut().catch(() => undefined);
        await signOut(getAuth());
      },
      async createHousehold() {
        if (!user) throw new Error('Not signed in');
        await applyHousehold(await hh().createHousehold(user.uid));
      },
      async createInvite() {
        if (!user || !householdId) throw new Error('No household');
        return hh().createInvite(user.uid, householdId);
      },
      async join(input) {
        if (!user) throw new Error('Not signed in');
        const code = normalizeInviteCode(input);
        if (!code) return 'invalid';
        const result = await hh().joinHousehold(user.uid, code);
        if (result === 'joined') await applyHousehold(await hh().findHousehold(user.uid));
        return result;
      },
    }),
    [ready, user, householdId, members, applyHousehold],
  );

  return <AccountContext.Provider value={api}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountApi {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside <AccountProvider>');
  return ctx;
}
