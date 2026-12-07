import { NextResponse } from "next/server";
import { getSocialConnections } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function GET() {
  const conns = await getSocialConnections();
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(conns)) {
    safe[k] = {
      id: v.accountId || k,
      platform: v.platform,
      username: v.username,
      picture: v.avatarUrl,
      updatedAt: v.updatedAt,
    };
  }
  return NextResponse.json({ connections: safe });
}
