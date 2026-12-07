import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import { socialPosts } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await ensureDatabase();
    const { searchParams } = new URL(req.url);
    const clipId = searchParams.get("clip_id") || searchParams.get("task_id");

    const posts = clipId
      ? await db.select().from(socialPosts).where(eq(socialPosts.clipId, clipId)).orderBy(desc(socialPosts.createdAt))
      : await db.select().from(socialPosts).orderBy(desc(socialPosts.createdAt)).limit(100);

    return NextResponse.json({ posts });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list posts", detail: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabase();
    const body = await req.json();
    const postId = body.id || `post_${Date.now()}`;
    const now = new Date().toISOString();

    await db.insert(socialPosts).values({
      id: postId,
      clipId: body.clip_id || body.clipId || null,
      platform: body.platform || "youtube",
      title: body.title || "Viral Clip",
      caption: body.caption || "",
      scheduledFor: body.scheduled_for || body.scheduledFor || now,
      status: body.status || "scheduled",
      createdAt: now,
    });

    return NextResponse.json({ success: true, post_id: postId });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to schedule post", detail: err.message }, { status: 500 });
  }
}
