import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import { listAutoDmRulesAndLogs } from "@/lib/instagram-autodm";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await listAutoDmRulesAndLogs();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  await ensureDatabase();
  const body = await req.json().catch(() => ({}));
  const name = String(body?.name || "Instagram AutoDM Rule").trim();
  const dmText = String(body?.dmText || "").trim();
  if (!dmText) {
    return NextResponse.json({ error: "DM message text is required" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const id = `rule_${crypto.randomUUID().slice(0, 10)}`;
  const keywords = Array.isArray(body?.keywords)
    ? body.keywords.map((k: unknown) => String(k).trim()).filter(Boolean)
    : String(body?.keywords || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);

  const publicVariations = Array.isArray(body?.publicReplyVariations)
    ? body.publicReplyVariations.map((v: unknown) => String(v).trim()).filter(Boolean)
    : String(body?.publicReplyVariations || "")
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean);

  const record = {
    id,
    name,
    mediaId: String(body?.mediaId || "ALL"),
    mediaTitle: String(body?.mediaTitle || ""),
    mediaThumbnail: String(body?.mediaThumbnail || ""),
    triggerType: String(body?.triggerType || "keyword_comment"),
    keywordsJson: JSON.stringify(keywords),
    matchMode: String(body?.matchMode || "contains"),
    requireFollow: body?.requireFollow ? 1 : 0,
    followPromptText: String(
      body?.followPromptText ||
        "Hey! Please follow our page first, then tap 'I'm Following' below to unlock your link."
    ),
    publicReplyEnabled: body?.publicReplyEnabled ? 1 : 0,
    publicReplyVariationsJson: JSON.stringify(publicVariations),
    dmText,
    dmButtonLabel: String(body?.dmButtonLabel || ""),
    dmButtonUrl: String(body?.dmButtonUrl || ""),
    isActive: 1,
    triggeredCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  await database.insert(activeSchema.autoDmRules).values(record);
  return NextResponse.json({ ok: true, rule: record });
}

export async function PATCH(req: NextRequest) {
  await ensureDatabase();
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || "").trim();
  if (!id) {
    return NextResponse.json({ error: "Rule id is required" }, { status: 400 });
  }
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (typeof body.isActive === "boolean") updates.isActive = body.isActive ? 1 : 0;
  if (typeof body.requireFollow === "boolean") updates.requireFollow = body.requireFollow ? 1 : 0;
  if (typeof body.dmText === "string") updates.dmText = body.dmText.trim();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  await database.update(activeSchema.autoDmRules).set(updates).where(eq(activeSchema.autoDmRules.id, id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  await ensureDatabase();
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Rule id is required" }, { status: 400 });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  await database.delete(activeSchema.autoDmRules).where(eq(activeSchema.autoDmRules.id, id));
  return NextResponse.json({ ok: true });
}
