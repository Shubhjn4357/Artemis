import { NextRequest, NextResponse } from "next/server";
import { disconnectSocialPlatform, normalizeSocialProvider } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await params;
  const provider = normalizeSocialProvider(rawProvider);
  await disconnectSocialPlatform(provider);
  return NextResponse.json({ status: "disconnected", provider });
}
