"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Cpu, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { backendFetch } from "@/lib/backend-url-client";
import { CppStatusInfo } from "@/lib/cpp-styles-types";
import { DrawerFrame } from "./drawer-frame";
import { EngineSettingsTab, SystemTelemetrySummary } from "./engine-settings-tab";
import { SOCIAL_PROVIDERS, SocialHubForms } from "./social-hub-forms";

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
        throw new Error(err.detail || "Configure OAuth App ID / Secret below first or use Direct Token");
      }
      const json = (await res.json()) as { auth_url?: string; url?: string };
      const url = json.auth_url || json.url;
      if (url) window.location.assign(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "OAuth start failed");
    }
  };

  const disconnectAccount = async (provider: string) => {
    try {
      const res = await backendFetch(`/api/social-hub/connections/${provider}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Disconnected account");
        await loadData();
      }
    } catch {
      toast.error("Failed to disconnect");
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
            {SOCIAL_PROVIDERS.map(({ id, label }) => {
              const conn = connections[id] || (id === "instagram-standalone" ? connections.instagram : undefined);
              return (
                <div key={id} className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#121216] p-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#faf8f2]">{label}</div>
                    <div className="truncate text-xs text-[#9d9da6]">
                      {conn ? `Connected (${conn.channel_title || conn.username || "Active"})` : "Not connected"}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void connectOAuth(id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        conn ? "border border-emerald-400/40 text-emerald-300" : "bg-[#ffdb86] text-[#1a1712]"
                      }`}
                    >
                      {conn ? "Reconnect" : "OAuth Connect"}
                    </button>
                    {conn && (
                      <button
                        type="button"
                        onClick={() => void disconnectAccount(id)}
                        aria-label={`Disconnect ${label}`}
                        className="rounded-full p-1.5 text-[#9d9da6] hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <SocialHubForms
            connectedIds={Array.from(
              new Set(Object.keys(connections).map((k) => (k === "instagram" ? "instagram-standalone" : k)))
            )}
            initialTitle={publishDraft?.title ?? ""}
            initialVideoUrl={publishDraft?.videoUrl ?? ""}
            onConnected={() => void loadData()}
          />
        </div>
      ) : (
        <EngineSettingsTab cppStatus={cppStatus} sysStatus={sysStatus} onRefresh={() => void loadData()} />
      )}
    </DrawerFrame>
  );
}
