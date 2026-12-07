import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { hook_title, transcript, platform } = await req.json();
    const title = hook_title || "Must Watch Video";
    const tags = `#shorts #viral #fyp #${(platform || "reels").toLowerCase()}`;

    const caption = `🔥 ${title}\n\n${transcript ? transcript.slice(0, 150) + "..." : "Drop your thoughts below 👇"}\n\n${tags}`;

    return NextResponse.json({
      success: true,
      caption,
      hashtags: ["shorts", "viral", "trending", "reels", "fyp"],
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to generate caption", detail: err.message }, { status: 500 });
  }
}
