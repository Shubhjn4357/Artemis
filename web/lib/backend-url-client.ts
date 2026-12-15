export const BACKEND_URL_STORAGE_KEY = "artemis_backend_url";
export const BACKEND_URL_COOKIE = "artemis_backend_url";
export const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000";

export type UrlValidationResult =
  | { valid: true; url: string; normalizedFromHf?: boolean }
  | { valid: false; error: string };

const BLOCKED_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
  "0.0.0.0",
]);

/**
 * Normalizes Hugging Face Space web URLs (https://huggingface.co/spaces/owner/repo)
 * into their direct FastAPI origin (https://owner-repo.hf.space).
 */
function normalizeHfSpaceUrl(parsed: URL): { url: URL; converted: boolean } {
  const host = parsed.hostname.toLowerCase();
  if ((host === "huggingface.co" || host === "www.huggingface.co") && parsed.pathname.startsWith("/spaces/")) {
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs.length >= 3 && segs[0] === "spaces") {
      const owner = segs[1].toLowerCase().replace(/[^a-z0-9-]/g, "-");
      const space = segs[2].toLowerCase().replace(/[^a-z0-9.-]/g, "-").replace(/\./g, "-");
      return { url: new URL(`https://${owner}-${space}.hf.space`), converted: true };
    }
  }
  return { url: parsed, converted: false };
}

/**
 * Validates and normalizes a user-supplied backend URL:
 * - Auto-converts huggingface.co/spaces/owner/space -> https://owner-space.hf.space.
 * - Only http: and https: protocols are allowed.
 * - Blocks link-local / cloud metadata IPs (169.254.x.x, 0.0.0.0, metadata.google.internal).
 * - Strips trailing slashes.
 */
export function validateBackendUrl(raw: string): UrlValidationResult {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    return { valid: false, error: "Backend URL is required" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Invalid URL format (example: https://your-space.hf.space)" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http:// and https:// URLs are allowed" };
  }

  const normalized = normalizeHfSpaceUrl(parsed);
  parsed = normalized.url;

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.startsWith("169.254.")) {
    return { valid: false, error: "Link-local and metadata IP addresses are blocked" };
  }

  return {
    valid: true,
    url: parsed.origin + parsed.pathname.replace(/\/+$/, ""),
    normalizedFromHf: normalized.converted,
  };
}

/**
 * Reads the saved backend URL from browser localStorage (client-side only).
 */
export function getClientBackendUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(BACKEND_URL_STORAGE_KEY);
    if (!stored) return null;
    const check = validateBackendUrl(stored);
    return check.valid ? check.url : null;
  } catch {
    return null;
  }
}

export function setClientBackendUrl(url: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!url) {
      window.localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BACKEND_URL_STORAGE_KEY, url);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Builds request headers including `x-backend-url` from browser localStorage when present
 * so API proxy calls remain consistent across cookies/Worker isolates.
 */
export function getBackendRequestHeaders(extra?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (extra) {
    new Headers(extra).forEach((v, k) => {
      out[k] = v;
    });
  }
  const clientUrl = getClientBackendUrl();
  if (clientUrl) {
    out["x-backend-url"] = clientUrl;
  }
  return out;
}

/**
 * Returns empty string so `/api/...` requests flow through the Next.js proxy with auth bridging,
 * or the user's explicit client backend override when set.
 */
export function getBackendUrl(): string {
  return getClientBackendUrl() ?? "";
}

/**
 * Stores or clears a user-configured backend URL override in localStorage.
 */
export function setBackendUrl(raw: string): UrlValidationResult {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    setClientBackendUrl(null);
    return { valid: true, url: "" };
  }
  const check = validateBackendUrl(trimmed);
  if (check.valid) {
    setClientBackendUrl(check.url);
  }
  return check;
}

/**
 * Fetch wrapper that attaches `x-backend-url` headers automatically when configured.
 */
export function backendFetch(input: string, init?: RequestInit): Promise<Response> {
  const headers = getBackendRequestHeaders(init?.headers);
  return fetch(input, { ...init, headers });
}
