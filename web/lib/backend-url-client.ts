export const BACKEND_URL_STORAGE_KEY = "artemis_backend_url";
export const BACKEND_URL_COOKIE = "artemis_backend_url";
export const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000";

export type UrlValidationResult =
  | { valid: true; url: string }
  | { valid: false; error: string };

const BLOCKED_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
  "0.0.0.0",
]);

/**
 * Validates a user-supplied backend URL:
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
    return { valid: false, error: "Invalid URL format" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http:// and https:// URLs are allowed" };
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.startsWith("169.254.")) {
    return { valid: false, error: "Link-local and metadata IP addresses are blocked" };
  }

  return { valid: true, url: parsed.origin + parsed.pathname.replace(/\/+$/, "") };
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
