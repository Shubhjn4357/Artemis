import { NextResponse } from "next/server";
import { getSocialConnections } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function GET() {
  const conns = await getSocialConnections();
  const metrics = await Promise.all(
    Object.values(conns).map(async (conn) => {
      const base = {
        provider: conn.platform,
        connected: true,
        handle: conn.username,
        followers: 0,
        views: 0,
      };
      try {
        if (conn.platform === "youtube" && conn.accessToken) {
          const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", {
            headers: { Authorization: `Bearer ${conn.accessToken}` },
          });
          if (r.ok) {
            const d = await r.json();
            const stats = d?.items?.[0]?.statistics;
            if (stats) {
              return {
                ...base,
                followers: Number(stats.subscriberCount || 0),
                views: Number(stats.viewCount || 0),
              };
            }
          }
        }
        if (conn.platform === "instagram-standalone" && conn.accessToken && conn.accountId && conn.accountId !== "instagram-standalone") {
          const apiBase = conn.accessToken.startsWith("EAA")
            ? "https://graph.facebook.com/v20.0"
            : "https://graph.instagram.com/v20.0";
          const r = await fetch(
            `${apiBase}/${conn.accountId}?fields=followers_count,media_count&access_token=${encodeURIComponent(conn.accessToken)}`
          );
          if (r.ok) {
            const d = await r.json();
            return {
              ...base,
              followers: Number(d?.followers_count || 0),
              posts: Number(d?.media_count || 0),
            };
          }
        }
      } catch (err: unknown) {
        return { ...base, error: err instanceof Error ? err.message : "Analytics fetch failed" };
      }
      return base;
    })
  );

  return NextResponse.json({ metrics });
}
