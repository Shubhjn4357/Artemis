"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Cpu, KeyRound, Share2 } from "lucide-react";
import { toast } from "sonner";
import { backendFetch } from "@/lib/backend-url-client";
import { CppStatusInfo } from "@/lib/cpp-styles-types";
import { DrawerFrame } from "./drawer-frame";
import { EngineSettingsTab, SystemTelemetrySummary } from "./engine-settings-tab";

interface SocialSettingsDrawerProps {
  mode: "social" | "settings";
  open: boolean;
  publishDraft?: { title: string; videoUrl: string } | null;
  onClose: () => void;
}

interface SocialConnection {
  provider?: string;
  username?: string;
  channel_title?: string;
}

export function SocialSettingsDrawer({
  mode,
  open,
  publishDraft,
  onClose,
}: SocialSettingsDrawerProps) {
  const [tab, setTab] = useState<"social" | "settings">(mode);
  const [connections, setConnections] = useState<Record<string, SocialConnection>>({});
  const [tokenProvider, setTokenProvider] = useState<"youtube" | "instagram">("youtube");
  const [accessToken, setAccessToken] = useState("");
  const [publishTitle, setPublishTitle] = useState(publishDraft?.title ?? "");
  const [publishMsg, setPublishMsg] = useState("");
  const [publishVideoUrl, setPublishVideoUrl] = useState(publishDraft?.videoUrl ?? "");

  const [cppStatus, setCppStatus] = useState<CppStatusInfo | null>(null);
  const [sysStatus, setSysStatus] = useState<SystemTelemetrySummary | null>(null);

  const loadData = useCallback(async () => {
    const [connRes, cppRes, sysRes] = await Promise.all([
      backendFetch("/api/social-hub/connections").catch(() => null),
      backendFetch("/api/cpp-styles/status").catch(() => null),
      backendFetch("/api/status").catch(() => null),
    ]);
    if (connRes?.ok) {
      const cj = (await connRes.json()) as { connections?: Record<string, SocialConnection> };
      setConnections(cj.connections ?? {});
    }
    if (cppRes?.ok) {
      setCppStatus((await cppRes.json()) as CppStatusInfo);
    }
    if (sysRes?.ok) {
      setSysStatus((await sysRes.json()) as SystemTelemetrySummary);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const kick = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(kick);
  }, [open, loadData]);

  const connectOAuth = async (provider: string) => {
    try {
      const res = await backendFetch(`/api/social-hub/oauth/${provider}/authorize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ redirect_uri: `${window.location.origin}/api/social-hub/oauth/${provider}/callback` }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "OAuth app credentials not configured on backend");
      }
      const json = (await res.json()) as { auth_url?: string; url?: string };
      const url = json.auth_url || json.url;
      if (url) window.location.href = url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "OAuth start failed");
    }
  };

  const connectDirectToken = async () => {
    if (!accessToken.trim()) return;
    try {
      const res = await backendFetch("/api/social-hub/connections/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: tokenProvider, access_token: accessToken.trim() }),
      });
      if (!res.ok) throw new Error("Failed to validate access token");
      toast.success(`Connected ${tokenProvider}`);
      setAccessToken("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Connection failed");
    }
  };

  const handlePublish = async () => {
    const activeProviders = Object.keys(connections);
    if (!activeProviders.length) {
      toast.error("Connect YouTube or Instagram first.");
      return;
    }
    try {
      const res = await backendFetch("/api/social-hub/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providers: activeProviders,
          title: publishTitle.trim(),
          message: publishMsg.trim() || publishTitle.trim(),
          video_url: publishVideoUrl.trim(),
        }),
      });
      if (!res.ok) throw new Error("Publish request failed");
      toast.success("Queued publish across connected channels");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish error");
    }
  };

  return (
    <DrawerFrame
      open={open}
      title={tab === "social" ? "Social Hub & Voices" : "Engine & C++20 Settings"}
      subtitle="Connect publishing accounts, inspect compiler telemetry, and configure backend routing."
      onClose={onClose}
    >
      <div className="mb-5 flex w-fit rounded-full border border-white/15 bg-black/40 p-0.5 text-xs">
        <button
          type="button"
          onClick={() => setTab("social")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition ${
            tab === "social" ? "bg-[#faf8f2] text-[#17171a]" : "text-[#bcbcc2] hover:text-white"
          }`}
        >
          <Share2 className="h-3.5 w-3.5" /> Social Hub
        </button>
        <button
          type="button"
          onClick={() => setTab("settings")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition ${
            tab === "settings" ? "bg-[#faf8f2] text-[#17171a]" : "text-[#bcbcc2] hover:text-white"
          }`}
        >
          <Cpu className="h-3.5 w-3.5" /> Engine &amp; Compiler
        </button>
      </div>

      {tab === "social" ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {(["youtube", "instagram"] as const).map((prov) => {
              const conn = connections[prov];
              return (
                <div key={prov} className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121216] p-4">
                  <div>
                    <div className="text-sm font-medium capitalize text-[#faf8f2]">{prov}</div>
                    <div className="text-xs text-[#9d9da6]">
                      {conn ? `Connected (${conn.channel_title || conn.username || "Active"})` : "Not connected"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void connectOAuth(prov)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      conn ? "border border-emerald-400/40 text-emerald-300" : "bg-[#ffdb86] text-[#1a1712]"
                    }`}
                  >
                    {conn ? "Reconnect" : "OAuth Connect"}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 rounded-2xl border border-white/10 bg-[#121216] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#ffdb86]">
              <KeyRound className="h-3.5 w-3.5" /> Direct Token Connect
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={tokenProvider}
                onChange={(e) => setTokenProvider(e.target.value === "instagram" ? "instagram" : "youtube")}
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              >
                <option value="youtube">YouTube</option>
                <option value="instagram">Instagram</option>
              </select>
              <input
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="Paste OAuth access token…"
                className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={connectDirectToken}
                className="rounded-full bg-[#faf8f2] px-4 py-2 text-xs font-semibold text-[#17171a] hover:bg-[#ffdb86]"
              >
                Save Token
              </button>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#121216] p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-[#9d9da6]">Quick Cross-Post</div>
            <input
              type="text"
              value={publishTitle}
              onChange={(e) => setPublishTitle(e.target.value)}
              placeholder="Video title"
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={publishVideoUrl}
              onChange={(e) => setPublishVideoUrl(e.target.value)}
              placeholder="Video URL (auto-filled when publishing from My Videos)"
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              value={publishMsg}
              onChange={(e) => setPublishMsg(e.target.value)}
              placeholder="Caption / hashtags…"
              className="w-full rounded-xl border border-white/15 bg-black/40 p-3 text-xs text-white"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handlePublish}
                className="rounded-full bg-[#ffdb86] px-5 py-2 text-xs font-semibold text-[#1a1712] hover:bg-[#ffe5ac]"
              >
                Publish Now
              </button>
            </div>
          </div>
        </div>
      ) : (
        <EngineSettingsTab cppStatus={cppStatus} sysStatus={sysStatus} onRefresh={() => void loadData()} />
      )}
    </DrawerFrame>
  );
}
