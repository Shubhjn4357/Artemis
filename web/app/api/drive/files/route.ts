import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";
import { getSocialConnections } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const conns = await getSocialConnections().catch(() => ({}));
  const driveConn = (conns as Record<string, { accessToken?: string | null }>)["google_drive"];

  if (driveConn?.accessToken) {
    const r = await fetch(
      "https://www.googleapis.com/drive/v3/files?pageSize=25&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink)&orderBy=modifiedTime desc",
      {
        headers: { Authorization: `Bearer ${driveConn.accessToken}` },
        cache: "no-store",
      }
    );
    if (r.ok) {
      const data = await r.json();
      return NextResponse.json({ files: data.files || [], source: "cloudflare_d1" });
    }
  }

  try {
    const backend = await resolveBackendUrl(req);
    const res = await fetch(`${backend}/api/drive/files`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {
    // Backend offline
  }

  return NextResponse.json({ files: [], offline: true });
}
