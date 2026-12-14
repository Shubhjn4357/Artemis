import { NextRequest, NextResponse } from "next/server";
import catalog from "@/lib/lumreels-catalog.json";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const category = (searchParams.get("category") || "").trim().toLowerCase();

  const items = (catalog as Array<Record<string, unknown>>).filter((item) => {
    if (category && category !== "all" && String(item.category || "").toLowerCase() !== category) {
      return false;
    }
    if (!q) return true;
    const hay = `${item.id || ""} ${item.name_en || ""} ${item.name || ""} ${item.blurb || ""} ${item.genre || ""}`.toLowerCase();
    return hay.includes(q);
  });

  return NextResponse.json({ ok: true, count: items.length, templates: items });
}
