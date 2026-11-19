import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { plan, interval } = await req.json();
    return NextResponse.json({
      success: true,
      checkout_url: `/settings?billing=success&plan=${plan || "pro"}&interval=${interval || "monthly"}`,
      session_id: `cs_${Date.now()}`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Checkout initialization failed", detail: err.message }, { status: 500 });
  }
}
