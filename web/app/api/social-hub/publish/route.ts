import { NextRequest, NextResponse } from "next/server";
import { getSocialConnections } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const providers: string[] = Array.isArray(body?.providers) ? body.providers : [];
  const message = String(body?.message || body?.title || "");
  const videoUrl = String(body?.video_url || "");

  const conns = await getSocialConnections();
  const results = await Promise.all(
    providers.map(async (pid) => {
      const conn = conns[pid];
      if (!conn || !conn.accessToken) {
        return { provider: pid, ok: false, error: `${pid} is not connected` };
      }

      if (pid === "instagram-standalone") {
        if (!videoUrl) {
          return { provider: pid, ok: false, error: "Instagram Reels requires a public HTTPS video_url" };
        }
        const uid = conn.accountId;
        if (!uid || uid === "instagram-standalone") {
          return { provider: pid, ok: false, error: "Instagram account ID missing — reconnect Instagram" };
        }
        const apiBase = conn.accessToken.startsWith("EAA")
          ? "https://graph.facebook.com/v20.0"
          : "https://graph.instagram.com/v20.0";

        const createRes = await fetch(`${apiBase}/${uid}/media`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            media_type: "REELS",
            video_url: videoUrl,
            caption: message,
            access_token: conn.accessToken,
          }),
        });
        const created = await createRes.json();
        if (!createRes.ok || !created?.id) {
          return { provider: pid, ok: false, error: created?.error?.message || "Failed to create IG container" };
        }

        const pubRes = await fetch(`${apiBase}/${uid}/media_publish`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            creation_id: String(created.id),
            access_token: conn.accessToken,
          }),
        });
        const pubData = await pubRes.json();
        return { provider: pid, ok: pubRes.ok, result: pubData };
      }

      return { provider: pid, ok: true, status: "queued", handle: conn.username };
    })
  );

  return NextResponse.json({ results });
}
