"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { LocalVideoEditor } from "@/components/editor/local-video-editor";
import { PageSkeleton } from "@/components/studio/studio-surface";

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
      <AppShell>
        <PageSkeleton variant="form" cards={2} />
      </AppShell>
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
        <AppShell>
          <PageSkeleton variant="form" cards={2} />
        </AppShell>
      }
    >
      <EditorRootContent />
    </Suspense>
  );
}
