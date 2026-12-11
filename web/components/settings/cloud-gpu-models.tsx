"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Cpu, Download, Film, HardDrive, Loader2, RefreshCw, Sparkles, Video } from "lucide-react";
import { InteractiveReply } from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncAction } from "@/hooks/use-async-action";
import { getBackendRequestHeaders } from "@/lib/backend-url-client";

interface GpuModelInfo {
  id: string;
  name: string;
  role: string;
  category?: string;
  size_gb: number;
  description: string;
  cached?: boolean;
  complete?: boolean;
  runtime_supported?: boolean;
  download_supported?: boolean;
  execution_mode?: "external" | "unsupported";
  unsupported_reason?: string;
  integrity?: { file_count?: number; size_bytes?: number; missing?: string[] };
}

interface VideoModelPipelineItem {
  id: string;
  name: string;
  space?: string;
  badge?: string;
  speed?: string;
  has_audio?: boolean;
  description?: string;
}

interface StorageBucketInfo {
  bucket_mounted: boolean;
  bucket_persistent?: boolean;
  bucket_path: string;
  hf_cache_dir: string;
  free_gb: number;
  total_gb: number;
  capacity_known?: boolean;
  cached_models: string[];
  incomplete_models?: Array<{ model_id: string; missing: string[] }>;
  installed_model_inventory?: Array<{
    model_id: string;
    cached: boolean;
    complete: boolean;
    file_count: number;
    size_bytes: number;
    missing: string[];
  }>;
  zerogpu_available: boolean;
  error?: string;
}

interface HostedTextModel {
  id: string;
  name: string;
  available?: boolean;
  available_now?: boolean;
  modality?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
}

export function CloudGpuModelsSettings() {
  const [storage, setStorage] = useState<StorageBucketInfo | null>(null);
  const [models, setModels] = useState<GpuModelInfo[]>([]);
  const [selectedLocalModels, setSelectedLocalModels] = useState<Record<string, string>>({});
  const [videoModels, setVideoModels] = useState<VideoModelPipelineItem[]>([]);
  const [hostedTextModels, setHostedTextModels] = useState<HostedTextModel[]>([]);
  const [hostedTextConfig, setHostedTextConfig] = useState<{ configured?: boolean; source?: string } | null>(null);
  const [localRuntime, setLocalRuntime] = useState<{ ffmpeg?: boolean; whisper?: boolean; whisper_ready?: boolean; whisper_model?: string; ollama_available?: boolean } | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("A person suddenly becomes invisible and tests reflections in an apartment");
  const [planOutput, setPlanOutput] = useState<string>("");
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [retention, setRetention] = useState<{
    retention_hours: number;
    managed_files: number;
    managed_size_mb: number;
    last_cleanup?: { last_run_at?: string | null; deleted_files?: number; freed_mb?: number };
  } | null>(null);
  const [cleaning, setCleaning] = useState(false);

  const safeJson = async (res: Response) => {
    const raw = await res.text();
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { detail: raw.slice(0, 180) || `HTTP ${res.status}` };
    }
  };

  const formatGpuError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err || "Could not connect to GPU & Model server");
    if (/timed?\s*out|aborted/i.test(raw)) {
      return "GPU server request timed out while reading /data cache & model status. Verify the Backend URL above or wait for HF Space wakeup, then click Retry.";
    }
    return raw;
  };

  const fetchGpuStatus = useCallback(async () => {
    setFetchError(null);
    const hdrs = getBackendRequestHeaders();
    try {
      const [gpuSettled, vmSettled, retSettled, localSettled, hostedSettled] = await Promise.allSettled([
        fetch("/api/gpu/status", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(28_000) }),
        fetch("/api/video-models", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(25_000) }),
        fetch("/api/system/retention", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(25_000) }),
        fetch("/api/models/local/status", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(25_000) }),
        fetch("/api/models/local/registry", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(12_000) }),
      ]);

      const gpuRes = gpuSettled.status === "fulfilled" ? gpuSettled.value : null;
      const vmRes = vmSettled.status === "fulfilled" ? vmSettled.value : null;
      const retRes = retSettled.status === "fulfilled" ? retSettled.value : null;
      const localRes = localSettled.status === "fulfilled" ? localSettled.value : null;
      const hostedRes = hostedSettled.status === "fulfilled" ? hostedSettled.value : null;

      if (vmRes?.ok) {
        const vm = await safeJson(vmRes);
        if (Array.isArray(vm.models)) setVideoModels(vm.models as VideoModelPipelineItem[]);
      }
      if (retRes?.ok) {
        const r = await safeJson(retRes);
        if (typeof r.retention_hours === "number") {
          setRetention(r as unknown as typeof retention);
        }
      }
      if (localRes?.ok) {
        const lr = await safeJson(localRes);
        const media = (lr.media_engine as Record<string, unknown>) || {};
        const whisper = (lr.whisper as Record<string, unknown>) || {};
        const ollama = (lr.ollama as Record<string, unknown>) || {};
        const localConfig = (lr.config as Record<string, unknown>) || {};
        const configuredCategories = (localConfig.category_models as Record<string, string>) || {};
        setSelectedLocalModels((current) => ({ ...current, ...configuredCategories }));
        setLocalRuntime({
          ffmpeg: Boolean(media.ffmpeg),
          whisper: Boolean(whisper.available),
          whisper_ready: Boolean(whisper.model_cached_and_complete),
          whisper_model: String(whisper.selected_model_id || ""),
          ollama_available: Boolean(ollama.available),
        });
      }
      if (hostedRes?.ok) {
        const registry = await safeJson(hostedRes);
        setHostedTextModels(Array.isArray(registry.models) ? (registry.models as HostedTextModel[]) : []);
        setHostedTextConfig({ configured: Boolean(registry.configured), source: String(registry.source || "") });
      }

      if (!gpuRes) {
        const reason = gpuSettled.status === "rejected" ? formatGpuError(gpuSettled.reason) : "GPU server unreachable";
        setFetchError(reason);
        throw new Error(reason);
      }

      const d = await safeJson(gpuRes);
      if (!gpuRes.ok) {
        const msg = String(d.error || d.detail || `GPU status failed (HTTP ${gpuRes.status})`);
        setFetchError(msg);
        throw new Error(msg);
      }
      setStorage((d.storage as StorageBucketInfo) || null);
      const modelRows = Array.isArray(d.models) ? (d.models as GpuModelInfo[]) : [];
      setModels(modelRows);
      setSelectedLocalModels((current) => {
        const next = { ...current };
        for (const model of modelRows) {
          if (!next[model.role] && model.runtime_supported !== false && model.download_supported !== false) {
            const preferredDefault = model.role === "story_llm"
              ? modelRows.find((item) => item.id === "Qwen/Qwen2.5-1.5B-Instruct")
              : model.role === "video_gen"
                ? modelRows.find((item) => item.id === "Wan-AI/Wan2.1-T2V-1.3B-Diffusers")
                : undefined;
            next[model.role] = preferredDefault?.id || model.id;
          }
        }
        return next;
      });
      return d;
    } catch (err) {
      const msg = formatGpuError(err);
      setFetchError(msg);
      throw new Error(msg);
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  const runRetentionCleanup = async () => {
    setCleaning(true);
    try {
      const res = await fetch("/api/system/retention/cleanup", {
        method: "POST",
        headers: getBackendRequestHeaders(),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) await fetchGpuStatus();
    } finally {
      setCleaning(false);
    }
  };

  const selectCategoryModel = (role: string, modelId: string) => {
    setSelectedLocalModels((current) => ({ ...current, [role]: modelId }));
    void fetch("/api/models/local/config", {
      method: "POST",
      headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ category_models: { [role]: modelId } }),
      signal: AbortSignal.timeout(12_000),
    }).then(async (res) => {
      if (!res.ok) {
        const data = await safeJson(res);
        throw new Error(String(data.detail || "Could not save model selection"));
      }
    }).catch((error) => setFetchError(error instanceof Error ? error.message : String(error)));
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!active) return;
      try {
        await fetchGpuStatus();
      } catch {
        // Error captured in fetchError state so user sees exact failure & Retry button
      }
    };
    void load();
    const onBackendChanged = () => {
      void load();
    };
    window.addEventListener("artemis:backend-changed", onBackendChanged);
    return () => {
      active = false;
      window.removeEventListener("artemis:backend-changed", onBackendChanged);
    };
  }, [fetchGpuStatus]);

  const refreshAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(50);
      await fetchGpuStatus();
      setProgress(95);
    },
    { successMessage: "Cloud GPU, video engines & /data storage refreshed.", autoClearMs: 3000 },
  );

  const downloadAction = useAsyncAction(
    async ({ setProgress }, modelId: string) => {
      setDownloadingId(modelId);
      setProgress(35);
      try {
        const res = await fetch("/api/gpu/download", {
          method: "POST",
          headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ model_id: modelId }),
          signal: AbortSignal.timeout(30_000),
        });
        const d = await safeJson(res);
        if (!res.ok) throw new Error(String(d.detail || d.error || "Download failed"));
        const jobId = String(d.job_id || "");
        if (!jobId) throw new Error("Backend accepted no model download job.");
        const started = Date.now();
        while (Date.now() - started < 1_800_000) {
          await new Promise((resolve) => window.setTimeout(resolve, 3_000));
          const statusRes = await fetch("/api/gpu/download/" + encodeURIComponent(jobId), {
            headers: getBackendRequestHeaders(),
            cache: "no-store",
            signal: AbortSignal.timeout(15_000),
          });
          const statusData = await safeJson(statusRes);
          if (!statusRes.ok) throw new Error(String(statusData.detail || statusData.error || "Could not read model download status"));
          if (statusData.status === "failed") throw new Error(String(statusData.error || "Model download failed."));
          if (statusData.status === "completed") {
            setProgress(95);
            await fetchGpuStatus();
            return "Verified " + modelId + " (" + String(statusData.elapsed_sec ?? 0) + "s)";
          }
          setProgress(55);
        }
        throw new Error("Download of " + modelId + " is still running. Refresh status and retry to reattach to the same model job.");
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
        headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(90_000),
      });
      const d = await safeJson(res);
      if (!res.ok) throw new Error(String(d.detail || d.error || "Edit plan failed"));
      setProgress(90);
      setPlanOutput(typeof d.plan === "string" ? d.plan : JSON.stringify(d.plan, null, 2));
      return `Generated plan on ${String(d.device ?? "server")}`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const videoAction = useAsyncAction(
    async ({ setProgress }) => {
      setVideoUrl("");
      setProgress(30);
      const res = await fetch("/api/gpu/generate-video", {
        method: "POST",
        headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ prompt, num_frames: 25 }),
        signal: AbortSignal.timeout(180_000),
      });
      const d = await safeJson(res);
      if (!res.ok) throw new Error(String(d.detail || d.error || "Video generation failed"));
      setProgress(95);
      setVideoUrl(String(d.video_url || ""));
      return `Generated ${String(d.filename || "clip")}`;
    },
    { successMessage: (msg) => msg, autoClearMs: 5000 },
  );

  const busy = refreshAction.running || downloadAction.running || planAction.running || videoAction.running;
  const activeReply = downloadAction.reply || planAction.reply || videoAction.reply || refreshAction.reply;
  const activeProgress = downloadAction.running ? downloadAction.progress : planAction.running ? planAction.progress : videoAction.running ? videoAction.progress : refreshAction.progress;

  return (
    <div className="space-y-4 pt-1">
      <InteractiveReply
        running={busy}
        progress={activeProgress}
        loadingLabel={
          downloadAction.running
            ? `Downloading ${downloadingId || "model"} to server cache...`
            : planAction.running
              ? "Generating GPU edit plan..."
              : videoAction.running
                ? "Running ZeroGPU Wan diffusion..."
                : "Checking GPU pipeline & /data storage..."
        }
        reply={activeReply}
        onDismiss={() => {
          refreshAction.clearReply();
          downloadAction.clearReply();
          planAction.clearReply();
          videoAction.clearReply();
        }}
      />

      {fetchError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">GPU Pipeline &amp; Model Registry Failed to Load</p>
              <p className="text-[11px] opacity-90">{fetchError}</p>
            </div>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => void refreshAction.run()} disabled={busy}>
            <RefreshCw className={`mr-1.5 size-3.5 ${refreshAction.running ? "animate-spin" : ""}`} />
            Retry
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-background/60 p-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <HardDrive className="size-4 shrink-0 text-primary" />
          <span className="font-medium truncate">
            {loadingInitial
              ? "Probing server GPU & model storage..."
              : storage
                ? storage.bucket_mounted
                  ? `Persistent Model Storage Mounted (${storage.bucket_path})`
                  : `Local Cache (${storage.bucket_path})`
                : "GPU backend disconnected — check Backend Connection above"}
          </span>
          {storage?.capacity_known && (
            <Badge variant="secondary" className="border-0 bg-muted/60">
              {storage.free_gb} GB free / {storage.total_gb} GB
            </Badge>
          )}
          {storage && !storage.capacity_known && (
            <Badge variant="secondary" className="border-0 bg-muted/60">Volume quota reported by provider</Badge>
          )}
          {storage?.zerogpu_available && (
            <Badge variant="secondary" className="border-0 bg-emerald-500/10 text-emerald-500">
              <Cpu className="mr-1 size-3" /> ZeroGPU Ready
            </Badge>
          )}
          {localRuntime && (
            <Badge variant="secondary" className="border-0 bg-muted/60">
              FFmpeg: {localRuntime.ffmpeg ? "OK" : "Missing"} · Whisper runtime: {localRuntime.whisper ? "OK" : "Missing"} · {localRuntime.whisper_model || "Whisper model"}: {localRuntime.whisper_ready ? "verified cache" : "not cached"}
            </Badge>
          )}
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={() => void refreshAction.run()} disabled={busy}>
          <RefreshCw className={`mr-1.5 size-3.5 ${refreshAction.running ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {retention && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/60 p-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">
              Auto-Cleanup Retention: Videos &amp; scratch assets &gt; {retention.retention_hours}h deleted automatically
            </p>
            <p className="text-[11px] text-muted-foreground">
              Active media footprint: {retention.managed_files} file(s) · {retention.managed_size_mb} MB
              {retention.last_cleanup?.last_run_at ? ` · Last sweep freed ${retention.last_cleanup.freed_mb ?? 0} MB` : ""}
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" disabled={cleaning} onClick={() => void runRetentionCleanup()} className="h-8 text-xs">
            {cleaning ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            Clean &gt;48h Now
          </Button>
        </div>
      )}

      {storage && !storage.bucket_persistent && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-600">
          Persistent model storage is not mounted. Model downloads are disabled so weights are not lost when the backend restarts.
        </p>
      )}

      {videoModels.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-border/50 bg-background/50 p-3.5 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <Film className="size-3.5 text-primary" /> Active Generation Engines (ZeroGPU Spaces + Local)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {videoModels.map((vm) => (
              <div key={vm.id} className="rounded-xl bg-muted/40 p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{vm.name}</span>
                  {vm.badge && <Badge variant="secondary" className="text-[10px]">{vm.badge}</Badge>}
                </div>
                <p className="text-[11px] text-muted-foreground line-clamp-2">{vm.description || vm.space}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {hostedTextModels.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-border/50 bg-background/50 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Sparkles className="size-3.5 text-primary" /> Hosted Story Model Registry · {hostedTextModels.length} models
            </p>
            <Badge variant={hostedTextConfig?.configured ? "default" : "secondary"}>
              {hostedTextConfig?.configured ? "Hosted API key configured" : "Optional hosted API · key not set"}
            </Badge>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Optional hosted story models. They run remotely and are pay-per-use; adding OPENUNCENSORED_API_KEY enables them. Without a key, story generation can use your configured local Ollama/Qwen model or other configured providers. Set OPENUNCENSORED_MODEL on the backend to pin a hosted model.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {hostedTextModels.slice(0, 4).map((model) => (
              <div key={model.id} className="rounded-xl bg-muted/40 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium truncate">{model.name}</p>
                  <Badge variant={model.available_now ? "default" : "secondary"}>{model.available_now ? "Available" : "Offline"}</Badge>
                </div>
                <p className="text-[10px] text-muted-foreground truncate">{model.id}</p>
              </div>
            ))}
          </div>
          <details className="rounded-xl bg-muted/30 p-2.5">
            <summary className="cursor-pointer font-medium">
              Browse other hosted models ({Math.max(0, hostedTextModels.length - 4)})
            </summary>
            <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
              {hostedTextModels.slice(4).map((model) => (
                <div key={model.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1.5">
                  <span className="min-w-0 truncate">{model.name} <span className="text-muted-foreground">· {model.id}</span></span>
                  <Badge variant={model.available_now ? "default" : "secondary"}>{model.available_now ? "Available" : "Offline"}</Badge>
                </div>
              ))}
            </div>
          </details>
        </div>
      )}

      {storage?.installed_model_inventory?.length ? (
        <div className="space-y-1 rounded-xl border border-border/50 bg-background/50 p-3 text-xs">
          <p className="font-semibold text-foreground">Detected local Hugging Face cache</p>
          {storage.installed_model_inventory.map((m) => (
            <p key={m.model_id} className={m.complete ? "text-emerald-500" : "text-amber-500"}>
              {m.complete ? "Verified" : "Incomplete"} · {m.model_id} · {m.file_count} files · {(m.size_bytes / (1024 ** 3)).toFixed(1)} GB
              {!m.complete && m.missing.length ? ` · Missing: ${m.missing.slice(0, 3).join(", ")}` : ""}
            </p>
          ))}
        </div>
      ) : null}

      {models.length > 0 && (
        <div className="space-y-3">
          {Array.from(new Set(models.map((model) => model.role))).map((role) => {
            const categoryModels = models.filter((model) => model.role === role);
            const usableModels = categoryModels.filter((model) => model.runtime_supported !== false && model.download_supported !== false);
            const selectedId = selectedLocalModels[role] || usableModels[0]?.id || categoryModels[0]?.id;
            const m = categoryModels.find((model) => model.id === selectedId) || categoryModels[0];
            const categoryName = m.category || role.replaceAll("_", " ");
            const isCached = storage?.cached_models?.includes(m.id);
            const isDownloading = downloadingId === m.id;
            return (
              <div key={role} className="rounded-2xl border border-border/50 bg-background/50 p-3.5 text-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{categoryName}</span>
                  {usableModels.length > 1 && (
                    <select
                      aria-label={"Select " + categoryName + " model"}
                      className="max-w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                      value={selectedId}
                      onChange={(event) => selectCategoryModel(role, event.target.value)}
                    >
                      {usableModels.map((option) => (
                        <option key={option.id} value={option.id}>{option.name} · {option.size_gb} GB</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground truncate">{m.name}</span>
                    <Badge variant={isCached ? "default" : "secondary"} className="border-0 shrink-0">
                      {isCached ? "Verified" : m.size_gb + " GB"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{m.description}</p>
                  {isCached && m.integrity && (
                    <p className="mt-1 text-[10px] text-emerald-500">
                      {m.integrity.file_count ?? 0} files · {((m.integrity.size_bytes ?? 0) / (1024 ** 3)).toFixed(1)} GB present · snapshot complete
                    </p>
                  )}
                  {m.runtime_supported === false && (
                    <p className="mt-1 text-[10px] text-amber-500">{m.unsupported_reason || "No compatible runtime loader is available."}</p>
                  )}
                  {!isCached && m.integrity?.missing?.length ? (
                    <p className="mt-1 text-[10px] text-amber-500">Cache incomplete: {m.integrity.missing.join(", ")}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isCached ? "secondary" : "default"}
                  disabled={busy || isCached || m.download_supported === false || !storage?.bucket_persistent}
                  onClick={() => void downloadAction.run(m.id)}
                  className="h-8 w-full text-xs"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" /> Downloading to /data...
                    </>
                  ) : isCached ? (
                    <>
                      <CheckCircle2 className="mr-1.5 size-3.5 text-emerald-400" /> Cached in Storage
                    </>
                  ) : m.download_supported === false ? (
                    <>
                      <AlertCircle className="mr-1.5 size-3.5" /> {m.execution_mode === "external" ? "External runtime" : "No app runtime"}
                    </>
                  ) : (
                    <>
                      <Download className="mr-1.5 size-3.5" /> Download to Server
                    </>
                  )}
                </Button>
                </div>
                {categoryModels.some((option) => option.runtime_supported === false) && (
                  <div className="mt-2 space-y-1 rounded-lg bg-muted/30 p-2 text-[10px] text-muted-foreground">
                    {categoryModels.some((option) => option.runtime_supported === false && option.execution_mode === "external") && (
                      <p>Integrated through an external runtime; weights are managed there:</p>
                    )}
                    {categoryModels.filter((option) => option.runtime_supported === false && option.execution_mode === "external").map((option) => (
                      <p key={option.id}><span className="font-medium">{option.name}</span> · {option.unsupported_reason || "No compatible runtime loader."}</p>
                    ))}
                    {categoryModels.some((option) => option.runtime_supported === false && option.execution_mode !== "external") && (
                      <>
                        <p>No runnable adapter is available for these models:</p>
                        {categoryModels.filter((option) => option.runtime_supported === false && option.execution_mode !== "external").map((option) => (
                          <p key={option.id}><span className="font-medium">{option.name}</span> · {option.unsupported_reason || "No compatible runtime loader."}</p>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      </div>
  );
}
