import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiRequest } from '../lib/api.ts';

export interface AppUserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'collector';
  workspaceOwnerUid: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  appUser: AppUserProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [appUser, setAppUser] = useState<AppUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setAppUser(null);
        setLoading(false);
        return;
      }

      try {
        setAuthError(null);
        const res = await apiRequest<{ user: AppUserProfile }>('/api/me');
        setAppUser(res.user);
      } catch (err: unknown) {
        console.error('Failed to sync profile:', err);
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify session.'
        );
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      setAuthError(null);
      setLoading(true);
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: unknown) {
      setLoading(false);
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in failed.'
      );
    }
  };

  const logout = async () => {
    await signOut(auth);
    setAppUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        loading,
        authError,
        signInWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
