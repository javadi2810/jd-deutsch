'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, PRIMARY_ADMIN_EMAIL } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { getUserSubscription } from '@/lib/cloudCatalog';
import { makeInitials } from '@/lib/storage';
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

const AVATAR_PALETTE = ['#4f46e5', '#0284c7', '#059669', '#7c3aed', '#e11d48'];

function pickAvatarColor(uid: string): string {
  let sum = 0;
  for (let i = 0; i < uid.length; i++) sum += uid.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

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

  const ensureUserDocs = useCallback(async (fbUser: User) => {
    if (!fbUser.email || !fbUser.emailVerified) return;
    const displayName = (fbUser.displayName || fbUser.email.split('@')[0] || 'کاربر').slice(0, 120);
    const userPath = `users/${fbUser.uid}`;
    const pubPath = `users/${fbUser.uid}/public/profile`;

    try {
      const userRef = doc(db, 'users', fbUser.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: fbUser.uid,
          email: fbUser.email.slice(0, 200),
          displayName,
          photoURL: (fbUser.photoURL || '').slice(0, 600),
          role: 'learner',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    try {
      const pubRef = doc(db, 'users', fbUser.uid, 'public', 'profile');
      const pubSnap = await getDoc(pubRef);
      if (!pubSnap.exists()) {
        await setDoc(pubRef, {
          uid: fbUser.uid,
          displayName,
          initials: makeInitials(displayName).slice(0, 4),
          avatarColor: pickAvatarColor(fbUser.uid),
          xp: 0,
          streak: 0,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pubPath);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        let adminFlag =
          nextUser.emailVerified === true && nextUser.email === PRIMARY_ADMIN_EMAIL;
        if (!adminFlag && nextUser.emailVerified) {
          try {
            const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
            adminFlag = adminDoc.exists();
          } catch {
            adminFlag = false;
          }
        }
        setIsAdmin(adminFlag);
        // Fire non-blocking profile & subscription provisioning
        void ensureUserDocs(nextUser).catch((e) => {
          console.warn('User profile sync skipped:', e);
        });
        void loadSubscription(nextUser.uid);
      } else {
        setIsAdmin(false);
        setSubscriptionInfo(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserDocs, loadSubscription]);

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
