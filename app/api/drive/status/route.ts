import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";
import { getSocialConnections } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // 1. Check D1 for Google Drive token if stored
  const conns = await getSocialConnections().catch(() => ({}));
  const driveConn = (conns as Record<string, { accessToken?: string | null; username?: string }>)["google_drive"];
  if (driveConn?.accessToken) {
    return NextResponse.json({
      connected: true,
      source: "cloudflare_d1",
      account: driveConn.username || "Google Drive",
    });
  }

  // 2. Fallback to local backend Drive status if online
  try {
    const backend = await resolveBackendUrl(req);
    const res = await fetch(`${backend}/api/drive/status`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {
    // Backend offline
  }

  return NextResponse.json({ connected: false, source: "none" });
}
