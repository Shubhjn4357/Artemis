"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  Check,
  Clapperboard,
  CreditCard,
  Loader2,
  Server,
  Share2,
  Sliders,
  Sparkles,
  Tag,
  Type,
} from "lucide-react";
import { FontSelectOption, type FontOption } from "@/components/font-select-option";
import { AISettings, type AIPreferences } from "@/components/settings/ai-settings";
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
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useAsyncAction } from "@/hooks/use-async-action";
import { getApiBase } from "@/lib/api";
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
  const [isFetching, setIsFetching] = useState(true);

  useEffect(() => {
    fetch(`${getApiBase()}/fonts`)
      .then((res) => (res.ok ? res.json() : { fonts: [] }))
      .then((data) => {
        if (Array.isArray(data.fonts)) setAvailableFonts(data.fonts);
      })
      .catch(() => {});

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

  const saveAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(40);
      const res = await fetch(`${getApiBase()}/preferences`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!res.ok) throw new Error("Could not save studio preferences.");
      setProgress(90);
      setSavedSnapshot(JSON.stringify(prefs));
    },
    { successMessage: "All studio preferences saved.", autoClearMs: 4000 },
  );

  const isDirty = savedSnapshot !== JSON.stringify(prefs);

  if (isFetching) {
    return <PageSkeleton variant="list" cards={5} />;
  }

  return (
    <main className="page-settings mx-auto w-full max-w-4xl px-4 pt-8 pb-32 sm:px-8">
      <div className="space-y-5">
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

        <CollapsiblePanel
          title="Backend Connection"
          subtitle="Connect your Hugging Face ZeroGPU Space or local FastAPI engine"
          icon={<Server className="size-4 text-primary" />}
          defaultOpen
        >
          <BackendConnectionSettings />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Cloud GPU & Local Models (/data Bucket)"
          subtitle="Download open video-editing & video-generation models at runtime"
          badge="RTX Pro 6000"
          icon={<Sparkles className="size-4 text-emerald-500" />}
          defaultOpen
        >
          <CloudGpuModelsSettings />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="AI Model & Keys"
          subtitle="Pick your Gemini model, API key, and YouTube cookies"
          icon={<Bot className="size-4 text-purple-500" />}
        >
          <AISettings prefs={prefs} onChange={updatePrefs} disabled={saveAction.running} />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Save & Upload Destination"
          subtitle="Choose Google Drive or direct YouTube upload for finished clips"
          icon={<Share2 className="size-4 text-sky-400" />}
        >
          <UploadPipelineSettings
            prefs={prefs}
            onChange={updatePrefs}
            disabled={saveAction.running}
          />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Branding, Watermark & Default Tags"
          subtitle="Default watermark placement, brand name, and social hashtags"
          icon={<Tag className="size-4 text-emerald-500" />}
        >
          <BrandingSettings prefs={prefs} onChange={updatePrefs} disabled={saveAction.running} />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Intro & Outro Clips"
          subtitle="Automatically prepend or append branded clips to exports"
          icon={<Clapperboard className="size-4 text-amber-500" />}
        >
          <IntroOutroSettings prefs={prefs} onChange={updatePrefs} disabled={saveAction.running} />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Default Subtitle & Caption Typography"
          subtitle="Default caption font family and font size"
          icon={<Type className="size-4 text-blue-500" />}
        >
          <div className="grid gap-4 sm:grid-cols-2 pt-2">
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
        </CollapsiblePanel>

        <StudioSurface className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
              <CreditCard className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">ArtemisStudio Lifetime Pro</p>
              <p className="text-xs text-muted-foreground">
                Local &amp; ZeroGPU hybrid execution · Zero subscription fees
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-500">
            Active
          </span>
        </StudioSurface>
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
