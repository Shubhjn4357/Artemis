import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, registerUser, createSession, findUserByEmail } from "@/lib/db/repositories/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    let user = await authenticateUser(email, password || "artemis_pass");
    if (!user) {
      // Auto-register creator on demo credential login if does not exist
      user = await findUserByEmail(email);
      if (!user) {
        user = await registerUser(email, "Studio Creator", password || "artemis_pass");
      }
    }

    const { token } = await createSession(user!.id);
    const res = NextResponse.json({
      status: "authenticated",
      user: { id: user!.id, email: user!.email, name: user!.name, role: user!.role },
      token,
    });

    res.cookies.set("artemis_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 86400,
    });

    return res;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Authentication failed" }, { status: 500 });
  }
}
