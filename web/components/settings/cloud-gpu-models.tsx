"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Cpu, Download, HardDrive, Loader2, RefreshCw, Sparkles, Video } from "lucide-react";
import { InteractiveReply } from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncAction } from "@/hooks/use-async-action";

interface GpuModelInfo {
  id: string;
  name: string;
  role: string;
  size_gb: number;
  description: string;
}

interface StorageBucketInfo {
  bucket_mounted: boolean;
  bucket_path: string;
  hf_cache_dir: string;
  free_gb: number;
  total_gb: number;
  cached_models: string[];
  zerogpu_available: boolean;
}

export function CloudGpuModelsSettings() {
  const [storage, setStorage] = useState<StorageBucketInfo | null>(null);
  const [models, setModels] = useState<GpuModelInfo[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("Fast-paced tech reel about AI coding with neon kinetic captions");
  const [planOutput, setPlanOutput] = useState<string>("");
  const [videoUrl, setVideoUrl] = useState<string>("");

  const fetchGpuStatus = useCallback(async () => {
    const res = await fetch("/api/gpu/status", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not reach GPU status endpoint.");
    const d = await res.json();
    setStorage(d.storage || null);
    setModels(Array.isArray(d.models) ? d.models : []);
    return d;
  }, []);

  useEffect(() => {
    void fetchGpuStatus().catch(() => {});
  }, [fetchGpuStatus]);

  const refreshAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(50);
      await fetchGpuStatus();
      setProgress(95);
    },
    { successMessage: "Cloud GPU status refreshed.", autoClearMs: 3000 },
  );

  const downloadAction = useAsyncAction(
    async ({ setProgress }, modelId: string) => {
      setDownloadingId(modelId);
      setProgress(35);
      try {
        const res = await fetch("/api/gpu/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model_id: modelId }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.detail || "Download failed");
        setProgress(95);
        if (d.storage) setStorage(d.storage);
        return `Cached ${modelId} (${d.elapsed_sec}s)`;
      } finally {
        setDownloadingId(null);
      }
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const planAction = useAsyncAction(
    async ({ setProgress }) => {
      setPlanOutput("");
      setProgress(40);
      const res = await fetch("/api/gpu/edit-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Edit plan failed");
      setProgress(90);
      setPlanOutput(typeof d.plan === "string" ? d.plan : JSON.stringify(d.plan, null, 2));
      return `Generated plan on ${d.device}`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const videoAction = useAsyncAction(
    async ({ setProgress }) => {
      setVideoUrl("");
      setProgress(30);
      const res = await fetch("/api/gpu/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, num_frames: 25 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Video generation failed");
      setProgress(95);
      setVideoUrl(d.video_url || "");
      return `Generated ${d.filename}`;
    },
    { successMessage: (msg) => msg, autoClearMs: 5000 },
  );

  const busy =
    refreshAction.running ||
    downloadAction.running ||
    planAction.running ||
    videoAction.running;
  const activeReply =
    downloadAction.reply || planAction.reply || videoAction.reply || refreshAction.reply;
  const activeProgress = downloadAction.running
    ? downloadAction.progress
    : planAction.running
      ? planAction.progress
      : videoAction.running
        ? videoAction.progress
        : refreshAction.progress;

  return (
    <div className="space-y-4 pt-1">
      <InteractiveReply
        running={busy}
        progress={activeProgress}
        loadingLabel={
          downloadAction.running
            ? `Downloading ${downloadingId || "model"} to /data...`
            : planAction.running
              ? "Generating ZeroGPU edit plan..."
              : videoAction.running
                ? "Generating ZeroGPU preview video..."
                : "Checking GPU & /data storage..."
        }
        reply={activeReply}
        onDismiss={() => {
          refreshAction.clearReply();
          downloadAction.clearReply();
          planAction.clearReply();
          videoAction.clearReply();
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-background/60 p-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <HardDrive className="size-4 shrink-0 text-primary" />
          <span className="font-medium truncate">
            {storage
              ? storage.bucket_mounted
                ? `Storage Bucket Mounted (${storage.bucket_path})`
                : `Local Cache (${storage.bucket_path})`
              : "Connect your Hugging Face Space in Backend Connection above"}
          </span>
          {storage && (
            <Badge variant="secondary" className="border-0 bg-muted/60">
              {storage.free_gb} GB free / {storage.total_gb} GB
            </Badge>
          )}
          {storage?.zerogpu_available && (
            <Badge variant="secondary" className="border-0 bg-emerald-500/10 text-emerald-500">
              <Cpu className="mr-1 size-3" /> ZeroGPU Ready
            </Badge>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => void refreshAction.run()}
          disabled={refreshAction.running}
        >
          <RefreshCw className={`mr-1.5 size-3.5 ${refreshAction.running ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {models.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {models.map((m) => {
            const isCached = storage?.cached_models?.includes(m.id);
            const isDownloading = downloadingId === m.id;
            return (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-2.5 rounded-2xl bg-background/60 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground truncate">{m.name}</span>
                    <Badge variant={isCached ? "default" : "secondary"} className="border-0 shrink-0">
                      {m.size_gb} GB
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{m.description}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isCached ? "secondary" : "default"}
                  disabled={busy}
                  onClick={() => void downloadAction.run(m.id)}
                  className="h-8 w-full text-xs"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" /> Downloading to Storage...
                    </>
                  ) : isCached ? (
                    <>
                      <CheckCircle2 className="mr-1.5 size-3.5 text-emerald-400" /> Cached in Storage
                    </>
                  ) : (
                    <>
                      <Download className="mr-1.5 size-3.5" /> Download at Runtime
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-3 rounded-2xl bg-background/60 p-4 text-xs">
        <p className="font-medium text-foreground">Test ZeroGPU Edit Planner &amp; Video Generator</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe a reel or video clip..."
            className="h-9 flex-1 border-0 bg-muted/40 text-xs"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void planAction.run()}
              className="flex-1 sm:flex-none"
            >
              <Sparkles className="mr-1.5 size-3.5" />
              {planAction.running ? "Planning..." : "Edit Plan"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void videoAction.run()}
              className="flex-1 sm:flex-none"
            >
              <Video className="mr-1.5 size-3.5" />
              {videoAction.running ? "Generating..." : "Generate Video"}
            </Button>
          </div>
        </div>
        {planOutput && (
          <pre className="max-h-48 overflow-auto rounded-xl bg-muted/50 p-3 text-[11px] text-foreground">
            {planOutput}
          </pre>
        )}
        {videoUrl && (
          <video src={videoUrl} controls className="mt-2 max-h-64 w-full rounded-xl bg-black" />
        )}
      </div>
    </div>
  );
}
