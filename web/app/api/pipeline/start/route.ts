import { NextRequest, NextResponse } from "next/server";
import { insertProject, updateProjectRecord } from "@/lib/db/repositories/projects";
import { enqueueNewJob } from "@/lib/db/repositories/queue";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const inputSource = body.input_source || body.inputSource || body.source_url;

    if (!inputSource) {
      return NextResponse.json({ error: "input_source is required" }, { status: 400 });
    }

    const projectId = body.project_id || `proj_${Date.now()}`;
    const targetK = Math.max(1, Math.min(50, Number(body.reel_count || body.top_k || 3)));
    const title = inputSource.includes("://") ? inputSource : inputSource.split(/[\\/]/).pop() || "Video Project";

    // 1. Persist directly in TypeScript Drizzle ORM
    await insertProject({
      id: projectId,
      title,
      source: inputSource.includes("youtu") ? "YouTube" : "URL",
      sourcePath: inputSource,
      videoType: body.reframe_mode === "split_gameplay" ? "Gameplay Split" : "Viral Clips",
      aspectRatio: body.reframe ? "9:16" : body.aspect || "9:16",
      status: "processing",
      progress: 5,
      progressMessage: "Initializing AI Transcription and Face Tracking pipeline...",
    });

    // 2. Enqueue job record in Drizzle queue
    const jobId = `job_${Date.now()}`;
    await enqueueNewJob({
      id: jobId,
      projectId,
      type: "long_to_shorts",
      title: `Processing: ${title}`,
      params: { ...body, top_k: targetK },
    });

    // 3. Dispatch to Python Heavy Rendering Engine (FastAPI)
    let pyStatus = 502;
    let pyError = "Backend worker unreachable";
    try {
      const backendBase = await resolveBackendUrl(req);
      const pyRes = await fetch(`${backendBase}/api/pipeline/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...body,
          project_id: projectId,
          top_k: targetK,
          reel_count: targetK,
          extract_shorts: body.extract_shorts !== undefined ? body.extract_shorts : true,
        }),
        signal: AbortSignal.timeout(20_000),
      });

      if (pyRes.ok) {
        return NextResponse.json({
          status: "started",
          project_id: projectId,
          job_id: jobId,
          input_source: inputSource,
          style: body.style || "hormozi",
          extract_shorts: true,
          reel_count: targetK,
        });
      }
      pyStatus = pyRes.status;
      pyError = (await pyRes.text().catch(() => "")) || `Backend returned ${pyRes.status}`;
    } catch (dispatchErr: unknown) {
      pyError = dispatchErr instanceof Error ? dispatchErr.message : "Backend worker unreachable";
    }

    await updateProjectRecord(projectId, {
      status: "failed",
      progress: 0,
      progressMessage: pyError.slice(0, 240),
    }).catch(() => {});

    return NextResponse.json(
      { ok: false, error: pyError, project_id: projectId, job_id: jobId },
      { status: pyStatus >= 400 ? pyStatus : 502 },
    );
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: "Failed to start pipeline", detail }, { status: 500 });
  }
}
