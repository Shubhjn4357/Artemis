import { NextResponse } from "next/server";
import { fetchInstagramMediaAndInsights } from "@/lib/instagram-autodm";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await fetchInstagramMediaAndInsights(18);
  return NextResponse.json(data);
}
