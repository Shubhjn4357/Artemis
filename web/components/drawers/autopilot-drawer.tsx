"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Pause, Play, RefreshCw, Zap } from "lucide-react";
import { toast } from "sonner";
import { backendFetch, getBackendUrl } from "@/lib/backend-url-client";
import { AutomationStatusResponse } from "@/lib/automation-types";
import { CppStyleSummary, formatStyleNumber } from "@/lib/cpp-styles-types";
import { DrawerFrame } from "./drawer-frame";

interface AutopilotDrawerProps {
  open: boolean;
  selectedStyle: CppStyleSummary | null;
  onStatusSync: (enabled: boolean) => void;
  onClose: () => void;
}

interface AutomationEventItem {
  id?: string;
  stage?: string;
  event_type?: string;
  message?: string;
  created_at?: string;
}

export function AutopilotDrawer({
  open,
  selectedStyle,
  onStatusSync,
  onClose,
}: AutopilotDrawerProps) {
  const [status, setStatus] = useState<AutomationStatusResponse | null>(null);
  const [events, setEvents] = useState<AutomationEventItem[]>([]);
  const [nichePrompt, setNichePrompt] = useState("");
  const [youtubePublish, setYoutubePublish] = useState(false);
  const [instagramPublish, setInstagramPublish] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const [sRes, eRes] = await Promise.all([
        backendFetch("/api/automation/status"),
        backendFetch("/api/automation/events"),
      ]);
      if (sRes.ok) {
        const sJson = (await sRes.json()) as AutomationStatusResponse;
        setStatus(sJson);
        setNichePrompt(sJson.config.custom_niche_prompt ?? "");
        setYoutubePublish(Boolean(sJson.config.platforms?.youtube));
        setInstagramPublish(Boolean(sJson.config.platforms?.instagram));
        onStatusSync(Boolean(sJson.config.enabled));
      }
      if (eRes.ok) {
        const eJson = (await eRes.json()) as { events?: AutomationEventItem[] };
        setEvents((eJson.events ?? []).slice(0, 12));
      }
    } catch {
      // ignore transient network errors
    }
  }, [onStatusSync]);

  useEffect(() => {
    if (!open) return;
    const kick = window.setTimeout(() => void loadStatus(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void loadStatus();
    }, 6000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(timer);
    };
  }, [open, loadStatus]);

  const enabled = Boolean(status?.config.enabled);

  const toggleAutopilot = async () => {
    setBusy(true);
    try {
      const ep = enabled ? "/api/automation/disable" : "/api/automation/enable";
      const res = await backendFetch(ep, { method: "POST" });
      if (!res.ok) throw new Error("Failed to toggle Autopilot");
      toast.success(enabled ? "Autopilot paused" : "24/7 Autopilot enabled");
      await loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Toggle failed");
    } finally {
      setBusy(false);
    }
  };

  const runSingleCycle = async () => {
    setBusy(true);
    try {
      const res = await backendFetch("/api/automation/run-once", { method: "POST" });
      if (!res.ok) throw new Error("Failed to trigger single cycle");
      toast.success("Triggered single Autopilot C++ 3D production cycle");
      await loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Trigger failed");
    } finally {
      setBusy(false);
    }
  };

  const saveConfig = async (overrideStyleId?: string) => {
    setBusy(true);
    try {
      const targetStyle =
        overrideStyleId ?? (selectedStyle ? selectedStyle.style_id : status?.config.visual_style_id || "cpp_auto");
      const payload = {
        custom_niche_prompt: nichePrompt.trim(),
        visual_style_id: targetStyle,
        platforms: { youtube: youtubePublish, instagram: instagramPublish },
        auto_publish: youtubePublish || instagramPublish,
      };
      const res = await backendFetch("/api/automation/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update config");
      toast.success("Autopilot C++ 3D configuration saved");
      await loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const savedStyleId = status?.config.visual_style_id || "cpp_auto";
  const isAutoStyle = savedStyleId === "auto" || savedStyleId === "cpp_auto";

  const baseUrl = getBackendUrl().replace(/\/$/, "");

  return (
    <DrawerFrame
      open={open}
      title="24/7 Autopilot"
      subtitle="Autonomous topic discovery, C++20 3D visual direction, Kokoro TTS, QA gates, and social publishing."
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Status & Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-black/30 p-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#bcbcc2]">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  enabled ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-[#6f6f78]"
                }`}
              />
              {status?.ui_status ?? (enabled ? "Running" : "Paused")}
            </div>
            <p className="mt-1 text-sm text-[#faf8f2]">
              {status?.cycle_activity || "Ready to generate C++20 3D reels autonomously."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadStatus}
              aria-label="Refresh status"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-[#dfdfe2] hover:text-[#ffdb86]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={runSingleCycle}
              className="flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-medium text-[#faf8f2] transition hover:border-[#ffdb86] hover:text-[#ffdb86] disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              Run 1 Cycle
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={toggleAutopilot}
              className={`flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                enabled
                  ? "bg-white/15 text-white hover:bg-red-500/20 hover:text-red-300"
                  : "bg-[#ffdb86] text-[#1a1712] hover:bg-[#ffe5ac]"
              }`}
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : enabled ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              {enabled ? "Pause Autopilot" : "Start 24/7 Autopilot"}
            </button>
          </div>
        </div>

        {/* Niche, Style & Platforms Config */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#121216] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#bcbcc2]">
            <span className="flex flex-wrap items-center gap-2">
              <span>
                Style lock:{" "}
                <strong className="text-[#ffdb86]">
                  {selectedStyle
                    ? `#${formatStyleNumber(selectedStyle.number)} ${selectedStyle.name}`
                    : isAutoStyle
                      ? "Auto-match (C++20 3D)"
                      : savedStyleId}
                </strong>
              </span>
              {(!isAutoStyle || selectedStyle) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveConfig("cpp_auto")}
                  className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-[#dfdfe2] hover:border-[#ffdb86] hover:text-[#ffdb86]"
                >
                  Use Auto-match
                </button>
              )}
            </span>
            <div className="flex items-center gap-4 text-[#dfdfe2]">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={youtubePublish}
                  onChange={(e) => setYoutubePublish(e.target.checked)}
                  className="accent-[#ffdb86]"
                />
                YouTube Shorts
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={instagramPublish}
                  onChange={(e) => setInstagramPublish(e.target.checked)}
                  className="accent-[#ffdb86]"
                />
                Instagram Reels
              </label>
            </div>
          </div>

          <input
            type="text"
            value={nichePrompt}
            onChange={(e) => setNichePrompt(e.target.value)}
            placeholder="Optional custom niche/topic focus (e.g., nocturnal architectural mysteries, deep sea optics)…"
            className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-sm text-white placeholder:text-[#7e7e88]"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => void saveConfig()}
              className="rounded-full bg-[#faf8f2] px-4 py-1.5 text-xs font-semibold text-[#17171a] transition hover:bg-[#ffdb86]"
            >
              Save Autopilot Settings
            </button>
          </div>
        </div>

        {/* Latest Artifact Preview */}
        {status?.latest_artifact?.preview_url && (
          <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
            <div className="mb-2 text-xs font-medium text-[#ffdb86]">Latest Autonomous Render</div>
            <video
              src={`${baseUrl}${status.latest_artifact.preview_url}`}
              controls
              className="aspect-video w-full rounded-xl bg-black object-contain"
            />
          </div>
        )}

        {/* Recent Event Stream */}
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-4">
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#9d9da6]">Recent Activity</h3>
          {events.length === 0 ? (
            <p className="text-xs text-[#888891]">No recent events recorded.</p>
          ) : (
            <ul className="max-h-44 space-y-1.5 overflow-y-auto text-xs text-[#d6d7d0]">
              {events.map((ev, idx) => (
                <li key={ev.id ?? idx} className="flex items-start gap-2 border-b border-white/5 pb-1">
                  <span className="shrink-0 font-mono text-[11px] text-[#ffdb86]">{ev.stage ?? ev.event_type ?? "LOG"}</span>
                  <span className="flex-1">{ev.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </DrawerFrame>
  );
}
