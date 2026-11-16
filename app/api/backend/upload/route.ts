import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 1800;

/**
 * 3GB Streaming Video Ingest Route Handler.
 * Streams multipart video directly to the local Python FastAPI engine (port 8000)
 * without buffering in Next.js memory, supporting up to 3GB media files.
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    const backendRes = await fetch("http://127.0.0.1:8000/api/upload", {
      method: "POST",
      headers: {
        "content-type": contentType,
      },
      body: req.body,
      // @ts-ignore - duplex is standard in Node 18+ undici fetch for stream bodies
      duplex: "half",
    });

    const data = await backendRes.json().catch(() => ({}));
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Upload streaming proxy failed", details: err?.message || String(err) },
      { status: 502 }
    );
  }
}
