"use client";

import { useRef } from "react";
import { Film, Image as ImageIcon, Link as LinkIcon, PlaySquare, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

export interface FrameConfig {
  enabled: boolean;
  type: "image" | "video";
  url: string;
  duration: number;
}

export interface IntroOutroPreferences {
  customIntro: FrameConfig;
  customOutro: FrameConfig;
}

interface Props {
  prefs: IntroOutroPreferences;
  onChange: (patch: Partial<IntroOutroPreferences>) => void;
  disabled?: boolean;
}

export function IntroOutroSettings({ prefs, onChange, disabled }: Props) {
  const introFileRef = useRef<HTMLInputElement | null>(null);
  const outroFileRef = useRef<HTMLInputElement | null>(null);

  const updateIntro = (patch: Partial<FrameConfig>) => {
    onChange({ customIntro: { ...prefs.customIntro, ...patch } });
  };

  const updateOutro = (patch: Partial<FrameConfig>) => {
    onChange({ customOutro: { ...prefs.customOutro, ...patch } });
  };

  const handleIntroFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateIntro({ url: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleOutroFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateOutro({ url: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      {/* Custom Start Frame / Intro */}
      <div className="space-y-4 rounded-2xl bg-background/60 p-4">
        <div className="flex items-center justify-between gap-3">
          <Label className="flex flex-col items-start gap-0.5">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <PlaySquare className="size-4 text-emerald-500" /> Custom Start Frame (Intro Stinger)
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              Prepends a branded hook image or short stinger video to the start of every generated clip.
            </span>
          </Label>
          <Switch
            checked={prefs.customIntro.enabled}
            onCheckedChange={(val) => updateIntro({ enabled: val })}
            disabled={disabled}
          />
        </div>

        {prefs.customIntro.enabled && (
          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Media Type</Label>
              <Select
                value={prefs.customIntro.type}
                onValueChange={(val: any) => updateIntro({ type: val })}
                disabled={disabled}
              >
                <SelectTrigger className="h-9 border-0 bg-muted/50 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="image" className="text-xs">Image (PNG / JPG / WebP)</SelectItem>
                  <SelectItem value="video" className="text-xs">Video (MP4 / WebM)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Intro File URL or Asset Path</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  value={prefs.customIntro.url}
                  onChange={(e) => updateIntro({ url: e.target.value })}
                  placeholder="https://.../intro.png or browse file"
                  disabled={disabled}
                  className="h-9 border-0 bg-muted/50 text-xs font-mono flex-1"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  onClick={() => introFileRef.current?.click()}
                  className="h-9 px-2.5 text-xs shrink-0 gap-1"
                  title="Pick local intro file"
                >
                  <Upload className="size-3" />
                  <span>Browse</span>
                </Button>
                <input
                  ref={introFileRef}
                  type="file"
                  accept={prefs.customIntro.type === "video" ? "video/*" : "image/*"}
                  className="hidden"
                  onChange={handleIntroFile}
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <div className="flex justify-between text-xs">
                <span>Hold Duration</span>
                <span className="tabular-nums text-muted-foreground">{prefs.customIntro.duration}s</span>
              </div>
              <Slider
                min={0.5}
                max={5.0}
                step={0.5}
                value={[prefs.customIntro.duration]}
                onValueChange={([v]) => updateIntro({ duration: v })}
                disabled={disabled}
              />
            </div>
          </div>
        )}
      </div>

      {/* Custom End Frame / Outro */}
      <div className="space-y-4 rounded-2xl bg-background/60 p-4">
        <div className="flex items-center justify-between gap-3">
          <Label className="flex flex-col items-start gap-0.5">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <Film className="size-4 text-purple-500" /> Custom End Frame (Outro Call-To-Action)
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              Appends a call-to-action end card, subscribe reminder, or logo bumper to all rendered shorts.
            </span>
          </Label>
          <Switch
            checked={prefs.customOutro.enabled}
            onCheckedChange={(val) => updateOutro({ enabled: val })}
            disabled={disabled}
          />
        </div>

        {prefs.customOutro.enabled && (
          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Media Type</Label>
              <Select
                value={prefs.customOutro.type}
                onValueChange={(val: any) => updateOutro({ type: val })}
                disabled={disabled}
              >
                <SelectTrigger className="h-9 border-0 bg-muted/50 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="image" className="text-xs">Image (PNG / JPG / WebP)</SelectItem>
                  <SelectItem value="video" className="text-xs">Video (MP4 / WebM)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Outro File URL or Asset Path</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  value={prefs.customOutro.url}
                  onChange={(e) => updateOutro({ url: e.target.value })}
                  placeholder="https://.../outro.png or browse file"
                  disabled={disabled}
                  className="h-9 border-0 bg-muted/50 text-xs font-mono flex-1"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  onClick={() => outroFileRef.current?.click()}
                  className="h-9 px-2.5 text-xs shrink-0 gap-1"
                  title="Pick local outro file"
                >
                  <Upload className="size-3" />
                  <span>Browse</span>
                </Button>
                <input
                  ref={outroFileRef}
                  type="file"
                  accept={prefs.customOutro.type === "video" ? "video/*" : "image/*"}
                  className="hidden"
                  onChange={handleOutroFile}
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <div className="flex justify-between text-xs">
                <span>Hold Duration</span>
                <span className="tabular-nums text-muted-foreground">{prefs.customOutro.duration}s</span>
              </div>
              <Slider
                min={0.5}
                max={6.0}
                step={0.5}
                value={[prefs.customOutro.duration]}
                onValueChange={([v]) => updateOutro({ duration: v })}
                disabled={disabled}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
