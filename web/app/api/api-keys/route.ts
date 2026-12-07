import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const dynamic = "force-dynamic";

const mockApiKeys = [
  {
    id: "key_prod_01",
    name: "Production Studio Client",
    key: "artemis_live_8f93...42b1",
    created_at: new Date(Date.now() - 14 * 86400 * 1000).toISOString(),
    last_used: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
];

export async function GET() {
  return NextResponse.json({ api_keys: mockApiKeys });
}

export async function POST(req: NextRequest) {
  try {
    const { name } = await req.json();
    const rawSecret = `artemis_live_${crypto.randomBytes(24).toString("hex")}`;
    const newKey = {
      id: `key_${Date.now()}`,
      name: name || "Default Key",
      key: `${rawSecret.slice(0, 16)}...${rawSecret.slice(-4)}`,
      secret: rawSecret,
      created_at: new Date().toISOString(),
      last_used: "Never",
    };
    mockApiKeys.unshift(newKey);
    return NextResponse.json({ success: true, api_key: newKey });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to generate API key", detail: err.message }, { status: 500 });
  }
}
