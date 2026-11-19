import { NextRequest, NextResponse } from "next/server";
import { revokeSessionToken } from "@/lib/db/repositories/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("artemis_session")?.value;
    if (token) {
      await revokeSessionToken(token);
    }
    const res = NextResponse.json({ success: true, message: "Logged out" });
    res.cookies.delete("artemis_session");
    return res;
  } catch (err: any) {
    return NextResponse.json({ error: "Logout failed", detail: err.message }, { status: 500 });
  }
}
