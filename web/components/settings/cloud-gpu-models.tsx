"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Cpu, Download, HardDrive, Loader2, RefreshCw, Sparkles, Video } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("Fast-paced tech reel about AI coding with neon kinetic captions");
  const [runningPlan, setRunningPlan] = useState(false);
  const [runningVideo, setRunningVideo] = useState(false);
  const [planOutput, setPlanOutput] = useState<string>("");
  const [videoUrl, setVideoUrl] = useState<string>("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gpu/status", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setStorage(d.storage || null);
        setModels(Array.isArray(d.models) ? d.models : []);
      }
    } catch {
      // Backend offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleDownload = async (modelId: string) => {
    setDownloadingId(modelId);
    try {
      const res = await fetch("/api/gpu/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model_id: modelId }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Download failed");
      toast.success(`Cached ${modelId} (${d.elapsed_sec}s)`);
      if (d.storage) setStorage(d.storage);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleTestPlan = async () => {
    setRunningPlan(true);
    setPlanOutput("");
    try {
      const res = await fetch("/api/gpu/edit-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Edit plan failed");
      setPlanOutput(typeof d.plan === "string" ? d.plan : JSON.stringify(d.plan, null, 2));
      toast.success(`Generated plan on ${d.device}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Edit plan failed");
    } finally {
      setRunningPlan(false);
    }
  };

  const handleGenerateVideo = async () => {
    setRunningVideo(true);
    setVideoUrl("");
    try {
      const res = await fetch("/api/gpu/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, num_frames: 25 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Video generation failed");
      setVideoUrl(d.video_url || "");
      toast.success(`Generated ${d.filename}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Video generation failed");
    } finally {
      setRunningVideo(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <HardDrive className="size-4 text-primary" />
          <span className="font-medium">
            {storage
              ? storage.bucket_mounted
                ? `Storage Bucket Mounted (${storage.bucket_path})`
                : `Local Cache (${storage.bucket_path})`
              : "Connect your Hugging Face Space in Backend Connection above"}
          </span>
          {storage && (
            <Badge variant="outline">
              {storage.free_gb} GB free / {storage.total_gb} GB
            </Badge>
          )}
          {storage?.zerogpu_available && (
            <Badge variant="secondary">
              <Cpu className="mr-1 size-3" /> ZeroGPU Ready
            </Badge>
          )}
        </div>
        <Button type="button" size="sm" variant="outline" onClick={loadStatus} disabled={loading}>
          <RefreshCw className={`mr-1.5 size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {models.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {models.map((m) => {
            const isCached = storage?.cached_models?.includes(m.id);
            const busy = downloadingId === m.id;
            return (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-border/60 bg-background/60 p-3 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{m.name}</span>
                    <Badge variant={isCached ? "default" : "outline"}>{m.size_gb} GB</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{m.description}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isCached ? "secondary" : "outline"}
                  disabled={busy}
                  onClick={() => handleDownload(m.id)}
                  className="h-8 w-full text-xs"
                >
                  {busy ? (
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

      <div className="space-y-2.5 rounded-xl border border-border/60 bg-background/50 p-3 text-xs">
        <p className="font-medium text-foreground">Test ZeroGPU Edit Planner &amp; Video Generator</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe a reel or video clip..."
            className="h-9 flex-1 text-xs"
          />
          <Button type="button" size="sm" variant="outline" disabled={runningPlan} onClick={handleTestPlan}>
            <Sparkles className="mr-1.5 size-3.5" />
            {runningPlan ? "Planning..." : "Edit Plan"}
          </Button>
          <Button type="button" size="sm" disabled={runningVideo} onClick={handleGenerateVideo}>
            <Video className="mr-1.5 size-3.5" />
            {runningVideo ? "Generating..." : "Generate Video"}
          </Button>
        </div>
        {planOutput && (
          <pre className="max-h-48 overflow-auto rounded-lg bg-muted p-2.5 text-[11px] text-foreground">
            {planOutput}
          </pre>
        )}
        {videoUrl && (
          <video src={videoUrl} controls className="mt-2 max-h-64 w-full rounded-lg border border-border" />
        )}
      </div>
    </div>
  );
}
