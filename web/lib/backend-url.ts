import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import {
  BACKEND_URL_COOKIE,
  DEFAULT_BACKEND_URL,
  validateBackendUrl,
} from "@/lib/backend-url-client";

export { BACKEND_URL_COOKIE, DEFAULT_BACKEND_URL, validateBackendUrl };

export const BACKEND_URL_SETTING_KEY = "backend_url";

let _cachedDbBackendUrl: string | null = null;
let _cachedDbBackendTs = 0;
const BACKEND_CACHE_TTL_MS = 60_000;

/**
 * Immediately clears or refreshes the in-process backend URL cache after Settings changes.
 */
export function invalidateBackendUrlCache(nextUrl?: string | null): void {
  if (nextUrl) {
    _cachedDbBackendUrl = nextUrl;
    _cachedDbBackendTs = Date.now();
  } else {
    _cachedDbBackendUrl = null;
    _cachedDbBackendTs = 0;
  }
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

/**
 * Resolves the active FastAPI backend URL on the server.
 * Priority:
 * 1. Request header `x-backend-url` or cookie `artemis_backend_url`
 * 2. Drizzle DB / D1 `systemSettings` (`key = "backend_url"`)
 * 3. Environment variables (`BACKEND_API_URL`, `BACKEND_URL`, `PYTHON_WORKER_URL`, `NEXT_PUBLIC_API_URL`)
 * 4. Fallback `http://127.0.0.1:8000`
 */
export async function resolveBackendUrl(req?: NextRequest | Request): Promise<string> {
  if (req) {
    const headerUrl = req.headers.get("x-backend-url");
    if (headerUrl) {
      const check = validateBackendUrl(headerUrl);
      if (check.valid) return check.url;
    }

    let cookieUrl: string | null = null;
    if ("cookies" in req && typeof req.cookies?.get === "function") {
      cookieUrl = req.cookies.get(BACKEND_URL_COOKIE)?.value ?? null;
    } else {
      cookieUrl = parseCookieHeader(req.headers.get("cookie"), BACKEND_URL_COOKIE);
    }
    if (cookieUrl) {
      const check = validateBackendUrl(cookieUrl);
      if (check.valid) return check.url;
    }
  }

  if (_cachedDbBackendTs > 0 && Date.now() - _cachedDbBackendTs < BACKEND_CACHE_TTL_MS) {
    if (_cachedDbBackendUrl) return _cachedDbBackendUrl;
  } else {
    try {
      await ensureDatabase();
      const { systemSettings } = activeSchema;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const database = db as any;
      const rows = await database
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.key, BACKEND_URL_SETTING_KEY))
        .limit(1);
      if (rows?.[0]?.value) {
        const check = validateBackendUrl(rows[0].value);
        if (check.valid) {
          _cachedDbBackendUrl = check.url;
          _cachedDbBackendTs = Date.now();
          return check.url;
        }
      }
      _cachedDbBackendUrl = null;
      _cachedDbBackendTs = Date.now();
    } catch {
      // DB may be unavailable in some edge/test contexts; fall through to env
      _cachedDbBackendUrl = null;
      _cachedDbBackendTs = Date.now();
    }
  }

  const envUrl =
    process.env.BACKEND_API_URL ||
    process.env.BACKEND_URL ||
    process.env.PYTHON_WORKER_URL ||
    process.env.NEXT_PUBLIC_API_URL;
  if (envUrl) {
    const check = validateBackendUrl(envUrl);
    if (check.valid) {
      _cachedDbBackendUrl = check.url;
      _cachedDbBackendTs = Date.now();
      return check.url;
    }
  }

  _cachedDbBackendUrl = DEFAULT_BACKEND_URL;
  _cachedDbBackendTs = Date.now();
  return DEFAULT_BACKEND_URL;
}
