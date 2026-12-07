"use client";

import React, { useState } from "react";
import { Radio, Zap, Film, Plus, ExternalLink, Activity, CheckCircle, Sliders } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { StreamTarget } from "./use-sniper-state";

interface StreamerGridProps {
  targets: StreamTarget[];
  onTriggerSnipe: (target: StreamTarget) => void;
  onTriggerLongEpisode: (target: StreamTarget) => void;
  onSaveTargets: (targets: StreamTarget[]) => void;
  activeJobId: string | null;
  jobStatus: string | null;
}

export function StreamerGrid({
  targets,
  onTriggerSnipe,
  onTriggerLongEpisode,
  onSaveTargets,
  activeJobId,
  jobStatus,
}: StreamerGridProps) {
  const [newStreamName, setNewStreamName] = useState("");
  const [newStreamUrl, setNewStreamUrl] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const toggleTarget = (index: number) => {
    const updated = targets.map((t, i) => (i === index ? { ...t, enabled: !t.enabled } : t));
    onSaveTargets(updated);
  };

  const addTarget = () => {
    if (!newStreamName.trim() || !newStreamUrl.trim()) return;
    const updated = [...targets, { name: newStreamName.trim(), url: newStreamUrl.trim(), enabled: true }];
    onSaveTargets(updated);
    setNewStreamName("");
    setNewStreamUrl("");
    setShowAddForm(false);
  };

  return (
    <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-xl">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Radio className="size-5 text-red-500 animate-pulse" />
              Multi-Streamer Monitoring Grid
            </CardTitle>
            <CardDescription>
              Continuous live HLS dual-stream extraction (0:v:0 video + 1:a:0 audio in 192k AAC stereo).
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {activeJobId && (
              <Badge variant="secondary" className="animate-pulse bg-primary/20 text-primary border border-primary/30">
                <Activity className="size-3 mr-1 animate-spin" />
                {jobStatus ? `Pipeline: ${jobStatus}` : "Processing..."}
              </Badge>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAddForm(!showAddForm)}
              className="h-8 text-xs font-semibold gap-1"
            >
              <Plus className="size-3.5" />
              Add Streamer
            </Button>
          </div>
        </div>

        {showAddForm && (
          <div className="mt-3 p-3 rounded-lg bg-background/80 border border-border/80 flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Streamer Name (e.g. Kai Cenat)"
              value={newStreamName}
              onChange={(e) => setNewStreamName(e.target.value)}
              className="h-8 text-xs"
            />
            <Input
              placeholder="YouTube Live URL or ID"
              value={newStreamUrl}
              onChange={(e) => setNewStreamUrl(e.target.value)}
              className="h-8 text-xs"
            />
            <Button size="sm" onClick={addTarget} className="h-8 text-xs shrink-0 font-semibold">
              Save
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {targets.map((target, idx) => {
            const isKai = target.name.toLowerCase().includes("kai");
            const isSpeed = target.name.toLowerCase().includes("speed");
            return (
              <div
                key={target.url + idx}
                className={`p-3.5 rounded-xl border transition-all duration-200 flex flex-col justify-between ${
                  target.enabled
                    ? "bg-card/90 border-border/80 hover:border-primary/50 shadow-sm"
                    : "bg-muted/20 border-border/30 opacity-60"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        {target.enabled && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        )}
                        <span
                          className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                            target.enabled ? "bg-emerald-500" : "bg-zinc-600"
                          }`}
                        />
                      </span>
                      <h4 className="font-bold text-sm truncate text-foreground">
                        {target.name}
                      </h4>
                    </div>
                    <Switch
                      checked={target.enabled}
                      onCheckedChange={() => toggleTarget(idx)}
                      aria-label="Toggle monitoring"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-mono truncate mb-3">
                    <ExternalLink className="size-3 shrink-0" />
                    <span className="truncate">{target.url}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {isKai && (
                      <Badge className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] py-0">
                        ⭐ Main Marathon Focus
                      </Badge>
                    )}
                    {isSpeed && (
                      <Badge className="bg-red-500/10 text-red-400 border border-red-500/30 text-[10px] py-0">
                        ⚡ High Energy Spikes
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px] py-0 font-mono">
                      Dual HLS Synced
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/40">
                  <Button
                    size="sm"
                    disabled={!target.enabled || Boolean(activeJobId)}
                    onClick={() => onTriggerSnipe(target)}
                    className="h-7 text-xs font-semibold bg-primary/90 hover:bg-primary text-primary-foreground gap-1"
                  >
                    <Zap className="size-3" />
                    Snipe Short
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!target.enabled || Boolean(activeJobId)}
                    onClick={() => onTriggerLongEpisode(target)}
                    className="h-7 text-xs font-semibold gap-1"
                  >
                    <Film className="size-3" />
                    Long Cut
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
