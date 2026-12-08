import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

interface StoredApiKey {
  id: string;
  name: string;
  key: string;
  key_hash: string;
  created_at: string;
  last_used: string;
}

const KEYS_FILE = path.join(process.cwd(), ".data", "api_keys.json");

async function readKeys(): Promise<StoredApiKey[]> {
  try {
    const raw = await fs.readFile(KEYS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeKeys(keys: StoredApiKey[]): Promise<void> {
  await fs.mkdir(path.dirname(KEYS_FILE), { recursive: true });
  await fs.writeFile(KEYS_FILE, JSON.stringify(keys, null, 2), "utf-8");
}

export async function GET() {
  const keys = await readKeys();
  const safeKeys = keys.map(({ key_hash: _omit, ...rest }) => rest);
  return NextResponse.json({ api_keys: safeKeys });
}

export async function POST(req: NextRequest) {
  try {
    const { name } = await req.json();
    const rawSecret = `artemis_live_${crypto.randomBytes(24).toString("hex")}`;
    const keyHash = crypto.createHash("sha256").update(rawSecret).digest("hex");
    const stored: StoredApiKey = {
      id: `key_${Date.now()}`,
      name: (name && String(name).trim()) || "Default Key",
      key: `${rawSecret.slice(0, 16)}...${rawSecret.slice(-4)}`,
      key_hash: keyHash,
      created_at: new Date().toISOString(),
      last_used: "Never",
    };
    const keys = await readKeys();
    keys.unshift(stored);
    await writeKeys(keys);

    const { key_hash: _omit, ...publicKey } = stored;
    return NextResponse.json({ success: true, api_key: { ...publicKey, secret: rawSecret } });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to generate API key", detail: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing key id" }, { status: 400 });
    }
    const keys = await readKeys();
    const filtered = keys.filter((k) => k.id !== id);
    await writeKeys(filtered);
    return NextResponse.json({ success: true, deleted: keys.length - filtered.length });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to revoke API key", detail: err.message }, { status: 500 });
  }
}
