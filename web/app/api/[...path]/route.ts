import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const STRIPPED_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "content-length",
  "expect",
  "origin",
  "referer",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "cf-worker",
  "cdn-loop",
  "x-forwarded-host",
  "x-forwarded-for",
  "x-forwarded-proto",
  "x-real-ip",
  "x-backend-url",
]);

function pickProxyTimeoutMs(method: string, subPath: string): number {
  const low = subPath.toLowerCase();
  if (
    low === "video-projects" ||
    low.endsWith("/messages") ||
    low.endsWith("/preview")
  ) {
    return 300_000;
  }
  if (
    low.includes("download") ||
    low.includes("generate") ||
    low.includes("edit-plan") ||
    low.includes("render") ||
    low.includes("upload") ||
    low.includes("exports") ||
    low.includes("revisions") ||
    low.includes("stream")
  ) {
    return 300_000;
  }
  if (
    low.startsWith("coder-bridge/") ||
    low.startsWith("gpu/") ||
    low.includes("video-models") ||
    low.startsWith("models/") ||
    low.startsWith("director/") ||
    low.startsWith("system/") ||
    low === "status" ||
    low === "preferences"
  ) {
    return 20_000;
  }
  if (method === "POST" || method === "PATCH" || method === "PUT") {
    return 45_000;
  }
  if (low.startsWith("media/")) {
    return 120_000;
  }
  return 15_000;
}

/**
 * Robust API Proxy Route Handler.
 * Strips Cloudflare/hop-by-hop headers (preventing Worker -> HF Space loop errors),
 * applies bounded timeouts so unresponsive backends never freeze UI pages,
 * and safely buffers small request bodies so socket-reset retries never reuse a locked stream.
 */
async function proxyRequest(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const backendBase = await resolveBackendUrl(req);
  const { path } = await params;
  const subPath = path.join("/");
  const encodedSubPath = path.map((segment) => encodeURIComponent(segment)).join("/");
  const url = new URL(req.url);
  const targetUrl = `${backendBase}/api/${encodedSubPath}${url.search}`;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!STRIPPED_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  const method = req.method;
  const isBodyAllowed = method !== "GET" && method !== "HEAD";
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  const isMultipart = contentType.includes("multipart/form-data");

  let bufferedBody: ArrayBuffer | undefined;
  let streamBody: ReadableStream<Uint8Array> | undefined;
  if (isBodyAllowed && req.body) {
    if (isMultipart) {
      streamBody = req.body;
    } else {
      bufferedBody = await req.arrayBuffer().catch(() => undefined);
    }
  }

  const timeoutMs = pickProxyTimeoutMs(method, subPath);
  const maxAttempts = isMultipart ? 1 : 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const fetchInit: RequestInit & { duplex?: "half" } = {
        method,
        headers,
        body: isMultipart ? streamBody : bufferedBody,
        redirect: "manual",
        ...(isMultipart && streamBody ? { duplex: "half" as const } : {}),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      };
      const response = await fetch(targetUrl, fetchInit);

      const resHeaders = new Headers();
      response.headers.forEach((value, key) => {
        const lk = key.toLowerCase();
        if (lk !== "transfer-encoding" && lk !== "content-encoding") {
          resHeaders.append(key, value);
        }
      });

      if ("getSetCookie" in response.headers && typeof (response.headers as { getSetCookie?: () => string[] }).getSetCookie === "function") {
        const cookies = (response.headers as { getSetCookie: () => string[] }).getSetCookie();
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
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: unknown }).code) : "";
      const isTimeout = message.toLowerCase().includes("timeout") || message.toLowerCase().includes("aborted");
      const isReset = code === "ECONNRESET" || message.includes("fetch failed");

      if (attempt < maxAttempts && !isTimeout && isReset) {
        await new Promise((r) => setTimeout(r, 80));
        continue;
      }

      return NextResponse.json(
        {
          ok: false,
          offline: true,
          backend_url: backendBase,
          error: isTimeout
            ? `Backend at ${backendBase} timed out after ${Math.round(timeoutMs / 1000)}s`
            : `Cannot reach backend server (${backendBase})`,
          detail: message,
        },
        { status: isTimeout ? 504 : 503 },
      );
    }
  }

  return NextResponse.json(
    { ok: false, offline: true, backend_url: backendBase, error: "Backend request failed" },
    { status: 502 },
  );
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const HEAD = proxyRequest;
export const OPTIONS = proxyRequest;
