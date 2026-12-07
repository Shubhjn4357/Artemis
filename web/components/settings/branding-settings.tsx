"use client";

import { useRef } from "react";
import { Sparkles, Tag, Type, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";

export interface BrandingPreferences {
  brandName: string;
  brandLogo: string;
  watermarkPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  watermarkOpacity: number;
  defaultTags: string;
  defaultKeywords: string;
}

interface Props {
  prefs: BrandingPreferences;
  onChange: (patch: Partial<BrandingPreferences>) => void;
  disabled?: boolean;
}

export function BrandingSettings({ prefs, onChange, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange({ brandLogo: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="space-y-6">
      {/* Brand & Watermark Section */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Brand / Watermark Name</Label>
          <Input
            value={prefs.brandName}
            onChange={(e) => onChange({ brandName: e.target.value })}
            placeholder="e.g. ArtemisStudio or @YourHandle"
            disabled={disabled}
            className="h-9 border-0 bg-background/70 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Watermark Logo URL or File</Label>
          <div className="flex items-center gap-1.5">
            <Input
              value={prefs.brandLogo}
              onChange={(e) => onChange({ brandLogo: e.target.value })}
              placeholder="https://.../logo.png or browse file"
              disabled={disabled}
              className="h-9 border-0 bg-background/70 text-xs font-mono flex-1"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() => fileRef.current?.click()}
              className="h-9 px-2.5 text-xs shrink-0 gap-1"
              title="Pick local image file"
            >
              <Upload className="size-3.5" />
              <span>Browse</span>
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Watermark Placement</Label>
          <Select
            value={prefs.watermarkPosition}
            onValueChange={(val: any) => onChange({ watermarkPosition: val })}
            disabled={disabled}
          >
            <SelectTrigger className="h-9 border-0 bg-background/70 text-xs">
              <SelectValue placeholder="Position" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="top-right" className="text-xs">Top Right</SelectItem>
              <SelectItem value="top-left" className="text-xs">Top Left</SelectItem>
              <SelectItem value="bottom-right" className="text-xs">Bottom Right</SelectItem>
              <SelectItem value="bottom-left" className="text-xs">Bottom Left</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span>Watermark Opacity</span>
            <span className="tabular-nums text-muted-foreground">{prefs.watermarkOpacity}%</span>
          </div>
          <Slider
            min={10}
            max={100}
            step={5}
            value={[prefs.watermarkOpacity]}
            onValueChange={([v]) => onChange({ watermarkOpacity: v })}
            disabled={disabled}
          />
        </div>
      </div>

      {/* Default Tags & Niche Keywords */}
      <div className="space-y-4 pt-2">
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5">
            <Tag className="size-3 text-emerald-500" /> Default Social Hashtags
          </Label>
          <Input
            value={prefs.defaultTags}
            onChange={(e) => onChange({ defaultTags: e.target.value })}
            placeholder="#shorts #viral #fyp #trending #artemis"
            disabled={disabled}
            className="h-9 border-0 bg-background/70 text-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            Automatically appended to exported TikTok, YouTube Shorts, and Instagram descriptions.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5">
            <Sparkles className="size-3 text-amber-500" /> Default SEO & Niche Keywords
          </Label>
          <Input
            value={prefs.defaultKeywords}
            onChange={(e) => onChange({ defaultKeywords: e.target.value })}
            placeholder="viral clips, podcast shorts, AI highlights, gaming moments"
            disabled={disabled}
            className="h-9 border-0 bg-background/70 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
