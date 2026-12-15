import { NextRequest, NextResponse } from "next/server";
import { PROVIDER_SPECS, getProviderCredentials, normalizeSocialProvider, upsertSocialConnection } from "@/lib/social-hub";
import { syncFrontendTokensToBackend } from "@/lib/automation-sync";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await params;
  const provider = normalizeSocialProvider(rawProvider);
  const spec = PROVIDER_SPECS[provider];
  if (!spec) {
    return NextResponse.json({ detail: `Unsupported provider: ${provider}` }, { status: 400 });
  }

  const code = req.nextUrl.searchParams.get("code") || "";
  const error = req.nextUrl.searchParams.get("error") || "";
  if (error || !code) {
    const desc = req.nextUrl.searchParams.get("error_description") || error || "Missing authorization code";
    return NextResponse.redirect(new URL(`/social?error=${encodeURIComponent(desc)}`, req.nextUrl.origin));
  }

  const { clientId, clientSecret } = await getProviderCredentials(provider);
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL(`/social?error=${encodeURIComponent(`Missing credentials for ${spec.name}`)}`, req.nextUrl.origin)
    );
  }

  let redirectUri = `${req.nextUrl.origin}/api/social-hub/oauth/${provider}/callback`;
  const stateCookie = req.cookies.get(`social_oauth_${provider}`)?.value;
  if (stateCookie) {
    try {
      const parsed = JSON.parse(stateCookie);
      if (parsed?.redirectUri) redirectUri = String(parsed.redirectUri);
    } catch {
      // use default redirectUri
    }
  }

  const igConfigId = (process.env.INSTAGRAM_CONFIG_ID || "").trim();
  const tokenUrl =
    provider === "instagram-standalone" && igConfigId
      ? "https://graph.facebook.com/v20.0/oauth/access_token"
      : spec.tokenUrl;

  let tokenResp: Response;
  if (tokenUrl.includes("graph.facebook.com")) {
    const q = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code,
    });
    tokenResp = await fetch(`${tokenUrl}?${q.toString()}`, { cache: "no-store" });
  } else {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code,
    });
    tokenResp = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    });
  }

  if (!tokenResp.ok) {
    const errText = await tokenResp.text();
    return NextResponse.redirect(
      new URL(`/social?error=${encodeURIComponent(`OAuth failed: ${errText.slice(0, 180)}`)}`, req.nextUrl.origin)
    );
  }

  const tok = await tokenResp.json();
  const accessToken = String(tok.access_token || "");
  const refreshToken = String(tok.refresh_token || "");
  const expiresInSec = Number(tok.expires_in || 3600);

  let username = spec.name;
  let accountId = provider;
  let avatarUrl = "";
  let apiBase = "https://graph.facebook.com/v20.0";

  if (provider === "youtube" && accessToken) {
    const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (r.ok) {
      const d = await r.json();
      const ch = d?.items?.[0];
      if (ch) {
        accountId = String(ch.id || provider);
        username = ch.snippet?.title || "YouTube Channel";
        avatarUrl = ch.snippet?.thumbnails?.default?.url || "";
      }
    }
  } else if (provider === "twitch" && accessToken) {
    const r = await fetch("https://api.twitch.tv/helix/users", {
      headers: { Authorization: `Bearer ${accessToken}`, "Client-Id": clientId },
    });
    if (r.ok) {
      const d = await r.json();
      const u = d?.data?.[0];
      if (u) {
        accountId = String(u.id || provider);
        username = u.login || u.display_name || "Twitch";
        avatarUrl = u.profile_image_url || "";
      }
    }
  } else if (provider === "instagram-standalone" && accessToken) {
    if (tokenUrl.includes("graph.facebook.com") || accessToken.startsWith("EAA")) {
      const r = await fetch(
        `https://graph.facebook.com/v22.0/me/accounts?fields=id,name,instagram_business_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(accessToken)}`
      );
      if (r.ok) {
        const d = await r.json();
        for (const page of d?.data || []) {
          if (page?.instagram_business_account?.id) {
            accountId = String(page.instagram_business_account.id);
            username = page.instagram_business_account.username || page.name || "Instagram";
            avatarUrl = page.instagram_business_account.profile_picture_url || "";
            break;
          }
        }
      }
      if (accountId === provider && clientId && clientSecret) {
        const dbg = await fetch(
          `https://graph.facebook.com/v22.0/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(`${clientId}|${clientSecret}`)}`
        );
        if (dbg.ok) {
          const dbgJson = await dbg.json();
          const scopes: Array<{ scope?: string; target_ids?: string[] }> = dbgJson?.data?.granular_scopes || [];
          for (const sc of scopes) {
            if (sc.scope?.includes("instagram") && Array.isArray(sc.target_ids) && sc.target_ids.length > 0) {
              accountId = String(sc.target_ids[0]);
              const prof = await fetch(
                `https://graph.facebook.com/v22.0/${accountId}?fields=id,username,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`
              );
              if (prof.ok) {
                const p = await prof.json();
                username = p?.username || "Instagram";
                avatarUrl = p?.profile_picture_url || "";
              }
              break;
            }
          }
        }
      }
    } else {
      apiBase = "https://graph.instagram.com/v20.0";
      const r = await fetch(
        `https://graph.instagram.com/v20.0/me?fields=id,username,account_type&access_token=${encodeURIComponent(accessToken)}`
      );
      if (r.ok) {
        const d = await r.json();
        accountId = String(d?.id || provider);
        username = d?.username || "Instagram";
      }
    }
  } else if (provider === "facebook" && accessToken) {
    const r = await fetch(
      `https://graph.facebook.com/v20.0/me/accounts?fields=id,name&access_token=${encodeURIComponent(accessToken)}`
    );
    if (r.ok) {
      const d = await r.json();
      const page = d?.data?.[0];
      if (page) {
        accountId = String(page.id);
        username = page.name || "Facebook Page";
      }
    }
  }

  await upsertSocialConnection({
    platform: provider,
    username,
    accountId,
    avatarUrl,
    accessToken,
    refreshToken,
    expiresInSec,
    meta: { api_base: apiBase },
  });

  await syncFrontendTokensToBackend(await resolveBackendUrl(req)).catch(() => {});

  const redirectRes = NextResponse.redirect(new URL(`/social?connected=${encodeURIComponent(provider)}`, req.nextUrl.origin));
  redirectRes.cookies.delete(`social_oauth_${provider}`);
  return redirectRes;
}
