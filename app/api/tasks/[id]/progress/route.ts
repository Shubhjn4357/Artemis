import { NextRequest } from "next/server";
import { findProjectById } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) streaming endpoint for live task progress.
 * Continuously pushes granular task progress, status transitions, and completion events.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let isClosed = false;

      req.signal.addEventListener("abort", () => {
        isClosed = true;
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      });

      const sendEvent = (event: string, data: Record<string, unknown>) => {
        if (isClosed) return;
        try {
          const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          isClosed = true;
        }
      };

      try {
        for (let attempt = 0; attempt < 300; attempt++) {
          if (isClosed) break;

          const project = await findProjectById(id);
          if (!project) {
            sendEvent("status", { status: "not_found", progress: 0, message: "Task not found" });
            break;
          }

          const isCompleted = project.status === "completed";
          const isFailed = project.status === "failed";
          const status = isCompleted ? "ready" : isFailed ? "error" : project.status;

          sendEvent("progress", {
            progress: project.progress || 0,
            message: project.progressMessage || "Processing...",
            status,
          });

          sendEvent("status", {
            status,
            progress: project.progress || 0,
            message: project.progressMessage || "",
          });

          if (isCompleted || isFailed) {
            sendEvent("close", { status });
            break;
          }

          await new Promise((r) => setTimeout(r, 1500));
        }
      } catch (err: any) {
        if (!isClosed) {
          sendEvent("status", { status: "error", message: err.message });
        }
      } finally {
        if (!isClosed) {
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
