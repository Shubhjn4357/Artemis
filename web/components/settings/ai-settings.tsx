"use client";

import { Bot, Cpu, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export interface AIPreferences {
  antigravityEnabled: boolean;
  geminiModel: string;
  geminiApiKey: string;
  smartKeyframes: boolean;
  autoSocialCaptions: boolean;
  youtubeCookiesConfigured?: boolean;
  youtubeCookies?: string;
}

interface Props {
  prefs: AIPreferences;
  onChange: (patch: Partial<AIPreferences>) => void;
  disabled?: boolean;
}

export function AISettings({ prefs, onChange, disabled }: Props) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="antigravity-enabled" className="flex flex-col items-start gap-0.5">
          <span className="text-sm font-medium flex items-center gap-1.5">
            <Cpu className="size-4 text-emerald-500" /> Antigravity AI Multimodal Engine
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            Activate local Antigravity reasoning with Gemini models for viral hook detection & smart keyframes.
          </span>
        </Label>
        <Switch
          id="antigravity-enabled"
          checked={prefs.antigravityEnabled}
          onCheckedChange={(val) => onChange({ antigravityEnabled: val })}
          disabled={disabled}
        />
      </div>

      {prefs.antigravityEnabled && (
        <div className="space-y-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                ArtemisStudio AI Runtime Connected
              </span>
            </div>
            <span className="rounded bg-background/80 px-2 py-0.5 text-[11px] font-mono text-muted-foreground border">
              Port 8000 · Direct QSV Engine
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Reasoning & Scoring Model</Label>
              <Select
                value={prefs.geminiModel}
                onValueChange={(val) => onChange({ geminiModel: val })}
                disabled={disabled}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gemini-2.5-flash">Gemini 2.5 Flash (Ultra Fast & Viral Scoring)</SelectItem>
                  <SelectItem value="gemini-2.5-pro">Gemini 2.5 Pro (Deep Multimodal Analysis)</SelectItem>
                  <SelectItem value="gemini-2.0-flash">Gemini 2.0 Flash</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Google Gemini API Key (Optional)</Label>
              <Input
                type="password"
                placeholder="AIzaSy... (uses local Antigravity if blank)"
                value={prefs.geminiApiKey}
                onChange={(e) => onChange({ geminiApiKey: e.target.value })}
                disabled={disabled}
                className="h-9 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 border-t border-emerald-500/10">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Sparkles className="size-3 text-amber-500" /> Smart Keyframe & B-roll Detection
              </span>
              <Switch
                checked={prefs.smartKeyframes}
                onCheckedChange={(val) => onChange({ smartKeyframes: val })}
                disabled={disabled}
                className="scale-90"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Auto-Generate Viral Titles & Social Captions</span>
              <Switch
                checked={prefs.autoSocialCaptions}
                onCheckedChange={(val) => onChange({ autoSocialCaptions: val })}
                disabled={disabled}
                className="scale-90"
              />
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border p-4 space-y-3 bg-muted/20">
        <div className="flex items-center justify-between gap-4">
          <Label className="flex flex-col items-start gap-0.5">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-emerald-500" /> YouTube Authentication (cookies.txt)
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              Required for videos protected by YouTube anti-bot verification (&apos;Sign in to confirm you’re not a bot&apos;).
            </span>
          </Label>
          <span
            className={cn(
              "text-xs font-medium px-2 py-0.5 rounded-full border",
              prefs.youtubeCookiesConfigured
                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                : "bg-muted text-muted-foreground border-border"
            )}
          >
            {prefs.youtubeCookiesConfigured ? "Active" : "Not Set"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="file"
            accept=".txt"
            id="youtube-cookies-upload"
            className="hidden"
            disabled={disabled}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => {
                if (typeof r.result === "string") {
                  onChange({ youtubeCookies: r.result, youtubeCookiesConfigured: true });
                }
              };
              r.readAsText(f);
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
            disabled={disabled}
            onClick={() => document.getElementById("youtube-cookies-upload")?.click()}
          >
            <Upload className="size-3.5" />
            Upload cookies.txt
          </Button>

          {prefs.youtubeCookiesConfigured && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-destructive hover:bg-destructive/10"
              disabled={disabled}
              onClick={() => onChange({ youtubeCookies: "", youtubeCookiesConfigured: false })}
            >
              Clear Cookies
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
