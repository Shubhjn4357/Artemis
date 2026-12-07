import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const requestOrigin = url.origin;
  const redirectTarget = url.searchParams.get("redirect") || "/";

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    const signInUrl = new URL("/sign-in", requestOrigin);
    signInUrl.searchParams.set("error", "google_not_configured");
    if (redirectTarget && redirectTarget !== "/") {
      signInUrl.searchParams.set("redirect", redirectTarget);
    }
    return NextResponse.redirect(signInUrl);
  }

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || `${requestOrigin}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "online",
    prompt: "select_account",
    state: redirectTarget,
  });

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  return NextResponse.redirect(googleAuthUrl);
}
