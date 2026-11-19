import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    completed_tours: ["welcome_tour", "library_tour", "timeline_tour"],
    should_show_tour: false,
  });
}

export async function POST() {
  return NextResponse.json({ success: true });
}
