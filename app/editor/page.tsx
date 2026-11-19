"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArtemisIcon } from "@/components/brand/artemis-icon";
import { Button } from "@/components/ui/button";
import { Film, Plus, Sparkles } from "lucide-react";

/**
 * Artemis Studio Master Editor Route (/editor)
 * Automatically connects to the active task editor or routes to the studio creation workspace.
 */
export default function EditorRootPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [noProjects, setNoProjects] = useState(false);

  useEffect(() => {
    async function resolveActiveTask() {
      try {
        const res = await fetch("/api/tasks");
        if (res.ok) {
          const data = await res.json();
          const tasks = data.tasks || [];
          const readyTask = tasks.find((t: any) => t.status === "ready" || t.status === "completed") || tasks[0];
          if (readyTask) {
            router.replace(`/tasks/${readyTask.id}/edit`);
            return;
          }
        }
        setNoProjects(true);
      } catch {
        setNoProjects(true);
      } finally {
        setLoading(false);
      }
    }

    resolveActiveTask();
  }, [router]);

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

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <ArtemisIcon size={52} />
      <h1 className="font-display text-2xl font-bold tracking-tight">Timeline Editor Workspace</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        No video reels have been generated yet. Paste a YouTube URL or upload a video in the Studio to generate viral clips and open them directly in the multi-track timeline editor.
      </p>
      <div className="flex items-center gap-3 pt-2">
        <Button asChild className="bg-primary font-semibold text-primary-foreground shadow-md">
          <Link href="/" className="flex items-center gap-2">
            <Plus className="size-4" />
            Create Video Reels
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/library" className="flex items-center gap-2">
            <Film className="size-4" />
            Open Library
          </Link>
        </Button>
      </div>
    </div>
  );
}
