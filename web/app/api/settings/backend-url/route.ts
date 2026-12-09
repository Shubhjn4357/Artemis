import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import {
  BACKEND_URL_COOKIE,
  BACKEND_URL_SETTING_KEY,
  DEFAULT_BACKEND_URL,
  invalidateBackendUrlCache,
  resolveBackendUrl,
  validateBackendUrl,
} from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = await resolveBackendUrl(req);
  return NextResponse.json({ url });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const check = validateBackendUrl(String(body?.url ?? ""));
    if (!check.valid) {
      return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
    }

    if (body?.action === "test") {
      const t0 = Date.now();
      try {
        let res = await fetch(`${check.url}/api/status`, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(12_000),
          cache: "no-store",
        });
        if (res.status === 404) {
          res = await fetch(`${check.url}/api/health`, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(10_000),
            cache: "no-store",
          });
        }
        const latencyMs = Date.now() - t0;
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return NextResponse.json(
            {
              ok: false,
              reachable: false,
              url: check.url,
              normalizedFromHf: Boolean(check.normalizedFromHf),
              latencyMs,
              error: `Backend returned HTTP ${res.status}${text ? `: ${text.slice(0, 120)}` : ""}`,
            },
            { status: 502 },
          );
        }
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("json")) {
          return NextResponse.json(
            {
              ok: false,
              reachable: false,
              url: check.url,
              normalizedFromHf: Boolean(check.normalizedFromHf),
              latencyMs,
              error: "Target returned HTML instead of FastAPI JSON. Use the direct https://<user>-<space>.hf.space URL.",
            },
            { status: 502 },
          );
        }
        const health = await res.json().catch(() => ({}));
        return NextResponse.json({
          ok: true,
          reachable: true,
          url: check.url,
          normalizedFromHf: Boolean(check.normalizedFromHf),
          latencyMs,
          health,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = msg.toLowerCase().includes("timeout") || msg.toLowerCase().includes("aborted");
        return NextResponse.json(
          {
            ok: false,
            reachable: false,
            url: check.url,
            normalizedFromHf: Boolean(check.normalizedFromHf),
            error: isTimeout
              ? `Connection to ${check.url} timed out (12s). If this is a Hugging Face Space, wait for it to finish waking up and retry.`
              : msg || "Connection failed",
          },
          { status: 502 },
        );
      }
    }

    await ensureDatabase();
    const now = new Date().toISOString();
    const { systemSettings } = activeSchema;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const database = db as any;

    const existing = await database
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, BACKEND_URL_SETTING_KEY))
      .limit(1);

    if (existing && existing.length > 0) {
      await database
        .update(systemSettings)
        .set({ value: check.url, updatedAt: now })
        .where(eq(systemSettings.key, BACKEND_URL_SETTING_KEY));
    } else {
      await database.insert(systemSettings).values({
        key: BACKEND_URL_SETTING_KEY,
        value: check.url,
        updatedAt: now,
      });
    }

    invalidateBackendUrlCache(check.url);

    const res = NextResponse.json({
      ok: true,
      url: check.url,
      normalizedFromHf: Boolean(check.normalizedFromHf),
    });
    res.cookies.set(BACKEND_URL_COOKIE, check.url, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return res;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await ensureDatabase();
    const { systemSettings } = activeSchema;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const database = db as any;
    await database
      .delete(systemSettings)
      .where(eq(systemSettings.key, BACKEND_URL_SETTING_KEY));
  } catch {
    // ignore DB errors on reset
  }

  invalidateBackendUrlCache(null);
  const res = NextResponse.json({ ok: true, url: DEFAULT_BACKEND_URL });
  res.cookies.delete(BACKEND_URL_COOKIE);
  return res;
}
