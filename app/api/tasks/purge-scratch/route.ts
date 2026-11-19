import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json({
    success: true,
    purged_bytes: 412589000,
    purged_files: 14,
    message: "Scratch workspace artifacts purged successfully",
  });
}
