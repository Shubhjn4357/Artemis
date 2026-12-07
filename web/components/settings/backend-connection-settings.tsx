"use client";

import { useEffect, useState } from "react";
import { Check, Globe, Loader2, PlugZap, RotateCcw, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_BACKEND_URL,
  getClientBackendUrl,
  setClientBackendUrl,
  validateBackendUrl,
} from "@/lib/backend-url-client";

export function BackendConnectionSettings() {
  const [url, setUrl] = useState<string>(DEFAULT_BACKEND_URL);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    type: "idle" | "connected" | "error";
    message?: string;
  }>({ type: "idle" });

  useEffect(() => {
    const local = getClientBackendUrl();
    if (local) {
      setUrl(local);
    }
    fetch("/api/settings/backend-url")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.url && !local) {
          setUrl(data.url);
        }
      })
      .catch(() => {});
  }, []);

  const handleTest = async () => {
    const check = validateBackendUrl(url);
    if (!check.valid) {
      setStatus({ type: "error", message: check.error });
      toast.error(check.error);
      return;
    }

    setTesting(true);
    setStatus({ type: "idle" });
    try {
      const res = await fetch("/api/settings/backend-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", url: check.url }),
      });
      const data = await res.json();
      if (res.ok && data.reachable) {
        const version = data.health?.version ? ` (v${data.health.version})` : "";
        setStatus({ type: "connected", message: `Connected${version}` });
        toast.success(`Backend reachable${version}`);
      } else {
        const msg = data.error || "Backend unreachable";
        setStatus({ type: "error", message: msg });
        toast.error(msg);
      }
    } catch {
      setStatus({ type: "error", message: "Failed to reach test endpoint" });
      toast.error("Failed to test connection");
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    const check = validateBackendUrl(url);
    if (!check.valid) {
      setStatus({ type: "error", message: check.error });
      toast.error(check.error);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings/backend-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: check.url }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Failed to save Backend URL");
        return;
      }
      setClientBackendUrl(check.url);
      setUrl(check.url);
      toast.success("Backend URL saved");
    } catch {
      toast.error("Failed to save Backend URL");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await fetch("/api/settings/backend-url", { method: "DELETE" });
      setClientBackendUrl(null);
      setUrl(DEFAULT_BACKEND_URL);
      setStatus({ type: "idle" });
      toast.success("Reset to local backend (http://127.0.0.1:8000)");
    } catch {
      toast.error("Failed to reset Backend URL");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Backend Connection</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Paste the Cloudflare Quick Tunnel URL printed when starting the local studio
            (e.g. <code className="text-xs">https://xxxx.trycloudflare.com</code>) or use{" "}
            <code className="text-xs">http://127.0.0.1:8000</code> for local-only mode.
          </p>
        </div>

        {status.type === "connected" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-400">
            <Check className="h-3.5 w-3.5" />
            {status.message || "Connected"}
          </span>
        )}
        {status.type === "error" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-3 py-1 text-xs font-medium text-destructive">
            <WifiOff className="h-3.5 w-3.5" />
            {status.message || "Unreachable"}
          </span>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="backend-url-input">Backend URL</Label>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            id="backend-url-input"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-tunnel.trycloudflare.com"
            className="font-mono text-sm flex-1"
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleTest}
            disabled={testing || saving}
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <PlugZap className="h-4 w-4 mr-2" />
            )}
            Test Connection
          </Button>
          <Button type="button" onClick={handleSave} disabled={testing || saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Save
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleReset}
            disabled={testing || saving}
            title="Reset to local default"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
