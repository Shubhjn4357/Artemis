import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    enabled: true,
    workflows: [
      { id: "highlights", available: true, label: "Viral Highlights" },
      { id: "series", available: true, label: "Multi-Part Series" },
      { id: "topic", available: true, label: "Topic Search" },
      { id: "recap", available: true, label: "Executive Recap" },
      { id: "trailer", available: true, label: "Cinematic Teaser" },
    ],
    topic_max_chars: 120,
    instructions_max_chars: 500,
  });
}
