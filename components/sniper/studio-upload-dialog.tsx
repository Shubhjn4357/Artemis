"use client";

import React, { useState } from "react";
import { Upload, CheckCircle2, ShieldAlert, Sparkles, Loader2, ArrowRight } from "lucide-react";
import { Youtube } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ReadyClip } from "./use-sniper-state";

interface StudioUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clip: ReadyClip | null;
  onUpload: (clip: ReadyClip, customTitle?: string, headless?: boolean) => void;
  isUploading: boolean;
}

export function StudioUploadDialog({
  open,
  onOpenChange,
  clip,
  onUpload,
  isUploading,
}: StudioUploadDialogProps) {
  const [title, setTitle] = useState(clip?.title || "");
  const [headless, setHeadless] = useState(true);

  // Sync title when clip opens
  React.useEffect(() => {
    if (clip) {
      setTitle(clip.title);
    }
  }, [clip]);

  if (!clip) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-card/95 backdrop-blur-md border-border/80 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="size-8 rounded-lg bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-500">
              <Youtube className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                Direct YouTube Studio Upload
              </DialogTitle>
              <DialogDescription className="text-xs">
                Zero-Quota browser automation for channel <span className="font-semibold text-foreground">unOptimise Ai (@unoptimiseai)</span>.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Target Channel Banner */}
          <div className="p-3 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-full bg-red-600 flex items-center justify-center text-white text-xs font-bold">
                uA
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">unOptimise Ai</div>
                <div className="text-[11px] text-muted-foreground font-mono">@unoptimiseai • Persistent Profile</div>
              </div>
            </div>
            <Badge variant="outline" className="text-emerald-400 border-emerald-500/40 bg-emerald-500/10 text-[10px]">
              0 Quota Used
            </Badge>
          </div>

          {/* Video Title Input */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Video Title (Auto-appends #Shorts)</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Kai Cenat GTA 6 Insane Moment #Shorts"
              className="text-xs font-medium"
            />
          </div>

          {/* Automated Studio Wizard Sequence */}
          <div className="p-3 rounded-xl bg-background/60 border border-border/60 space-y-2">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              Automated Studio Sequence
            </span>
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <div className="flex items-center gap-1 text-primary">
                <CheckCircle2 className="size-3.5" /> Details
              </div>
              <ArrowRight className="size-3 text-muted-foreground" />
              <div className="flex items-center gap-1 text-primary">
                <CheckCircle2 className="size-3.5" /> Checks
              </div>
              <ArrowRight className="size-3 text-muted-foreground" />
              <div className="flex items-center gap-1 text-primary">
                <CheckCircle2 className="size-3.5" /> Visibility
              </div>
              <ArrowRight className="size-3 text-muted-foreground" />
              <div className="flex items-center gap-1 text-emerald-400 font-bold">
                <Sparkles className="size-3.5" /> Published
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Audience configured as <span className="font-mono text-foreground">VIDEO_MADE_FOR_KIDS_NOT_MFK</span>. Visibility set to Public.
            </p>
          </div>

          {/* Headless Toggle */}
          <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/40">
            <div>
              <Label className="text-xs font-medium block">Run Headless in Background</Label>
              <p className="text-[10px] text-muted-foreground">
                Leave enabled for silent autonomous upload, or turn off to see browser window.
              </p>
            </div>
            <Switch
              checked={headless}
              onCheckedChange={setHeadless}
              aria-label="Toggle headless browser"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isUploading}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => onUpload(clip, title, headless)}
            disabled={isUploading}
            className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5 shadow-md"
          >
            {isUploading ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Dispatching Studio Automation...
              </>
            ) : (
              <>
                <Upload className="size-3.5" />
                Publish to YouTube Now
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
