"use client";

import { useCallback, useEffect, useState } from "react";
import { Cpu, RefreshCw, CheckCircle2, AlertCircle, Send, Sparkles } from "lucide-react";

export interface OllamaModelInfo {
  name: string;
  size_gb: number;
  modified_at?: string | null;
}

export interface LocalModelsStatus {
  config: {
    active_llm: string | null;
    ollama_url: string;
    whisper_model: string;
    whisper_device: string;
  };
  ollama: {
    available: boolean;
    url: string;
    models: OllamaModelInfo[];
    error: string | null;
  };
  whisper: {
    available: boolean;
    backend: string | null;
    cuda_available: boolean;
    supported_sizes: string[];
  };
  vision: {
    mediapipe: boolean;
    rembg: boolean;
    opencv: boolean;
  };
  media_engine: {
    ffmpeg: boolean;
    ffmpeg_path: string | null;
    ffprobe: boolean;
  };
}

const API_BASE = process.env.NEXT_PUBLIC_LOCAL_API_URL || "http://localhost:8000";

export function LocalModelHub() {
  const [status, setStatus] = useState<LocalModelsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [chatOutput, setChatOutput] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setBackendError(null);
    try {
      const res = await fetch(`${API_BASE}/api/models/local/status`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LocalModelsStatus;
      setStatus(data);
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : "Local backend unreachable");
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const updateConfig = async (patch: Partial<LocalModelsStatus["config"]>) => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/models/local/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchStatus();
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : "Failed to save config");
    } finally {
      setSaving(false);
    }
  };

  const runTestChat = async () => {
    if (!prompt.trim() || !status?.config.active_llm) return;
    setChatLoading(true);
    setChatOutput(null);
    try {
      const res = await fetch(`${API_BASE}/api/models/local/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), model: status.config.active_llm }),
      });
      const data = (await res.json()) as { response?: string; detail?: string };
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
      setChatOutput(data.response ?? "");
    } catch (err) {
      setChatOutput(`Error: ${err instanceof Error ? err.message : "Request failed"}`);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Local AI Models &amp; Media Engine</h2>
            <p className="text-xs text-muted-foreground">
              Real-time probe of Ollama LLMs, Whisper transcription, Vision &amp; FFmpeg on your machine.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchStatus()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-1.5 text-xs font-medium hover:bg-muted/60 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {backendError && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <p className="font-medium">Local Python backend offline ({API_BASE})</p>
            <p className="text-amber-200/80 mt-0.5">
              Start <code className="font-mono">uvicorn src.web_studio.server:app --port 8000</code> to enable local model discovery and inference.
            </p>
          </div>
        </div>
      )}

      {status && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border/50 bg-background/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ollama LLMs</span>
              <span className={`inline-flex items-center gap-1 text-xs font-medium ${status.ollama.available ? "text-emerald-400" : "text-muted-foreground"}`}>
                {status.ollama.available ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                {status.ollama.available ? `${status.ollama.models.length} installed` : "Not running"}
              </span>
            </div>

            {status.ollama.available && status.ollama.models.length > 0 ? (
              <div className="space-y-2">
                <label className="block text-xs text-muted-foreground">Active Local LLM</label>
                <select
                  value={status.config.active_llm ?? ""}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ active_llm: e.target.value || null })}
                  className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs"
                >
                  <option value="">Select a local model...</option>
                  {status.ollama.models.map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name} ({m.size_gb} GB)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {status.ollama.available ? "No models pulled yet. Run `ollama pull llama3.2`." : status.ollama.error || "Start Ollama to use local LLMs."}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border/50 bg-background/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Whisper &amp; Vision</span>
              <span className={`inline-flex items-center gap-1 text-xs font-medium ${status.whisper.available ? "text-emerald-400" : "text-muted-foreground"}`}>
                {status.whisper.available ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                {status.whisper.backend ?? "Unavailable"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-muted-foreground mb-1">Whisper Size</label>
                <select
                  value={status.config.whisper_model}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ whisper_model: e.target.value })}
                  className="w-full rounded-lg border border-border/60 bg-background px-2 py-1 text-xs"
                >
                  {status.whisper.supported_sizes.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted-foreground mb-1">Device</label>
                <select
                  value={status.config.whisper_device}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ whisper_device: e.target.value })}
                  className="w-full rounded-lg border border-border/60 bg-background px-2 py-1 text-xs"
                >
                  <option value="auto">Auto ({status.whisper.cuda_available ? "CUDA" : "CPU"})</option>
                  <option value="cpu">CPU</option>
                  {status.whisper.cuda_available && <option value="cuda">CUDA</option>}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
              <span className={`rounded-md px-2 py-0.5 ${status.media_engine.ffmpeg ? "bg-emerald-500/15 text-emerald-300" : "bg-muted text-muted-foreground"}`}>
                FFmpeg {status.media_engine.ffmpeg ? "Ready" : "Missing"}
              </span>
              <span className={`rounded-md px-2 py-0.5 ${status.vision.mediapipe ? "bg-emerald-500/15 text-emerald-300" : "bg-muted text-muted-foreground"}`}>
                MediaPipe {status.vision.mediapipe ? "Ready" : "Missing"}
              </span>
              <span className={`rounded-md px-2 py-0.5 ${status.vision.rembg ? "bg-emerald-500/15 text-emerald-300" : "bg-muted text-muted-foreground"}`}>
                Rembg {status.vision.rembg ? "Ready" : "Missing"}
              </span>
            </div>
          </div>
        </div>
      )}

      {status?.ollama.available && status.config.active_llm && (
        <div className="rounded-xl border border-border/50 bg-background/40 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Quick Local Inference Test ({status.config.active_llm})
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void runTestChat();
              }}
              placeholder="Ask your local model for a 15s reel hook..."
              className="flex-1 rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => void runTestChat()}
              disabled={chatLoading || !prompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {chatLoading ? "Running..." : "Run"}
            </button>
          </div>
          {chatOutput !== null && (
            <pre className="whitespace-pre-wrap rounded-lg bg-muted/50 p-2.5 text-xs text-foreground/90 max-h-40 overflow-y-auto">
              {chatOutput}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
