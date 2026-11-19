import { NextRequest, NextResponse } from "next/server";
import {
  listConnectedSocialAccounts,
  upsertSocialAccount,
  disconnectSocialAccount,
} from "@/lib/db/repositories/social";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const accounts = await listConnectedSocialAccounts();
    return NextResponse.json({ accounts });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list social accounts", detail: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const account = await upsertSocialAccount(body);
    return NextResponse.json({ success: true, account });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to connect social account", detail: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Account ID is required" }, { status: 400 });
    }
    await disconnectSocialAccount(id);
    return NextResponse.json({ success: true, disconnected: id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to disconnect account", detail: err.message }, { status: 500 });
  }
}
