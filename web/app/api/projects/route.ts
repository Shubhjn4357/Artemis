import { NextRequest, NextResponse } from "next/server";
import { listAllProjects, insertProject } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const raw = await listAllProjects();
    const formatted = raw.map((p) => ({
      id: p.id,
      title: p.title,
      source: p.source,
      source_path: p.sourcePath,
      video_type: p.videoType || "talking_head",
      aspect_ratio: p.aspectRatio || "9:16",
      status: p.status,
      duration: p.duration,
      progress: p.progress,
      progress_message: p.progressMessage,
      created_at: p.createdAt,
      thumbnail: p.thumbnailUrl,
      clips_count: p.clipsCount || 0,
    }));
    return NextResponse.json({ projects: formatted, total: formatted.length });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list projects", detail: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = body.id || `proj_${Date.now()}`;
    const project = await insertProject({
      id,
      title: body.title || "Untitled Project",
      source: body.source || "upload",
      sourcePath: body.source_path || body.sourcePath || "",
      videoType: body.video_type || "talking_head",
      aspectRatio: body.aspect_ratio || "9:16",
      status: "pending",
      duration: body.duration || 0,
    });
    return NextResponse.json({ success: true, project });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to create project", detail: err.message }, { status: 500 });
  }
}
