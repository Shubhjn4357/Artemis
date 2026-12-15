import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";
import { validateSessionToken } from "@/lib/db/repositories/auth";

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
  if (low.startsWith("media/") || low.startsWith("cpp-styles/")) {
    return 120_000;
  }
  return 30_000;
}

function isPublicReadOnlyPath(method: string, subPath: string): boolean {
  if (method !== "GET" && method !== "HEAD") return false;
  const low = subPath.toLowerCase();
  return (
    low.startsWith("cpp-styles") ||
    low.startsWith("voices/") ||
    low.startsWith("captions/") ||
    low.startsWith("media/") ||
    low === "status" ||
    low === "health"
  );
}

const BACKEND_BRIDGE_JWT_TTL_SECONDS = 300;

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Bridges the web's opaque D1 session token to the backend's HS256 JWT auth:
 * the Python backend only accepts `Authorization: Bearer <HS256 JWT>` signed
 * with the shared AUTH_SECRET, which the browser cannot mint. When the
 * `artemis_session` cookie resolves to a real (D1-verified) session, mint a
 * short-lived JWT for the proxied request. JWT-shaped cookies must never
 * mint: validateSessionToken decodes them without signature verification.
 * Uses Web Crypto (`crypto.subtle`) so it runs on Node.js and Cloudflare
 * Workers runtimes alike. Returns a { token, state } pair: `state` records
 * exactly why bridging did or did not happen so 401/403 responses can carry
 * an `x-artemis-bridge-auth` header instead of failing silently. Bridging is
 * best-effort — proxied requests still go through unauthenticated.
 */
type BridgeAuthState =
  | "minted"
  | "mint-error"
  | "no-secret"
  | "no-cookie"
  | "jwt-cookie"
  | "invalid-session";

async function mintBackendBridgeJwt(
  req: NextRequest,
): Promise<{ token: string | null; state: BridgeAuthState }> {
  const secret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (!secret) return { token: null, state: "no-secret" };

  const token = req.cookies.get("artemis_session")?.value;
  if (!token) return { token: null, state: "no-cookie" };
  if (token.split(".").length === 3) return { token: null, state: "jwt-cookie" };

  const session = await validateSessionToken(token);
  if (!session) return { token: null, state: "invalid-session" };

  const encoder = new TextEncoder();
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = base64UrlEncode(
    encoder.encode(
      JSON.stringify({ sub: session.user.id, iat: now, exp: now + BACKEND_BRIDGE_JWT_TTL_SECONDS }),
    ),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${header}.${payload}`));
  return {
    token: `${header}.${payload}.${base64UrlEncode(new Uint8Array(signature))}`,
    state: "minted",
  };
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
  const isPublicGet = isPublicReadOnlyPath(method, subPath);

  let bridgeAuth: BridgeAuthState = "no-secret";
  if (!isPublicGet) {
    try {
      const bridge = await mintBackendBridgeJwt(req);
      bridgeAuth = bridge.state;
      if (bridge.token && !headers.has("authorization")) {
        headers.set("authorization", `Bearer ${bridge.token}`);
      }
    } catch {
      // Session bridging is best-effort and must never break proxying.
      bridgeAuth = "mint-error";
    }
  }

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
        cache: isPublicGet && subPath.startsWith("cpp-styles/") ? "force-cache" : "no-store",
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

      // Expose why session bridging did (not) happen on auth rejections so the
      // UI can show an actionable message instead of a bare 401/403.
      if (response.status === 401 || response.status === 403) {
        resHeaders.set("x-artemis-bridge-auth", bridgeAuth);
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
