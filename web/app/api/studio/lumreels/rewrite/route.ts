import { NextRequest, NextResponse } from "next/server";
import catalog from "@/lib/lumreels-catalog.json";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { script?: string; template_id?: string };
    const scriptText = String(body.script || "").trim();
    const tid = String(body.template_id || "049").replace(/^lumreels_/, "").trim() || "049";
    if (!scriptText) {
      return NextResponse.json({ ok: false, error: "script is required" }, { status: 400 });
    }
    const tpl = (catalog as Array<Record<string, unknown>>).find((t) => t.id === tid);
    const sentences = scriptText
      .replace(/\n+/g, ". ")
      .split(".")
      .map((s) => s.trim())
      .filter(Boolean);
    const lines = sentences.length > 0 ? sentences.slice(0, 6) : [scriptText];
    const scenes = lines.map((line, idx) => ({
      scene_index: idx + 1,
      purpose: idx === 0 ? "hook" : idx === lines.length - 1 ? "payoff" : "beat",
      narration: line,
      duration_sec: Math.max(3.5, Math.min(9.0, Number((line.split(/\s+/).length / 2.2).toFixed(2)))),
    }));

    return NextResponse.json({
      ok: true,
      template_id: tid,
      template_name: String(tpl?.name_en || tpl?.name || `Style #${tid}`),
      scenes,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload" }, { status: 400 });
  }
}
