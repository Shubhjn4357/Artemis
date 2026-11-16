"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { IngestCard } from "@/components/ingest/IngestCard";
import { VideosTable } from "@/components/ingest/VideosTable";
import { listProjects, ProjectItem } from "@/lib/api";
import { usePipelineSocket } from "@/hooks/usePipelineSocket";
import { Activity, Terminal } from "lucide-react";

export default function DashboardPage() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const { isConnected, progress, statusText, logs } = usePipelineSocket();

  const loadData = () => {
    listProjects().then(setProjects);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDeleteProject = async (id: string) => {
    try {
      await fetch(`/api/backend/projects/${id}`, { method: "DELETE" });
      loadData();
    } catch {
      // Ignored
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-dark-900">
      <Header title="Videos" breadcrumb="Videos" />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-5xl mx-auto w-full">
        {/* Welcome Banner */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <span>Hey, shubh</span>
              <span className="text-lg">👋</span>
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Paste long-form videos to extract high-retention 9:16 viral shorts.
            </p>
          </div>
        </div>

        {/* Live Execution Telemetry Banner (when active) */}
        {progress > 0 && progress < 100 && (
          <div className="glass-card rounded-2xl p-4 border border-emerald-500/30 bg-emerald-950/20 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-gray-200">
              <span className="flex items-center gap-2 text-emerald-400">
                <Activity className="w-4 h-4 animate-spin" />
                <span>{statusText}</span>
              </span>
              <span className="font-mono text-emerald-400">{progress}%</span>
            </div>
            <div className="w-full bg-dark-900 h-2 rounded-full overflow-hidden border border-white/5">
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            {logs.length > 0 && (
              <div className="text-[11px] font-mono text-gray-400 truncate flex items-center gap-1.5">
                <Terminal className="w-3 h-3 text-emerald-500 shrink-0" />
                <span className="truncate">{logs[logs.length - 1].message}</span>
              </div>
            )}
          </div>
        )}

        {/* Hero Ingest Box */}
        <IngestCard onPipelineStarted={loadData} />

        {/* Video Projects Table */}
        <VideosTable projects={projects} onDelete={handleDeleteProject} />
      </main>
    </div>
  );
}
