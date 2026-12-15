import { NextRequest, NextResponse } from "next/server";
import { PROVIDER_SPECS, normalizeSocialProvider, saveProviderCredentials } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const provider = normalizeSocialProvider(String(body?.provider || ""));
  const clientId = String(body?.client_id || "").trim();
  const clientSecret = String(body?.client_secret || "").trim();

  if (!PROVIDER_SPECS[provider]) {
    return NextResponse.json({ detail: `Unsupported provider: ${provider}` }, { status: 400 });
  }
  if (!clientId || !clientSecret) {
    return NextResponse.json({ detail: "Client ID and Client Secret are required" }, { status: 400 });
  }

  await saveProviderCredentials(provider, clientId, clientSecret);
  return NextResponse.json({ ok: true, provider });
}
