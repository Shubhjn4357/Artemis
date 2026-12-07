"use client";

import { useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Cloud, ShieldAlert, Trash2, Zap } from "lucide-react";
import { Youtube } from "@/components/icons";
import { getApiBase } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface UploadPipelinePreferences {
  uploadDestination?: "youtube_api" | "google_drive";
}

interface QuotaTrackerState {
  units_used: number;
  units_remaining: number;
  uploads_today: number;
  uploads_remaining: number;
  daily_limit_units: number;
  cost_per_upload: number;
  max_daily_uploads: number;
  can_upload: boolean;
}

interface Props {
  prefs: UploadPipelinePreferences;
  onChange: (patch: Partial<UploadPipelinePreferences>) => void;
  disabled?: boolean;
}

export function UploadPipelineSettings({ prefs, onChange, disabled }: Props) {
  const currentDest = prefs.uploadDestination || "google_drive";
  const [quota, setQuota] = useState<QuotaTrackerState | null>(null);

  useEffect(() => {
    fetch(`${getApiBase()}/sniper/youtube-quota`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.units_remaining === "number") {
          setQuota(data);
        }
      })
      .catch(() => {});
  }, []);

  const handleSelect = (dest: "youtube_api" | "google_drive") => {
    if (disabled) return;
    onChange({ uploadDestination: dest });
  };

  const uploadsLeft = quota ? quota.uploads_remaining : 6;
  const unitsUsed = quota ? quota.units_used : 0;
  const unitsMax = quota ? quota.daily_limit_units : 10000;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {/* Destination Option 1: YouTube Direct API */}
        <div
          onClick={() => handleSelect("youtube_api")}
          className={cn(
            "relative flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-150 select-none",
            currentDest === "youtube_api"
              ? "border-red-500/60 bg-red-500/5 shadow-sm ring-1 ring-red-500/30"
              : "border-border/60 bg-card/40 hover:border-border hover:bg-muted/40",
            disabled && "pointer-events-none opacity-60"
          )}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-red-500/10 text-red-500">
                  <Youtube className="size-4" />
                </span>
                <span className="text-sm font-semibold">YouTube Direct API</span>
              </div>
              {currentDest === "youtube_api" ? (
                <span className="flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-400">
                  <CheckCircle2 className="size-3" /> Active
                </span>
              ) : (
                <span className="text-[10px] text-muted-foreground">Select</span>
              )}
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Publishes rendered Shorts directly to your authorized YouTube channel (<code>unOptimise Ai</code>).
            </p>

            {/* Live Daily Quota Meter */}
            <div className="pt-1">
              <div className="flex justify-between text-[11px] font-medium text-muted-foreground mb-1">
                <span>Daily Upload Quota</span>
                <span className="tabular-nums font-semibold text-foreground">
                  {uploadsLeft} / 6 uploads left ({unitsUsed}/{unitsMax} units)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all duration-300",
                    unitsUsed >= 9600 ? "bg-amber-500" : "bg-red-500"
                  )}
                  style={{ width: `${Math.min(100, (unitsUsed / unitsMax) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-red-950/20 px-2.5 py-1.5 text-[11px] text-red-300 border border-red-500/20">
              <CalendarClock className="size-3.5 shrink-0 text-red-400" />
              <span>Overflow auto-schedules across next peak slots</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-red-950/15 px-2.5 py-1 text-[11px] text-red-300/80 border border-red-500/10">
              <Trash2 className="size-3 shrink-0 text-red-400" />
              <span>Uploaded local videos automatically purged</span>
            </div>
          </div>
        </div>

        {/* Destination Option 2: Google Drive Cloud Staging */}
        <div
          onClick={() => handleSelect("google_drive")}
          className={cn(
            "relative flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-150 select-none",
            currentDest === "google_drive"
              ? "border-sky-500/60 bg-sky-500/5 shadow-sm ring-1 ring-sky-500/30"
              : "border-border/60 bg-card/40 hover:border-border hover:bg-muted/40",
            disabled && "pointer-events-none opacity-60"
          )}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400">
                  <Cloud className="size-4" />
                </span>
                <span className="text-sm font-semibold">Google Drive Staging</span>
              </div>
              {currentDest === "google_drive" ? (
                <span className="flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-400">
                  <CheckCircle2 className="size-3" /> Active
                </span>
              ) : (
                <span className="text-[10px] text-muted-foreground">Select</span>
              )}
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Uploads video and metadata companions to Google Drive <code>YouTube_Upload_Queue/</code> and syncs manifest.
            </p>
          </div>

          <div className="mt-4 flex items-center gap-1.5 rounded-lg bg-sky-950/20 px-2.5 py-1.5 text-[11px] text-sky-300 border border-sky-500/20">
            <Zap className="size-3.5 shrink-0 text-sky-400" />
            <span>Unlimited quota-free cloud staging with metadata companions</span>
          </div>
        </div>
      </div>
    </div>
  );
}
