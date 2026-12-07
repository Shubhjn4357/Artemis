import { NextRequest, NextResponse } from "next/server";
import { listConnectedSocialAccounts, upsertSocialAccount } from "@/lib/db/repositories/social";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const raw = await listConnectedSocialAccounts();
    const connections = raw.map((a) => ({
      id: a.id,
      provider: a.platform,
      platform: a.platform,
      account_name: a.username,
      username: a.username,
      avatar_url: a.avatarUrl,
      is_active: a.isConnected === 1,
      connected_at: a.updatedAt,
    }));
    return NextResponse.json({ connections });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list connections", detail: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const account = await upsertSocialAccount({
      id: body.id || `acc_${Date.now()}`,
      platform: body.platform || body.provider || "youtube",
      username: body.username || body.account_name || "Creator",
      avatarUrl: body.avatar_url,
    });
    return NextResponse.json({ success: true, connection: account });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to connect", detail: err.message }, { status: 500 });
  }
}
