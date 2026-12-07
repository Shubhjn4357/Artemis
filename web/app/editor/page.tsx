"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArtemisIcon } from "@/components/brand/artemis-icon";
import { LocalVideoEditor } from "@/components/editor/local-video-editor";

function EditorRootContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const forceLocal = searchParams.get("mode") === "local";
  const [loading, setLoading] = useState(!forceLocal);
  const [showLocalEditor, setShowLocalEditor] = useState(forceLocal);

  useEffect(() => {
    if (forceLocal) {
      setShowLocalEditor(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function resolveActiveTask() {
      try {
        const res = await fetch("/api/tasks");
        if (res.ok) {
          const data = await res.json();
          const tasks = data.tasks || [];
          const readyTask = tasks.find(
            (t: any) => t.status === "ready" || t.status === "completed",
          );
          if (readyTask && !cancelled) {
            router.replace(`/tasks/${readyTask.id}/edit`);
            return;
          }
        }
        if (!cancelled) setShowLocalEditor(true);
      } catch {
        if (!cancelled) setShowLocalEditor(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    resolveActiveTask();
    return () => {
      cancelled = true;
    };
  }, [forceLocal, router]);

  if (loading) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
        <ArtemisIcon size={44} className="animate-pulse" />
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          Opening Timeline Editor Workspace...
        </p>
      </div>
    );
  }

  if (showLocalEditor) {
    return <LocalVideoEditor />;
  }

  return null;
}

/**
 * Artemis Studio Master Editor Route (/editor)
 * Opens the local video editor directly when no completed task exists (or ?mode=local),
 * or routes to the active task timeline editor.
 */
export default function EditorRootPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
          <ArtemisIcon size={44} className="animate-pulse" />
        </div>
      }
    >
      <EditorRootContent />
    </Suspense>
  );
}
