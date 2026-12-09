"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, PlugZap, RotateCcw, WifiOff } from "lucide-react";
import { InteractiveReply } from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncAction } from "@/hooks/use-async-action";
import {
  DEFAULT_BACKEND_URL,
  getClientBackendUrl,
  setClientBackendUrl,
  validateBackendUrl,
} from "@/lib/backend-url-client";

function emitBackendChanged(url: string | null) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("artemis:backend-changed", { detail: { url } }));
  }
}

function formatConnectionError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err || fallback);
  if (/timed?\s*out|aborted/i.test(msg)) {
    return "Connection timed out waiting for backend response. Verify the Space is awake/URL is correct and click Test.";
  }
  return msg || fallback;
}

export function BackendConnectionSettings() {
  const [url, setUrl] = useState<string>(DEFAULT_BACKEND_URL);
  const [connectionState, setConnectionState] = useState<{
    type: "idle" | "checking" | "connected" | "error";
    message?: string;
  }>({ type: "idle" });

  const probeUrl = useCallback(async (candidateUrl: string) => {
    const check = validateBackendUrl(candidateUrl);
    if (!check.valid) {
      setConnectionState({ type: "error", message: check.error });
      return;
    }
    if (check.url !== candidateUrl) setUrl(check.url);
    setConnectionState({ type: "checking", message: "Checking..." });
    try {
      const res = await fetch("/api/settings/backend-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", url: check.url }),
        signal: AbortSignal.timeout(26_000),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reachable) {
        const version = data.health?.version ? `v${data.health.version}` : "online";
        const ms = typeof data.latencyMs === "number" ? ` · ${data.latencyMs}ms` : "";
        setConnectionState({ type: "connected", message: `Connected (${version}${ms})` });
      } else {
        setConnectionState({ type: "error", message: String(data.error || `HTTP ${res.status}`) });
      }
    } catch (err) {
      setConnectionState({
        type: "error",
        message: formatConnectionError(err, "Backend unreachable"),
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    const local = getClientBackendUrl();
    const timer = setTimeout(() => {
      if (!active) return;
      if (local) {
        setUrl(local);
      }
      fetch("/api/settings/backend-url", { signal: AbortSignal.timeout(12_000) })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active) return;
          const target = local || data?.url || DEFAULT_BACKEND_URL;
          setUrl(target);
          void probeUrl(target);
        })
        .catch(() => {
          if (active && local) void probeUrl(local);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [probeUrl]);

  const testAction = useAsyncAction(
    async ({ setProgress }) => {
      const check = validateBackendUrl(url);
      if (!check.valid) {
        setConnectionState({ type: "error", message: check.error });
        throw new Error(check.error);
      }
      if (check.url !== url) setUrl(check.url);
      setProgress(45);
      const res = await fetch("/api/settings/backend-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", url: check.url }),
        signal: AbortSignal.timeout(26_000),
      });
      const data = await res.json().catch(() => ({}));
      setProgress(90);
      if (res.ok && data.reachable) {
        const version = data.health?.version ? ` (v${data.health.version})` : "";
        const ms = typeof data.latencyMs === "number" ? ` · ${data.latencyMs}ms` : "";
        setConnectionState({ type: "connected", message: `Connected${version}${ms}` });
        return check.normalizedFromHf
          ? `Converted Space link to ${check.url} and connected${version}`
          : `Backend reachable${version}${ms}`;
      }
      const msg = String(data.error || "Backend unreachable");
      setConnectionState({ type: "error", message: msg });
      throw new Error(msg);
    },
    {
      successMessage: (msg) => msg,
      autoClearMs: 5000,
    },
  );

  const saveAction = useAsyncAction(
    async ({ setProgress }) => {
      const check = validateBackendUrl(url);
      if (!check.valid) {
        setConnectionState({ type: "error", message: check.error });
        throw new Error(check.error);
      }
      setProgress(50);
      const res = await fetch("/api/settings/backend-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: check.url }),
        signal: AbortSignal.timeout(8000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(String(data.error || "Failed to save Backend URL"));
      }
      setProgress(95);
      setClientBackendUrl(check.url);
      setUrl(check.url);
      emitBackendChanged(check.url);
      void probeUrl(check.url);
    },
    { successMessage: "Backend URL saved & active across studio.", autoClearMs: 4000 },
  );

  const resetAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(50);
      const res = await fetch("/api/settings/backend-url", {
        method: "DELETE",
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) throw new Error("Failed to reset Backend URL");
      setClientBackendUrl(null);
      setUrl(DEFAULT_BACKEND_URL);
      emitBackendChanged(DEFAULT_BACKEND_URL);
      void probeUrl(DEFAULT_BACKEND_URL);
    },
    {
      successMessage: `Reset to local backend (${DEFAULT_BACKEND_URL}).`,
      autoClearMs: 4000,
    },
  );

  const busy = testAction.running || saveAction.running || resetAction.running;
  const activeReply = testAction.reply || saveAction.reply || resetAction.reply;
  const activeProgress = testAction.running
    ? testAction.progress
    : saveAction.running
      ? saveAction.progress
      : resetAction.progress;

  return (
    <div className="space-y-4 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Enter your Hugging Face Space direct URL (
          <code className="rounded bg-background/70 px-1 py-0.5 text-[11px]">
            https://user-space.hf.space
          </code>
          ), Cloudflare Tunnel, or{" "}
          <code className="rounded bg-background/70 px-1 py-0.5 text-[11px]">
            http://127.0.0.1:8000
          </code>
          .
        </p>

        {connectionState.type === "checking" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            {connectionState.message || "Checking..."}
          </span>
        )}
        {connectionState.type === "connected" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-500">
            <Check className="size-3.5" />
            {connectionState.message || "Connected"}
          </span>
        )}
        {connectionState.type === "error" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-3 py-1 text-xs font-medium text-destructive">
            <WifiOff className="size-3.5" />
            {connectionState.message || "Unreachable"}
          </span>
        )}
      </div>

      <InteractiveReply
        running={busy}
        progress={activeProgress}
        loadingLabel={
          testAction.running
            ? "Testing backend connection (up to 12s)..."
            : resetAction.running
              ? "Resetting to default backend..."
              : "Saving backend URL..."
        }
        reply={activeReply}
        onDismiss={() => {
          testAction.clearReply();
          saveAction.clearReply();
          resetAction.clearReply();
        }}
      />

      <div className="space-y-2">
        <Label htmlFor="backend-url-input" className="text-xs">
          Backend URL
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="backend-url-input"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-user-space.hf.space"
            className="h-9 flex-1 border-0 bg-background/70 font-mono text-xs sm:text-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void testAction.run()}
              disabled={busy}
              className="h-9 flex-1 sm:flex-none"
            >
              {testAction.running ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <PlugZap className="mr-1.5 size-3.5" />
              )}
              Test
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void saveAction.run()}
              disabled={busy}
              className="h-9 flex-1 sm:flex-none"
            >
              {saveAction.running ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
              Save
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void resetAction.run()}
              disabled={busy}
              title="Reset to local default"
              className="h-9 w-9 shrink-0"
            >
              <RotateCcw className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
