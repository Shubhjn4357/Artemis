import { NextRequest, NextResponse } from "next/server";
import { validateSessionToken } from "@/lib/db/repositories/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const token =
      req.cookies.get("artemis_session")?.value ||
      req.headers.get("authorization")?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    const sessionData = await validateSessionToken(token);
    if (!sessionData) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    return NextResponse.json({
      authenticated: true,
      user: sessionData.user,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Session validation error", detail: err.message }, { status: 500 });
  }
}
