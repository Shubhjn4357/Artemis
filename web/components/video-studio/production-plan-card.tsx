"use client";

import { useState } from "react";
import { Bot, Camera, Check, Clock, Cpu, Film, Pencil, RefreshCw, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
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
  onDraftGenerate?: () => void;
}

export function ProductionPlanCard({
  plan,
  config,
  generating,
  onSavePlan,
  onRegeneratePreview,
  onApproveGenerate,
  onDraftGenerate,
}: ProductionPlanCardProps) {
  const [editingSceneIdx, setEditingSceneIdx] = useState<number | null>(null);
  const [draftText, setDraftText] = useState("");

  const scenes = plan.scenes ?? [];
  const totalSec = Math.round(plan.total_duration_sec ?? 0);
  const refUrls = Object.entries(plan.character_reference_urls ?? {}).filter(([, url]) => Boolean(url));
  const audience = plan.audience_analysis;

  return (
    <div className="rounded-2xl border border-border bg-card text-card-foreground p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Film className="size-4 text-primary shrink-0" />
            <h3 className="text-sm font-semibold text-foreground truncate">
              Director Production Bible &amp; Storyboard Preview
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Concept rules, canonical character references, per-shot model plan, and synchronized script.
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

      {plan.reference_style_profile_id && (
        <details className="group rounded-xl border border-border bg-muted/30">
          <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold marker:hidden">
            <span className="flex items-center justify-between gap-2">
              <span>Reference Style Bible · {plan.reference_style?.preview_label || "profile attached"}</span>
              <span className="text-[10px] font-normal text-muted-foreground group-open:hidden">Show measurements</span>
              <span className="hidden text-[10px] font-normal text-muted-foreground group-open:inline">Hide</span>
            </span>
          </summary>
          <div className="space-y-2 border-t border-border px-3 py-2.5 text-[11px]">
            {(plan.reference_style?.style_bible?.rules ?? []).length > 0 ? (
              <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                {plan.reference_style?.style_bible?.rules?.map((rule, idx) => <li key={idx}>{rule}</li>)}
              </ul>
            ) : (
              <p className="text-muted-foreground">The reference did not provide measurable visual evidence. The selected base template remains the visual guide.</p>
            )}
            {(plan.reference_style?.style_bible?.unknowns ?? []).length > 0 && (
              <p className="text-muted-foreground"><strong className="text-foreground">Not verified:</strong> {plan.reference_style?.style_bible?.unknowns?.join(" · ")}</p>
            )}
          </div>
        </details>
      )}

      {plan.story_truth?.definition && (
        <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs space-y-1">
          <p className="font-semibold text-foreground">
            Premise Lock ({plan.story_truth.concept_key || "story"}):{" "}
            <span className="font-normal text-muted-foreground">{plan.story_truth.definition}</span>
          </p>
          {plan.character_profile && (
            <p className="text-muted-foreground">
              <strong className="font-semibold text-foreground">Character Bible:</strong> {plan.character_profile}
            </p>
          )}
        </div>
      )}

      {refUrls.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-muted-foreground">Canonical Character Reference Pack</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {refUrls.map(([label, url]) => (
              <div key={label} className="overflow-hidden rounded-lg border border-border bg-background text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={label} className="h-16 w-full object-cover" loading="lazy" />
                <p className="truncate px-1 py-0.5 text-[10px] text-muted-foreground">{label.replace(/_/g, " ")}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {audience && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-border bg-background/70 p-2.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-500 shrink-0" />
            <span>Prod Quality: <strong>{audience.production_quality_score?.score ?? "-"}/10</strong></span>
          </div>
          <div>Story Logic: <strong>{audience.story_coherence_score?.score ?? "-"}/10</strong></div>
          <div>Hook 5s: <strong>{audience.hook_strength_score?.score ?? "-"}/10</strong></div>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="size-3.5 text-primary shrink-0" />
            <span>Predicted Fit: <strong>{audience.predicted_performance_score?.score ?? "-"}/10</strong></span>
          </div>
          {audience.calibration_note && (
            <p className="col-span-2 sm:col-span-4 text-[10px] text-muted-foreground">
              {audience.calibration_note}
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
                <div className="flex flex-wrap items-center gap-1.5">
                  {sc.model_routing?.selected_provider && (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <Cpu className="size-2.5" /> {sc.model_routing.selected_provider}
                    </Badge>
                  )}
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

              <div className="flex flex-col sm:flex-row gap-3 items-start">
                {sc.keyframe_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={sc.keyframe_url}
                    alt={`Scene ${sceneIndex} keyframe`}
                    className="h-24 w-40 shrink-0 rounded-lg border border-border object-cover bg-muted"
                    loading="lazy"
                  />
                )}
                <div className="flex-1 space-y-1.5 min-w-0">
                  {isEditing ? (
                    <Textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      className="text-xs bg-card border-border min-h-[60px]"
                    />
                  ) : (
                    <p className="text-xs text-foreground leading-relaxed">&ldquo;{sceneNarration}&rdquo;</p>
                  )}
                  <p className="text-[11px] text-muted-foreground">Visual: {sceneVisual}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {plan.agent_events && plan.agent_events.length > 0 && (
        <div className="rounded-xl border border-border bg-muted/30 p-2.5 space-y-1">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
            <Bot className="size-3.5 text-primary" /> Director Agent Activity
          </p>
          <div className="space-y-0.5 text-[11px] text-muted-foreground">
            {plan.agent_events.slice(-4).map((ev, idx) => (
              <p key={idx} className="truncate">
                <strong className="text-foreground">{ev.agent}:</strong> {ev.summary}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
        <Button type="button" variant="outline" size="sm" disabled={generating} onClick={onRegeneratePreview}>
          <RefreshCw className="size-3.5 mr-1.5" />
          Regenerate Preview
        </Button>
        {onDraftGenerate && (
          <Button type="button" variant="secondary" size="sm" disabled={generating || scenes.length === 0} onClick={onDraftGenerate}>
            <Film className="size-3.5 mr-1.5" />
            480p Draft Check
          </Button>
        )}
        <Button type="button" size="sm" disabled={generating || scenes.length === 0} onClick={onApproveGenerate}>
          <Sparkles className="size-3.5 mr-1.5" />
          {generating ? "Generating Video..." : "Approve & Generate Video"}
        </Button>
      </div>
    </div>
  );
}
