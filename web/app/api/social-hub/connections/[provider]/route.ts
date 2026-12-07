import { NextRequest, NextResponse } from "next/server";
import { disconnectSocialPlatform } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  await disconnectSocialPlatform(provider);
  return NextResponse.json({ status: "disconnected", provider });
}
