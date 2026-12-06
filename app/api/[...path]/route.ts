import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Robust API Proxy Route Handler.
 * Transparently forwards requests to local FastAPI backend with automatic retry on socket reset,
 * eliminating Next.js `read ECONNRESET` proxy errors during rapid polling.
 */
async function proxyRequest(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const backendBase = await resolveBackendUrl(req);
  const { path } = await params;
  const encodedSubPath = path.map((segment) => encodeURIComponent(segment)).join("/");
  const url = new URL(req.url);
  const targetUrl = `${backendBase}/api/${encodedSubPath}${url.search}`;

  const headers = new Headers(req.headers);
  headers.delete("host");
  headers.set("connection", "keep-alive");

  const method = req.method;
  const isBodyAllowed = method !== "GET" && method !== "HEAD";
  const body = isBodyAllowed ? req.body : undefined;

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(targetUrl, {
        method,
        headers,
        body,
        redirect: "manual",
        // @ts-expect-error Node fetch duplex support for streaming requests
        duplex: isBodyAllowed ? "half" : undefined,
        cache: "no-store",
      });

      const resHeaders = new Headers();
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "transfer-encoding") {
          resHeaders.append(key, value);
        }
      });

      // Ensure set-cookie headers from FastAPI backend are preserved across proxy
      if ("getSetCookie" in response.headers && typeof (response.headers as any).getSetCookie === "function") {
        const cookies = (response.headers as any).getSetCookie();
        if (cookies && cookies.length > 0) {
          resHeaders.delete("set-cookie");
          cookies.forEach((c: string) => resHeaders.append("set-cookie", c));
        }
      }

      return new NextResponse(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: resHeaders,
      });
    } catch (err: any) {
      const isReset = err?.code === "ECONNRESET" || err?.message?.includes("fetch failed");
      if (attempt < maxAttempts && isReset) {
        await new Promise((r) => setTimeout(r, 60));
        continue;
      }
      return NextResponse.json(
        { error: "Backend service temporarily unavailable", detail: String(err?.message || err) },
        { status: 503 }
      );
    }
  }

  return NextResponse.json({ error: "Backend request failed" }, { status: 502 });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const HEAD = proxyRequest;
export const OPTIONS = proxyRequest;
