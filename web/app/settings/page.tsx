"use client";

import { useEffect, useState } from "react";
import { Bot, Check, Clapperboard, CreditCard, Languages, Loader2, Share2, Sparkles, Tag, Type } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FontSelectOption, type FontOption } from "@/components/font-select-option";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { AISettings, type AIPreferences } from "@/components/settings/ai-settings";
import { BackendConnectionSettings } from "@/components/settings/backend-connection-settings";
import { CloudGpuModelsSettings } from "@/components/settings/cloud-gpu-models";
import { BrandingSettings, type BrandingPreferences } from "@/components/settings/branding-settings";
import { IntroOutroSettings, type IntroOutroPreferences } from "@/components/settings/intro-outro-settings";
import {
  UploadPipelineSettings,
  type UploadPipelinePreferences,
} from "@/components/settings/upload-pipeline-settings";
import { getApiBase } from "@/lib/api";
import { cn } from "@/lib/utils";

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
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // 1. Fetch available fonts
    fetch(`${getApiBase()}/fonts`)
      .then((res) => (res.ok ? res.json() : { fonts: [] }))
      .then((data) => {
        if (Array.isArray(data.fonts)) setAvailableFonts(data.fonts);
      })
      .catch(() => {});

    // 2. Fetch persistent preferences
    fetch(`${getApiBase()}/preferences`)
      .then((res) => (res.ok ? res.json() : DEFAULT_PREFS))
      .then((data) => {
        const merged = { ...DEFAULT_PREFS, ...data };
        setPrefs(merged);
        setSavedSnapshot(JSON.stringify(merged));
      })
      .catch(() => {})
      .finally(() => setIsFetching(false));
  }, []);

  const updatePrefs = (patch: Partial<FullPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/preferences`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (res.ok) {
        setSavedSnapshot(JSON.stringify(prefs));
        setSuccess(true);
        toast.success("ArtemisStudio preferences saved successfully!");
        setTimeout(() => setSuccess(false), 2500);
      } else {
        toast.error("Failed to persist settings");
      }
    } catch {
      toast.error("Network error while saving settings");
    } finally {
      setIsLoading(false);
    }
  };

  const isDirty = savedSnapshot !== JSON.stringify(prefs);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-8 pb-32 sm:px-8 md:pt-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Studio Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure your local ArtemisStudio engine, AI models, brand watermarks, and auto-intro/outro.
          </p>
        </div>
      </div>

      <div className="mt-8 space-y-6">
        {/* Section 0: Backend Connection (Cloudflare Quick Tunnel / Local URL) */}
        <BackendConnectionSettings />

        {/* Section 1: Default Branding, Watermark & Social Tags */}
        <SettingsCard
          icon={<Tag className="size-4 text-emerald-500" />}
          title="Branding, Watermark & Default Tags"
          description="Customize default brand watermark, logo overlay, and auto-appended social hashtags."
        >
          <BrandingSettings prefs={prefs} onChange={updatePrefs} disabled={isLoading} />
        </SettingsCard>

        {/* Section 2: Upload Destination */}
        <SettingsCard
          icon={<Share2 className="size-4 text-sky-400" />}
          title="Save & Upload Destination"
          description="Choose whether finished clips save to Google Drive or upload straight to YouTube."
        >
          <UploadPipelineSettings prefs={prefs} onChange={updatePrefs} disabled={isLoading} />
        </SettingsCard>

        {/* Section 3: AI & Keys */}
        <SettingsCard
          icon={<Bot className="size-4 text-purple-500" />}
          title="AI Model & Keys"
          description="Pick your Gemini model, add your API key, and manage YouTube cookies."
        >
          <AISettings prefs={prefs} onChange={updatePrefs} disabled={isLoading} />
        </SettingsCard>

        {/* Section 3B: Cloud GPU & Runtime Models */}
        <SettingsCard
          icon={<Sparkles className="size-4 text-emerald-500" />}
          title="Cloud GPU & Local Models (/data Bucket)"
          description="Download open video-editing & video-generation models at runtime to your Hugging Face storage bucket."
        >
          <CloudGpuModelsSettings />
        </SettingsCard>

        {/* Section 4: Intro & Outro Clips */}
        <SettingsCard
          icon={<Clapperboard className="size-4 text-amber-500" />}
          title="Intro & Outro Clips"
          description="Add a short opening or closing clip to every video you create."
        >
          <IntroOutroSettings prefs={prefs} onChange={updatePrefs} disabled={isLoading} />
        </SettingsCard>

        {/* Section 5: Subtitle Fonts & Styling */}
        <SettingsCard
          icon={<Type className="size-4 text-blue-500" />}
          title="Default Subtitle & Caption Typography"
          description="Set default caption font family, font size, and highlight colors."
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Default Font</Label>
                <Select value={prefs.fontFamily} onValueChange={(v) => updatePrefs({ fontFamily: v })}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Select font" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableFonts.map((f) => (
                      <FontSelectOption key={f.name} font={f} />
                    ))}
                    {availableFonts.length === 0 && (
                      <FontSelectOption font={{ name: "TikTokSans-Bold", display_name: "TikTok Sans Bold", scope: "system" }} />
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
          </div>
        </SettingsCard>

        {/* Section 5: Local Lifetime License */}
        <SettingsCard
          icon={<CreditCard className="size-4 text-emerald-400" />}
          title="Local Engine License"
          description="ArtemisStudio operates 100% locally with zero cloud subscription fees."
        >
          <div className="flex items-center justify-between rounded-xl bg-muted/40 p-4 border">
            <div>
              <p className="text-sm font-semibold flex items-center gap-2">
                ArtemisStudio Lifetime Local Pro
                <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-500">
                  Active
                </span>
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Unlimited processing on Windows 11 CPU / Intel Iris Xe · Hardware-accelerated QSV
              </p>
            </div>
          </div>
        </SettingsCard>
      </div>

      {/* Floating Save Bar */}
      {(isDirty || isLoading || success) && (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pointer-events-none md:pl-64">
          <div className="pointer-events-auto flex w-full max-w-3xl items-center justify-between gap-4 rounded-2xl border bg-background/95 px-5 py-3 shadow-2xl backdrop-blur">
            <p className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
              {success ? (
                <>
                  <Check className="size-4 text-emerald-500" /> Settings saved!
                </>
              ) : (
                <>
                  <span className="size-2 rounded-full bg-amber-500 animate-pulse" /> Unsaved changes
                </>
              )}
            </p>
            <Button size="sm" onClick={handleSave} disabled={isLoading} className="gap-2 text-xs">
              {isLoading ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
              Save Preferences
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}

function SettingsCard({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-background overflow-hidden">
      <div className="flex items-start gap-3 border-b px-5 py-4 bg-muted/20">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">{icon}</span>
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
