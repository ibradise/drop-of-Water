"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  type User as FirebaseUser,
} from "firebase/auth";
import { getFirebaseAuth, getFirebaseMessaging, isFirebaseConfigured } from "@/lib/firebase/client";
import { setTokenProvider, ApiError } from "@/lib/api/client";
import { usersApi } from "@/lib/api/users";
import { notificationsApi } from "@/lib/api/notifications";
import type { User } from "@/lib/schemas/user";

type AuthState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "needs-onboarding"; firebaseUser: FirebaseUser }
  | { status: "authenticated"; firebaseUser: FirebaseUser; user: User };

type AuthContextValue = {
  state: AuthState;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<FirebaseUser>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshDowProfile: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const firebaseConfigured = isFirebaseConfigured();
  const qc = useQueryClient();
  const [state, setState] = useState<AuthState>(() =>
    firebaseConfigured ? { status: "loading" } : { status: "unauthenticated" },
  );

  const refreshDowProfile = useCallback(async (fb: FirebaseUser) => {
    try {
      const dow = await usersApi.me();
      setState({ status: "authenticated", firebaseUser: fb, user: dow });
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 401) {
        setState({ status: "needs-onboarding", firebaseUser: fb });
      } else {
        console.error("Failed to load DoW profile", err);
        setState({ status: "needs-onboarding", firebaseUser: fb });
      }
    }
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) {
      setTokenProvider(async () => null);
      queueMicrotask(() => setState({ status: "unauthenticated" }));
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setTokenProvider(async () => null);
      queueMicrotask(() => setState({ status: "unauthenticated" }));
      return;
    }

    setTokenProvider(async () => {
      const fb = auth.currentUser;
      if (!fb) return null;
      try {
        return await fb.getIdToken(false);
      } catch (err) {
        console.warn("Failed to get Firebase ID token:", err);
        return null;
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (fb) => {
      if (!fb) {
        setState({ status: "unauthenticated" });
        return;
      }
      await refreshDowProfile(fb);
    });

    return () => unsubscribe();
  }, [firebaseConfigured, refreshDowProfile]);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    const auth = getFirebaseAuth();
    const fb = auth?.currentUser;
    if (!fb) return null;
    try {
      return await fb.getIdToken();
    } catch {
      return null;
    }
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Firebase is not configured");
      await signInWithEmailAndPassword(auth, email, password);
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Firebase is not configured");
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      return cred.user;
    },
    [],
  );

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured");
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (auth) await firebaseSignOut(auth);
    qc.clear();
    setState({ status: "unauthenticated" });
  }, [qc]);

  const resetPassword = useCallback(async (email: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured");
    await sendPasswordResetEmail(auth, email);
  }, []);

  const refreshDowProfilePublic = useCallback(async () => {
    if (state.status !== "needs-onboarding" && state.status !== "authenticated") return;
    await refreshDowProfile(state.firebaseUser);
  }, [refreshDowProfile, state]);

  useFcmAutoRegistration(state, firebaseConfigured);

  return (
    <AuthContext.Provider
      value={{
        state,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        resetPassword,
        refreshDowProfile: refreshDowProfilePublic,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// FCM auto-registration: once a user becomes authenticated, request browser
// permission, get the device token, and POST it to /notifications/device-tokens.
// Runs at most once per session per user. Errors are swallowed — push is
// opt-in and a failure here must never break sign-in.
function useFcmAutoRegistration(state: AuthState, firebaseConfigured: boolean) {
  const lastRegisteredFor = useRef<string | null>(null);

  useEffect(() => {
    if (state.status !== "authenticated") return;
    if (!firebaseConfigured) return;
    if (typeof window === "undefined") return;
    if (typeof Notification === "undefined") return;

    const userKey = state.user.id;
    if (lastRegisteredFor.current === userKey) return;
    lastRegisteredFor.current = userKey;

    (async () => {
      try {
        let permission: NotificationPermission = Notification.permission;
        if (permission === "default") {
          permission = await Notification.requestPermission();
        }
        if (permission !== "granted") return;

        const { getToken } = await import("firebase/messaging");
        const messaging = await getFirebaseMessaging();
        if (!messaging) return;

        const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
        const token = await getToken(messaging, {
          vapidKey: vapidKey || undefined,
          serviceWorkerRegistration: await navigator.serviceWorker.ready,
        });
        if (!token) return;

        await notificationsApi.registerDevice(token);
      } catch (err) {
        // Best-effort. Log only.
        console.warn("FCM auto-registration failed", err);
      }
    })();
  }, [state, firebaseConfigured]);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
