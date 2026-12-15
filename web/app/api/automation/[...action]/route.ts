import { NextRequest, NextResponse } from "next/server";
import { syncFrontendTokensToBackend } from "@/lib/automation-sync";
import { resolveBackendUrl } from "@/lib/backend-url";

const ALLOWED_ACTIONS = new Set([
  "status",
  "config",
  "configure",
  "enable",
  "disable",
  "cron-tick",
  "run-once",
  "sync-tokens",
  "research/latest",
  "research/candidates",
  "ideas",
  "videos",
  "publishing",
  "events",
  "models/health",
  "models/benchmark",
  "models/benchmark-magi2",
  "references",
  "references/analyze",
  "performance",
]);

async function proxyAutomation(
  req: NextRequest,
  context: { params: Promise<{ action: string[] }> },
) {
  const { action } = await context.params;
  const subPath = (action || []).join("/");
  if (!ALLOWED_ACTIONS.has(subPath)) {
    return NextResponse.json({ ok: false, error: "Unsupported automation endpoint" }, { status: 404 });
  }

  const backendUrl = await resolveBackendUrl(req);
  // Sync credentials only when an operator starts work. Status and other read-only
  // polling requests must not rewrite backend auth state on every dashboard refresh.
  if (subPath === "enable" || subPath === "run-once") {
    await syncFrontendTokensToBackend(backendUrl);
  }
  const target = `${backendUrl}/api/automation/${subPath}${req.nextUrl.search}`;

  try {
    const method = req.method;
    const hasBody = method !== "GET" && method !== "HEAD";
    const bodyText = hasBody ? await req.text() : undefined;

    const timeoutMs = subPath.includes("benchmark") || subPath.includes("analyze")
      ? 45_000
      : method === "GET"
        ? 20_000
        : 30_000;
    const upstream = await fetch(target, {
      method,
      headers: {
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
      },
      body: bodyText,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({ ok: upstream.ok }));
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        offline: true,
        backend_url: backendUrl,
        error: err instanceof Error ? err.message : "Backend unreachable",
      },
      { status: 503 },
    );
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  return proxyAutomation(req, ctx);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  return proxyAutomation(req, ctx);
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  return proxyAutomation(req, ctx);
}
