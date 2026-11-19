import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const announcements = [
    {
      id: "ann_01",
      title: "🚀 Artemis Studio 2.0 Live",
      body: "TypeScript Drizzle ORM, Faster-Whisper, and Multi-Speaker Reframe are now live!",
      type: "info",
      active: true,
      created_at: new Date().toISOString(),
    },
  ];
  return NextResponse.json({ announcements });
}
