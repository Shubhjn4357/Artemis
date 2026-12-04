import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { findUserByEmail, registerUser, createSession } from "@/lib/db/repositories/auth";

export const dynamic = "force-dynamic";

function safeRedirectPath(state: string | null): string {
  if (!state || !state.startsWith("/") || state.startsWith("//")) {
    return "/";
  }
  return state;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const requestOrigin = url.origin;
  const code = url.searchParams.get("code");
  const oauthError = url.searchParams.get("error");
  const state = url.searchParams.get("state");
  const redirectTarget = safeRedirectPath(state);

  const failRedirect = (errCode: string) => {
    const signInUrl = new URL("/sign-in", requestOrigin);
    signInUrl.searchParams.set("error", errCode);
    return NextResponse.redirect(signInUrl);
  };

  if (oauthError) {
    return failRedirect(oauthError);
  }
  if (!code) {
    return failRedirect("missing_code");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return failRedirect("google_not_configured");
  }

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || `${requestOrigin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return failRedirect("google_token_exchange_failed");
    }

    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return failRedirect("google_token_exchange_failed");
    }

    const userinfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!userinfoRes.ok) {
      return failRedirect("google_userinfo_failed");
    }

    const userinfo = (await userinfoRes.json()) as {
      email?: string;
      name?: string;
      picture?: string;
    };

    if (!userinfo.email) {
      return failRedirect("google_userinfo_failed");
    }

    let user = await findUserByEmail(userinfo.email);
    if (!user) {
      const displayName = userinfo.name || userinfo.email.split("@")[0];
      user = await registerUser(
        userinfo.email,
        displayName,
        `google_oidc_${crypto.randomUUID()}`
      );
    }

    const { token } = await createSession(user!.id);
    const res = NextResponse.redirect(new URL(redirectTarget, requestOrigin));
    res.cookies.set("artemis_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 86400,
    });

    return res;
  } catch {
    return failRedirect("google_auth_error");
  }
}
