import { NextRequest, NextResponse } from "next/server";
import { getSocialConnections, normalizeSocialProvider } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

async function waitForInstagramContainerReady(
  apiBase: string,
  creationId: string,
  accessToken: string,
): Promise<{ ready: boolean; error?: string }> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const statusRes = await fetch(
      `${apiBase}/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`,
      { cache: "no-store" },
    );
    const data = (await statusRes.json().catch(() => ({}))) as {
      status_code?: string;
      error?: { message?: string };
    };
    const code = String(data.status_code || "").toUpperCase();
    if (code === "FINISHED" || code === "PUBLISHED") {
      return { ready: true };
    }
    if (code === "ERROR" || code === "EXPIRED") {
      return { ready: false, error: `Instagram container failed with status ${code}` };
    }
    if (!statusRes.ok && data.error?.message) {
      return { ready: false, error: data.error.message };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { ready: false, error: "Instagram media container still processing; try again shortly." };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const rawProviders: string[] = Array.isArray(body?.providers) ? body.providers : [];
  const providers = Array.from(new Set(rawProviders.map((p) => normalizeSocialProvider(String(p)))));
  const message = String(body?.message || body?.title || "");
  const videoUrl = String(body?.video_url || "").trim();

  const conns = await getSocialConnections();
  const results = await Promise.all(
    providers.map(async (pid) => {
      const conn = conns[pid];
      if (!conn || !conn.accessToken) {
        return { provider: pid, ok: false, error: `${pid} is not connected` };
      }

      if (pid === "instagram-standalone") {
        if (!videoUrl || !/^https:\/\//i.test(videoUrl)) {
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
        const created = (await createRes.json().catch(() => ({}))) as {
          id?: string;
          error?: { message?: string };
        };
        if (!createRes.ok || !created?.id) {
          return { provider: pid, ok: false, error: created?.error?.message || "Failed to create IG container" };
        }

        const readyState = await waitForInstagramContainerReady(apiBase, String(created.id), conn.accessToken);
        if (!readyState.ready) {
          return { provider: pid, ok: false, error: readyState.error || "IG video container not ready" };
        }

        const pubRes = await fetch(`${apiBase}/${uid}/media_publish`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            creation_id: String(created.id),
            access_token: conn.accessToken,
          }),
        });
        const pubData = (await pubRes.json().catch(() => ({}))) as {
          id?: string;
          error?: { message?: string };
        };
        if (!pubRes.ok) {
          return { provider: pid, ok: false, error: pubData?.error?.message || "Failed to publish IG Reel" };
        }
        return { provider: pid, ok: true, result: pubData };
      }

      return {
        provider: pid,
        ok: false,
        error: "Direct URL cross-post is only available for Instagram Reels; use Autopilot or download MP4 for YouTube.",
      };
    })
  );

  return NextResponse.json({ results });
}
