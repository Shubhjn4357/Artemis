import { NextRequest, NextResponse } from "next/server";
import { PROVIDER_SPECS, getProviderCredentials, normalizeSocialProvider } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await params;
  const provider = normalizeSocialProvider(rawProvider);
  const spec = PROVIDER_SPECS[provider];
  if (!spec) {
    return NextResponse.json({ detail: `Unsupported OAuth provider: ${provider}` }, { status: 400 });
  }

  const { clientId, clientSecret } = await getProviderCredentials(provider);
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { detail: `Missing ${spec.envId} / ${spec.envSecret} for ${spec.name}.` },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const origin = req.nextUrl.origin;
  const redirectUri = String(body?.redirect_uri || `${origin}/api/social-hub/oauth/${provider}/callback`);
  const state = crypto.randomUUID().replace(/-/g, "");
  const igConfigId = (process.env.INSTAGRAM_CONFIG_ID || "").trim();

  let authUrl: string;
  if (provider === "instagram-standalone" && igConfigId) {
    const query = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      config_id: igConfigId,
      override_default_response_type: "true",
      state,
    });
    authUrl = `https://www.facebook.com/v20.0/dialog/oauth?${query.toString()}`;
  } else {
    const query = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: provider === "instagram-standalone" ? spec.scopes.join(",") : spec.scopes.join(" "),
      state,
    });
    if (provider === "youtube") {
      query.set("access_type", "offline");
      query.set("prompt", "consent");
    }
    authUrl = `${spec.authUrl}?${query.toString()}`;
  }

  const res = NextResponse.json({ url: authUrl, state });
  res.cookies.set(`social_oauth_${provider}`, JSON.stringify({ state, redirectUri }), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: origin.startsWith("https://"),
  });
  return res;
}
