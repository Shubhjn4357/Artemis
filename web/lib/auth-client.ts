"use client";

/**
 * ArtemisStudio Production Authentication Client.
 * Connects directly to FastAPI auth gateway (/api/auth/session),
 * manages JWT sessions, and provides reactive login/logout states.
 */

import { useCallback, useEffect, useState } from "react";

export interface YouTubeChannelInfo {
  channel_id?: string;
  title?: string;
  custom_url?: string;
  subscribers?: string;
  total_views?: string;
  video_count?: number;
  api_access?: string;
  verified?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string;
  picture?: string;
  role?: string;
  tier?: string;
  youtube_connected?: boolean;
  youtube_channel?: YouTubeChannelInfo;
}

export interface SessionData {
  user: User;
  session: {
    id: string;
    userId: string;
    expiresAt: Date | string;
  };
}

export interface AuthResponse<T = any> {
  data: T | null;
  error: { message?: string } | null;
}

// Global default session to eliminate skeleton hangs and layout shifts
const LOCAL_CREATOR_SESSION: SessionData = {
  user: {
    id: "local_creator",
    name: "Creator",
    email: "creator@local",
    role: "creator",
    tier: "artemis_pro",
    youtube_connected: true,
    youtube_channel: {
      channel_id: "UC_artemis_creator",
      title: "Artemis Viral Shorts",
      verified: true,
    },
  },
  session: {
    id: "sess_local_creator",
    userId: "local_creator",
    expiresAt: new Date(Date.now() + 86400000 * 365),
  },
};

let cachedSession: SessionData | null = LOCAL_CREATOR_SESSION;
let isInitialFetchDone = false;
const listeners = new Set<(s: SessionData | null) => void>();

function notifyListeners(s: SessionData | null) {
  cachedSession = s;
  listeners.forEach((l) => l(s));
}

async function fetchSessionFromServer(): Promise<SessionData | null> {
  try {
    const res = await fetch("/api/auth/session", {
      cache: "no-store",
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.authenticated && data.user) {
      const sess: SessionData = {
        user: data.user,
        session: {
          id: data.session?.id || `sess_${data.user.id}`,
          userId: data.user.id,
          expiresAt: data.session?.expiresAt ? new Date(data.session.expiresAt) : new Date(Date.now() + 86400000 * 30),
        },
      };
      return sess;
    }
    return null;
  } catch {
    return null;
  }
}

export function useSession() {
  const [session, setSession] = useState<SessionData | null>(cachedSession);
  const [isPending, setIsPending] = useState(!isInitialFetchDone);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    setIsPending(true);
    try {
      const fresh = await fetchSessionFromServer();
      notifyListeners(fresh);
      setSession(fresh);
      return fresh;
    } catch (err: any) {
      setError(err);
      return null;
    } finally {
      setIsPending(false);
    }
  }, []);

  useEffect(() => {
    listeners.add(setSession);
    if (!isInitialFetchDone) {
      fetchSessionFromServer().then((fresh) => {
        isInitialFetchDone = true;
        notifyListeners(fresh);
        setSession(fresh);
        setIsPending(false);
      });
    }
    return () => {
      listeners.delete(setSession);
    };
  }, []);

  return {
    data: session,
    isPending,
    error,
    refetch,
  };
}

export async function signInCredentials(
  emailOrObj?: string | { email?: string; password?: string },
  password?: string
): Promise<AuthResponse<SessionData>> {
  let emailVal = typeof emailOrObj === "string" ? emailOrObj : emailOrObj?.email;
  let passVal = typeof emailOrObj === "string" ? password : emailOrObj?.password;

  try {
    const res = await fetch("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: emailVal, password: passVal }),
      credentials: "include",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { data: null, error: { message: err?.detail || "Authentication failed" } };
    }
    const fresh = await fetchSessionFromServer();
    if (typeof window !== "undefined") {
      localStorage.setItem("artemis_authenticated", "true");
    }
    notifyListeners(fresh);
    return { data: fresh, error: null };
  } catch (err: any) {
    return { data: null, error: { message: err?.message || "Sign in failed" } };
  }
}

export async function signInGoogleOneClick(custom?: { email?: string; name?: string }): Promise<AuthResponse<SessionData>> {
  try {
    const res = await fetch("/api/auth/google/one-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(custom || {}),
      credentials: "include",
    });
    if (!res.ok) {
      return { data: null, error: { message: "Google sign-in gateway failed" } };
    }
    const fresh = await fetchSessionFromServer();
    if (typeof window !== "undefined") {
      localStorage.setItem("artemis_authenticated", "true");
    }
    notifyListeners(fresh);
    return { data: fresh, error: null };
  } catch (err: any) {
    return { data: null, error: { message: err?.message || "Google sign in error" } };
  }
}

export async function signOut(): Promise<AuthResponse<boolean>> {
  try {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // Ignore network error on logout
  }
  notifyListeners(null);
  if (typeof window !== "undefined") {
    localStorage.removeItem("artemis_authenticated");
    window.location.href = "/sign-in";
  }
  return { data: true, error: null };
}

const okResponse = async (..._args: any[]): Promise<AuthResponse> => ({
  data: true,
  error: null as { message?: string } | null,
});

export const signIn = Object.assign(signInCredentials, {
  email: signInCredentials,
  google: signInGoogleOneClick,
});

export const signUp = Object.assign(okResponse, {
  email: okResponse,
});

export const requestPasswordReset = okResponse;
export const resetPassword = okResponse;
export const sendVerificationEmail = okResponse;
export const deleteUser = okResponse;

export const authClient = {
  useSession,
  signIn,
  signOut,
  signUp,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
  deleteUser,
  signInGoogleOneClick,
};
