"use client";

/**
 * Local-First Studio Authentication Client
 * Provides full stubbed auth client so all SupoClip auth components work without cloud servers.
 */

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string;
}

export interface SessionData {
  user: User;
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
}

export interface AuthResponse<T = any> {
  data: T | null;
  error: { message?: string } | null;
}

const LOCAL_USER: User = {
  id: "local_creator",
  name: "Studio Creator",
  email: "creator@local.studio",
  emailVerified: true,
};

const LOCAL_SESSION: SessionData = {
  user: LOCAL_USER,
  session: {
    id: "sess_local_1",
    userId: LOCAL_USER.id,
    expiresAt: new Date(Date.now() + 86400000 * 365),
  },
};

export function useSession() {
  return {
    data: LOCAL_SESSION,
    isPending: false,
    error: null,
    refetch: async () => LOCAL_SESSION,
  };
}

const okResponse = async (..._args: any[]): Promise<AuthResponse> => ({
  data: true,
  error: null as { message?: string } | null,
});

export const signIn = Object.assign(okResponse, {
  email: okResponse,
});

export const signUp = Object.assign(okResponse, {
  email: okResponse,
});

export const signOut = okResponse;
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
};
