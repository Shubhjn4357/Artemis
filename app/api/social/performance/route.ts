import { NextResponse } from "next/server";
import { getSocialPerformanceSummary } from "@/lib/db/repositories/social";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const summary = await getSocialPerformanceSummary();
    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch performance summary", detail: err.message }, { status: 500 });
  }
}
