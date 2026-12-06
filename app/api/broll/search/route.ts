import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const query = (req.nextUrl.searchParams.get("q") || "cinematic").trim();
  const perPage = Math.min(Number(req.nextUrl.searchParams.get("limit") || 8), 20);
  const pexelsKey = (process.env.PEXELS_API_KEY || "").trim();
  const pixabayKey = (process.env.PIXABAY_API_KEY || "").trim();

  const items: Array<{
    id: string;
    provider: string;
    title: string;
    thumbnailUrl: string;
    videoUrl: string;
    width: number;
    height: number;
  }> = [];

  if (pexelsKey) {
    try {
      const r = await fetch(
        `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=${perPage}`,
        { headers: { Authorization: pexelsKey }, cache: "no-store" }
      );
      if (r.ok) {
        const d = await r.json();
        for (const v of d?.videos || []) {
          const hd = (v.video_files || []).find((f: { quality?: string }) => f.quality === "hd") || v.video_files?.[0];
          if (hd?.link) {
            items.push({
              id: `pexels_${v.id}`,
              provider: "pexels",
              title: v.user?.name ? `${query} (${v.user.name})` : query,
              thumbnailUrl: v.image || "",
              videoUrl: hd.link,
              width: Number(v.width || 1080),
              height: Number(v.height || 1920),
            });
          }
        }
      }
    } catch {
      // ignore Pexels transient error
    }
  }

  if (pixabayKey) {
    try {
      const r = await fetch(
        `https://pixabay.com/api/videos/?key=${encodeURIComponent(pixabayKey)}&q=${encodeURIComponent(query)}&per_page=${perPage}`,
        { cache: "no-store" }
      );
      if (r.ok) {
        const d = await r.json();
        for (const v of d?.hits || []) {
          const med = v.videos?.medium || v.videos?.small;
          if (med?.url) {
            items.push({
              id: `pixabay_${v.id}`,
              provider: "pixabay",
              title: v.tags || query,
              thumbnailUrl: v.userImageURL || "",
              videoUrl: med.url,
              width: Number(med.width || 1080),
              height: Number(med.height || 1920),
            });
          }
        }
      }
    } catch {
      // ignore Pixabay transient error
    }
  }

  return NextResponse.json({ query, items, count: items.length });
}
