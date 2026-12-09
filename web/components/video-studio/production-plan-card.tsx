"use client";

import { useState } from "react";
import { Camera, Check, Clock, Film, Pencil, RefreshCw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { StoryPlanPreview, VideoProductionConfig } from "@/lib/video-studio-types";

interface ProductionPlanCardProps {
  plan: StoryPlanPreview;
  config: VideoProductionConfig;
  generating: boolean;
  onSavePlan: (nextPlan: StoryPlanPreview) => void;
  onRegeneratePreview: () => void;
  onApproveGenerate: () => void;
}

export function ProductionPlanCard({
  plan,
  config,
  generating,
  onSavePlan,
  onRegeneratePreview,
  onApproveGenerate,
}: ProductionPlanCardProps) {
  const [editingSceneIdx, setEditingSceneIdx] = useState<number | null>(null);
  const [draftText, setDraftText] = useState("");

  const scenes = plan.scenes ?? [];
  const totalSec = Math.round(plan.total_duration_sec ?? 0);

  return (
    <div className="rounded-2xl border border-border bg-card text-card-foreground p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Film className="size-4 text-primary shrink-0" />
            <h3 className="text-sm font-semibold text-foreground truncate">
              Production Plan & Storyboard Preview
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Review the hook, spoken narration, and scene camera plan before starting generation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-[11px] gap-1">
            <Clock className="size-3" /> {totalSec}s
          </Badge>
          {plan.language && <Badge variant="outline" className="text-[11px]">{plan.language}</Badge>}
          <Badge variant="secondary" className="text-[11px]">{config.aspect_ratio}</Badge>
          <Badge variant="secondary" className="text-[11px]">{config.quality}</Badge>
        </div>
      </div>

      {(plan.character_profile || plan.environment_context) && (
        <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs space-y-1">
          {plan.character_profile && (
            <p className="text-foreground">
              <strong className="font-semibold">Character Continuity:</strong> {plan.character_profile}
            </p>
          )}
          {plan.environment_context && (
            <p className="text-muted-foreground">
              <strong className="font-semibold text-foreground">Scene Context:</strong> {plan.environment_context}
            </p>
          )}
        </div>
      )}

      {/* Storyboard Scenes */}
      <div className="space-y-2.5">
        {scenes.map((sc, idx) => {
          const isEditing = editingSceneIdx === idx;
          const sceneIndex = sc.scene_index ?? idx + 1;
          const scenePurpose = String(sc.purpose || "beat");
          const sceneNarration = String(sc.narration || "");
          const sceneVisual = String(sc.visual_direction || "");
          return (
            <div
              key={`${sceneIndex}-${scenePurpose}-${idx}`}
              className="rounded-xl border border-border bg-background p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 px-2 items-center rounded-md bg-muted text-[11px] font-mono font-semibold text-foreground">
                    Scene {sceneIndex}
                  </span>
                  <span className="text-xs font-medium text-foreground capitalize">
                    {scenePurpose.replace(/_/g, " ")}
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {sc.duration_sec ?? 5}s
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {sc.camera?.movement && (
                    <Badge variant="outline" className="text-[10px] gap-1">
                      <Camera className="size-2.5" /> {sc.camera.movement}
                    </Badge>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => {
                      if (isEditing) {
                        const updatedScenes = scenes.map((item, i) =>
                          i === idx ? { ...item, narration: draftText, caption_text: draftText } : item
                        );
                        onSavePlan({ ...plan, scenes: updatedScenes });
                        setEditingSceneIdx(null);
                      } else {
                        setDraftText(sceneNarration);
                        setEditingSceneIdx(idx);
                      }
                    }}
                  >
                    {isEditing ? <Check className="size-3 mr-1" /> : <Pencil className="size-3 mr-1" />}
                    {isEditing ? "Save" : "Edit"}
                  </Button>
                </div>
              </div>

              {isEditing ? (
                <Textarea
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="text-xs bg-card border-border min-h-[60px]"
                />
              ) : (
                <p className="text-xs text-foreground leading-relaxed">&ldquo;{sceneNarration}&rdquo;</p>
              )}

              <p className="text-[11px] text-muted-foreground">
                Visual: {sceneVisual}
              </p>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
        <Button type="button" variant="outline" size="sm" disabled={generating} onClick={onRegeneratePreview}>
          <RefreshCw className="size-3.5 mr-1.5" />
          Regenerate Preview
        </Button>
        <Button type="button" size="sm" disabled={generating || scenes.length === 0} onClick={onApproveGenerate}>
          <Sparkles className="size-3.5 mr-1.5" />
          {generating ? "Generating Video..." : "Approve & Generate Video"}
        </Button>
      </div>
    </div>
  );
}
