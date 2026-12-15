import { NextRequest, NextResponse } from "next/server";
import { PROVIDER_SPECS, normalizeSocialProvider, upsertSocialConnection } from "@/lib/social-hub";
import { syncFrontendTokensToBackend } from "@/lib/automation-sync";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const provider = normalizeSocialProvider(String(body?.provider || ""));
  const accessToken = String(body?.access_token || "").trim();

  if (!PROVIDER_SPECS[provider]) {
    return NextResponse.json({ detail: `Unsupported provider: ${provider}` }, { status: 400 });
  }
  if (!accessToken) {
    return NextResponse.json({ detail: "Access token is required" }, { status: 400 });
  }

  let username = provider;
  let accountId = provider;
  let avatarUrl = "";
  let apiBase = "https://graph.facebook.com/v20.0";

  if (provider === "instagram-standalone") {
    if (accessToken.startsWith("EAA")) {
      const r = await fetch(
        `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,instagram_business_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(accessToken)}`
      );
      if (r.ok) {
        const d = await r.json();
        for (const page of d?.data || []) {
          if (page?.instagram_business_account?.id) {
            accountId = String(page.instagram_business_account.id);
            username = page.instagram_business_account.username || page.name || provider;
            avatarUrl = page.instagram_business_account.profile_picture_url || "";
            break;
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
        username = d?.username || provider;
      }
    }
  }

  await upsertSocialConnection({
    platform: provider,
    username,
    accountId,
    avatarUrl,
    accessToken,
    expiresInSec: 60 * 24 * 3600,
    meta: { api_base: apiBase, source: "direct_token" },
  });

  await syncFrontendTokensToBackend(await resolveBackendUrl(req)).catch(() => {});

  return NextResponse.json({
    status: "connected",
    account: { id: accountId, platform: provider, username, picture: avatarUrl },
  });
}
