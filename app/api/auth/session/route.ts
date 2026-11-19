import { NextRequest, NextResponse } from "next/server";
import { validateSessionToken } from "@/lib/db/repositories/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const token =
      req.cookies.get("artemis_session")?.value ||
      req.headers.get("authorization")?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json({ authenticated: false, user: null, session: null });
    }

    const sessionData = await validateSessionToken(token);
    if (!sessionData) {
      return NextResponse.json({ authenticated: false, user: null, session: null });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: sessionData.user.id,
        name: sessionData.user.name,
        email: sessionData.user.email,
        emailVerified: true,
        image: sessionData.user.avatarUrl || "",
        picture: sessionData.user.avatarUrl || "",
        role: sessionData.user.role || "creator",
        tier: "artemis_pro",
        youtube_connected: true,
        youtube_channel: {
          channel_id: "UC_artemis_creator",
          title: "Artemis Viral Shorts",
          verified: true,
        },
      },
      session: sessionData.session,
    });
  } catch (err: any) {
    return NextResponse.json({ authenticated: false, user: null, session: null, error: err.message });
  }
}
