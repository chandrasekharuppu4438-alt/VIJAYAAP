import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import {
  ensureUserProfile,
  listPublishedDistrictOverrides,
  type CloudDistrictOverride,
  type CloudUserProfile,
} from '../services/firestoreService';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  profile: CloudUserProfile | null;
  isAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  publishedOverrides: Record<string, CloudDistrictOverride>;
  refreshOverrides: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CloudUserProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [publishedOverrides, setPublishedOverrides] = useState<Record<string, CloudDistrictOverride>>({});

  const refreshOverrides = useCallback(async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) {
      setPublishedOverrides({});
      return;
    }
    try {
      const list = await listPublishedDistrictOverrides();
      const map: Record<string, CloudDistrictOverride> = {};
      for (const item of list) {
        map[item.districtId] = item;
      }
      setPublishedOverrides(map);
    } catch {
      // keep existing baseline silently if overrides query fails
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser && nextUser.emailVerified) {
        const isBootAdmin = nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
        try {
          const prof = await ensureUserProfile(
            nextUser.uid,
            nextUser.displayName || nextUser.email || 'AP Analyst',
            isBootAdmin
          );
          setProfile(prof);
        } catch (err) {
          console.error('Profile hydration warning:', err);
          setProfile({
            uid: nextUser.uid,
            displayName: nextUser.displayName || 'VIJAYAAP Analyst',
            organization: 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform',
            role: isBootAdmin ? 'admin' : 'analyst',
          });
        }
        await refreshOverrides();
      } else {
        setProfile(null);
        setPublishedOverrides({});
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [refreshOverrides]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setProfile(null);
      setPublishedOverrides({});
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const isAdmin = Boolean(
    user?.emailVerified &&
      (user.email === BOOTSTRAPPED_ADMIN_EMAIL || profile?.role === 'admin')
  );

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        authBusy,
        authError,
        publishedOverrides,
        refreshOverrides,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
