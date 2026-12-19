'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, authFetch, googleProvider, PRIMARY_ADMIN_EMAIL } from '@/lib/firebase';
import { getUserSubscription } from '@/lib/cloudCatalog';
import type { UserSubscription } from '@/types';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
  subscriptionInfo: UserSubscription | null;
  refreshSubscription: () => Promise<void>;
  authBusy: boolean;
  authError: string | null;
  signInGoogle: () => Promise<User | null>;
  logOut: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  isAdmin: false,
  hasActiveSubscription: false,
  subscriptionInfo: null,
  refreshSubscription: async () => {},
  authBusy: false,
  authError: null,
  signInGoogle: async () => null,
  logOut: async () => {},
  clearAuthError: () => {},
});

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [subscriptionInfo, setSubscriptionInfo] = useState<UserSubscription | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadSubscription = useCallback(async (uid: string) => {
    const sub = await getUserSubscription(uid);
    setSubscriptionInfo(sub);
  }, []);

  const syncUserWithBackend = useCallback(async (fbUser: User) => {
    try {
      const res = await authFetch('/api/auth/me', { method: 'POST' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        isAdmin?: boolean;
        subscription?: UserSubscription | null;
      };
      setIsAdmin(Boolean(data.isAdmin));
      setSubscriptionInfo(data.subscription ?? null);
    } catch (error) {
      console.warn('Backend user sync skipped:', error);
      setIsAdmin(
        fbUser.emailVerified === true && fbUser.email === PRIMARY_ADMIN_EMAIL
      );
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setIsAdmin(
          nextUser.emailVerified === true && nextUser.email === PRIMARY_ADMIN_EMAIL
        );
        void syncUserWithBackend(nextUser);
      } else {
        setIsAdmin(false);
        setSubscriptionInfo(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserWithBackend]);

  const refreshSubscription = useCallback(async () => {
    if (user?.uid) {
      await loadSubscription(user.uid);
    }
  }, [user, loadSubscription]);

  const hasActiveSubscription =
    isAdmin ||
    Boolean(
      subscriptionInfo &&
        subscriptionInfo.status === 'active' &&
        (subscriptionInfo.expiresAt === 0 || subscriptionInfo.expiresAt > Date.now())
    );

  const signInGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      return res.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('پنجره ورود توسط مرورگر مسدود شد. لطفاً اجازه باز کردن پنجره را بدهید.');
      } else {
        setAuthError('ورود با گوگل انجام نشد. لطفاً دوباره تلاش کنید.');
      }
      return null;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const logOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        hasActiveSubscription,
        subscriptionInfo,
        refreshSubscription,
        authBusy,
        authError,
        signInGoogle,
        logOut,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebaseAuth() {
  return useContext(FirebaseContext);
}
