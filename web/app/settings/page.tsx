"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clapperboard,
  CreditCard,
  KeyRound,
  Loader2,
  Server,
  Share2,
  Sliders,
  Sparkles,
  Tag,
  Type,
} from "lucide-react";
import { FontSelectOption, type FontOption } from "@/components/font-select-option";
import type { AIPreferences } from "@/components/settings/ai-settings";
import { BackendConnectionSettings } from "@/components/settings/backend-connection-settings";
import { BrandingSettings, type BrandingPreferences } from "@/components/settings/branding-settings";
import { CloudGpuModelsSettings } from "@/components/settings/cloud-gpu-models";
import { IntroOutroSettings, type IntroOutroPreferences } from "@/components/settings/intro-outro-settings";
import {
  UploadPipelineSettings,
  type UploadPipelinePreferences,
} from "@/components/settings/upload-pipeline-settings";
import {
  CollapsiblePanel,
  InteractiveReply,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useAsyncAction } from "@/hooks/use-async-action";
import { getApiBase } from "@/lib/api";
import { getBackendRequestHeaders } from "@/lib/backend-url-client";
import "@/styles/settings.css";

interface FullPreferences
  extends BrandingPreferences,
    AIPreferences,
    IntroOutroPreferences,
    UploadPipelinePreferences {
  fontFamily: string;
  fontSize: number;
  fontColor: string;
  notifyOnCompletion: boolean;
}

const DEFAULT_PREFS: FullPreferences = {
  fontFamily: "TikTokSans-Bold",
  fontSize: 24,
  fontColor: "#FFFFFF",
  notifyOnCompletion: true,
  brandName: "ArtemisStudio",
  brandLogo: "",
  watermarkPosition: "top-right",
  watermarkOpacity: 85,
  defaultTags: "#shorts #viral #trending #fyp",
  defaultKeywords: "viral clips, podcast shorts, AI highlights",
  uploadDestination: "google_drive",
  antigravityEnabled: true,
  geminiModel: "gemini-2.5-flash",
  geminiApiKey: "",
  smartKeyframes: true,
  autoSocialCaptions: true,
  customIntro: { enabled: false, type: "image", url: "", duration: 2.0 },
  customOutro: { enabled: false, type: "image", url: "", duration: 3.0 },
};

export default function SettingsPage() {
  const [prefs, setPrefs] = useState<FullPreferences>(DEFAULT_PREFS);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(JSON.stringify(DEFAULT_PREFS));
  const [availableFonts, setAvailableFonts] = useState<FontOption[]>([]);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"server" | "publishing" | "branding">("server");

  const loadSettingsData = useCallback(async () => {
    const hdrs = getBackendRequestHeaders();
    try {
      const [fontsRes, prefsRes] = await Promise.all([
        fetch(`${getApiBase()}/fonts`, { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(24_000) }).catch(() => null),
        fetch(`${getApiBase()}/preferences`, { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(24_000) }),
      ]);
      if (fontsRes?.ok) {
        const fData = await fontsRes.json().catch(() => ({}));
        if (Array.isArray(fData.fonts)) setAvailableFonts(fData.fonts);
      }
      if (!prefsRes.ok) {
        const errBody = await prefsRes.json().catch(() => ({}));
        setSyncWarning(String(errBody.error || errBody.detail || `Backend returned HTTP ${prefsRes.status}`));
        return;
      }
      const pData = await prefsRes.json();
      const merged = { ...DEFAULT_PREFS, ...pData };
      setPrefs(merged);
      setSavedSnapshot(JSON.stringify(merged));
      setSyncWarning(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reach backend server.";
      setSyncWarning(/timed?\s*out|aborted/i.test(msg) ? "Request to backend server timed out." : msg);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSettingsData();
    }, 0);
    const onChanged = () => {
      void loadSettingsData();
    };
    window.addEventListener("artemis:backend-changed", onChanged);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("artemis:backend-changed", onChanged);
    };
  }, [loadSettingsData]);

  const updatePrefs = (patch: Partial<FullPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  };

  const saveAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(40);
      const res = await fetch(`${getApiBase()}/preferences`, {
        method: "POST",
        headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(prefs),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error("Could not save studio preferences.");
      setProgress(90);
      setSavedSnapshot(JSON.stringify(prefs));
      setSyncWarning(null);
    },
    { successMessage: "All studio preferences saved.", autoClearMs: 4000 },
  );

  const isDirty = savedSnapshot !== JSON.stringify(prefs);

  return (
    <main className="page-settings mx-auto w-full max-w-4xl px-4 pt-8 pb-32 sm:px-8">
      <div className="space-y-5">
        {syncWarning && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">Backend connection unavailable</p>
                <p className="text-[11px] text-muted-foreground">{syncWarning} — update your Space URL in Backend Connection below.</p>
              </div>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadSettingsData()}>
              Retry Sync
            </Button>
          </div>
        )}
        <StudioPageHeader
          title="Studio Settings"
          subtitle="Configure your backend engine, cloud GPU models, AI brain, branding, and upload pipeline."
          icon={<Sliders className="size-5" />}
          actions={
            isDirty ? (
              <Button
                size="sm"
                onClick={() => void saveAction.run()}
                disabled={saveAction.running}
                className="gap-2"
              >
                {saveAction.running ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Check className="size-3.5" />
                )}
                Save Changes
              </Button>
            ) : null
          }
        />

        <InteractiveReply
          running={saveAction.running}
          progress={saveAction.progress}
          loadingLabel="Saving studio preferences..."
          reply={saveAction.reply}
          onDismiss={saveAction.clearReply}
        />

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/40 p-1">
          {[
            { id: "server", label: "Server & GPU" },
            { id: "publishing", label: "Publishing" },
            { id: "branding", label: "Branding & Type" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as "server" | "publishing" | "branding")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <Link
            href="/settings/api-keys"
            className="ml-auto flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          >
            <KeyRound className="size-3.5" />
            API Keys
          </Link>
        </div>

        {activeTab === "server" && (
          <div className="space-y-4">
            <StudioSurface className="space-y-3">
              <div className="flex items-center gap-2">
                <Server className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">Backend Connection</h2>
              </div>
              <BackendConnectionSettings />
            </StudioSurface>

            <StudioSurface className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-success" />
                  <h2 className="text-sm font-semibold">GPU Models &amp; /data Cache</h2>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-500">
                  ZeroGPU + Local
                </span>
              </div>
              <CloudGpuModelsSettings />
            </StudioSurface>
          </div>
        )}

        {activeTab === "publishing" && (
          <StudioSurface className="space-y-3">
            <div className="flex items-center gap-2">
              <Share2 className="size-4 text-sky-400" />
              <h2 className="text-sm font-semibold">Save &amp; Upload Destination</h2>
            </div>
            <UploadPipelineSettings
              prefs={prefs}
              onChange={updatePrefs}
              disabled={saveAction.running}
            />
          </StudioSurface>
        )}

        {activeTab === "branding" && (
          <div className="space-y-4">
            <StudioSurface className="space-y-3">
              <div className="flex items-center gap-2">
                <Tag className="size-4 text-emerald-500" />
                <h2 className="text-sm font-semibold">Branding &amp; Default Tags</h2>
              </div>
              <BrandingSettings prefs={prefs} onChange={updatePrefs} disabled={saveAction.running} />
            </StudioSurface>

            <StudioSurface className="space-y-3">
              <div className="flex items-center gap-2">
                <Clapperboard className="size-4 text-amber-500" />
                <h2 className="text-sm font-semibold">Intro &amp; Outro Clips</h2>
              </div>
              <IntroOutroSettings prefs={prefs} onChange={updatePrefs} disabled={saveAction.running} />
            </StudioSurface>

            <StudioSurface className="space-y-3">
              <div className="flex items-center gap-2">
                <Type className="size-4 text-blue-500" />
                <h2 className="text-sm font-semibold">Subtitle Typography</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Default Font</Label>
                  <Select
                    value={prefs.fontFamily}
                    onValueChange={(v) => updatePrefs({ fontFamily: v })}
                  >
                    <SelectTrigger className="h-9 text-xs border-0 bg-background/70">
                      <SelectValue placeholder="Select font" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableFonts.map((f) => (
                        <FontSelectOption key={f.name} font={f} />
                      ))}
                      {availableFonts.length === 0 && (
                        <FontSelectOption
                          font={{
                            name: "TikTokSans-Bold",
                            display_name: "TikTok Sans Bold",
                            scope: "system",
                          }}
                        />
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span>Font Size</span>
                    <span className="tabular-nums text-muted-foreground">{prefs.fontSize}px</span>
                  </div>
                  <Slider
                    min={14}
                    max={48}
                    step={2}
                    value={[prefs.fontSize]}
                    onValueChange={([v]) => updatePrefs({ fontSize: v })}
                  />
                </div>
              </div>
            </StudioSurface>
          </div>
        )}
      </div>

      {(isDirty || saveAction.running) && (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pointer-events-none md:pl-64">
          <div className="pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl bg-background/95 px-5 py-3 shadow-2xl backdrop-blur">
            <p className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
              <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
              Unsaved changes
            </p>
            <Button
              size="sm"
              onClick={() => void saveAction.run()}
              disabled={saveAction.running}
              className="gap-2 text-xs"
            >
              {saveAction.running ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              Save Preferences
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
