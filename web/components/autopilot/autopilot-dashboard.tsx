"use client";

import { useCallback, useState } from "react";
import { Activity, Bot, CheckCircle2, Flame, Power, RefreshCw, Sparkles } from "lucide-react";
import { AutopilotCustomizationCard } from "@/components/autopilot/autopilot-customization-card";
import { AutopilotFlowSvg } from "@/components/autopilot/autopilot-flow-svg";
import {
  CollapsiblePanel,
  InteractiveReply,
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAsyncAction } from "@/hooks/use-async-action";
import { usePollingResource } from "@/hooks/use-polling-resource";
import { getBackendRequestHeaders } from "@/lib/backend-url-client";
import {
  validateStatusPayload,
  type AutomationEventItem,
  type AutomationStatusResponse,
  type ContentOpportunityItem,
  type PublishingJobItem,
  type ResearchCandidateItem,
} from "@/lib/automation-types";

interface AutopilotBundle {
  status: AutomationStatusResponse | null;
  candidates: ResearchCandidateItem[];
  opportunities: ContentOpportunityItem[];
  publishing: PublishingJobItem[];
  events: AutomationEventItem[];
  offline: boolean;
}

export function AutopilotDashboard() {
  const [bundleOffline, setBundleOffline] = useState(false);

  const fetchAll = useCallback(async (): Promise<AutopilotBundle> => {
    const hdrs = getBackendRequestHeaders();
    const opts = { headers: hdrs, cache: "no-store" as const, signal: AbortSignal.timeout(8000) };
    try {
      const stRes = await fetch("/api/automation/status", opts);
      if (stRes.status === 503 || stRes.status === 504 || stRes.status === 502) {
        setBundleOffline(true);
        return { status: null, candidates: [], opportunities: [], publishing: [], events: [], offline: true };
      }
      const [candRes, ideaRes, pubRes, evtRes] = await Promise.all([
        fetch("/api/automation/research/candidates", opts).catch(() => null),
        fetch("/api/automation/ideas", opts).catch(() => null),
        fetch("/api/automation/publishing", opts).catch(() => null),
        fetch("/api/automation/events", opts).catch(() => null),
      ]);
      setBundleOffline(false);

      const stJson = stRes.ok ? validateStatusPayload(await stRes.json()) : null;
      const candJson = candRes?.ok ? await candRes.json() : { candidates: [] };
      const ideaJson = ideaRes?.ok ? await ideaRes.json() : { opportunities: [] };
      const pubJson = pubRes?.ok ? await pubRes.json() : { publishing_jobs: [] };
      const evtJson = evtRes?.ok ? await evtRes.json() : { events: [] };

      return {
        status: stJson,
        candidates: Array.isArray(candJson.candidates) ? candJson.candidates : [],
        opportunities: Array.isArray(ideaJson.opportunities) ? ideaJson.opportunities : [],
        publishing: Array.isArray(pubJson.publishing_jobs) ? pubJson.publishing_jobs : [],
        events: Array.isArray(evtJson.events) ? evtJson.events : [],
        offline: false,
      };
    } catch {
      setBundleOffline(true);
      return { status: null, candidates: [], opportunities: [], publishing: [], events: [], offline: true };
    }
  }, []);

  const { data, loading, refreshing, refresh } = usePollingResource(fetchAll, {
    pollIntervalMs: 12000,
  });

  const toggleAction = useAsyncAction(
    async ({ setProgress }, nextEnabled: boolean) => {
      setProgress(40);
      const endpoint = nextEnabled ? "/api/automation/enable" : "/api/automation/disable";
      const res = await fetch(endpoint, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not update Autopilot state.");
      }
      setProgress(90);
      await refresh(true);
      return nextEnabled;
    },
    {
      successMessage: (enabled) =>
        enabled
          ? "Viral Autopilot enabled. Research cycle started."
          : "Viral Autopilot paused. Active jobs checkpointed.",
      autoClearMs: 4500,
    },
  );

  if (loading && !data) {
    return <PageSkeleton variant="cards" cards={4} />;
  }

  const st = data?.status;
  const enabled = Boolean(st?.config?.enabled);
  const uiStatus = bundleOffline || data?.offline ? "Backend Sleeping / Offline" : st?.ui_status || "Paused";
  const isRunning = Boolean(st?.cycle_processing ?? st?.latest_job?.status === "running");
  const candidates = data?.candidates ?? [];
  const nextOpp = data?.opportunities?.[0] ?? null;

  const batches = (["A", "B", "C"] as const).map((b) => ({
    key: b,
    label: b === "A" ? "Batch A · Tech & Knowledge" : b === "B" ? "Batch B · Human Interest" : "Batch C · Animated Stories",
    items: candidates.filter((c) => c.batch === b),
  }));

  return (
    <div className="mx-auto w-full max-w-6xl overflow-x-hidden px-4 py-8 space-y-6">
      <StudioPageHeader
        title="Viral Autopilot"
        subtitle="Autonomous niche research, storytelling, 9:16 production, QA, and multi-platform publishing."
        icon={<Bot className="size-5" />}
        actions={
          <div className="flex items-center gap-3">
            <Badge variant={enabled ? "default" : "secondary"}>{uiStatus}</Badge>
            <Button variant="ghost" size="sm" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-4 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Master Control */}
      <StudioSurface className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex size-10 items-center justify-center rounded-xl ${
              enabled ? "bg-primary text-primary-foreground" : "bg-background/70 text-muted-foreground"
            }`}
          >
            <Power className="size-5" />
          </span>
          <div>
            <p className="text-sm font-bold tracking-wide">
              MASTER SYSTEM: {enabled ? "ON" : "OFF"}
            </p>
            <p className="text-xs text-muted-foreground">
              {enabled
                ? "Automatically discovers trends, creates verified 9:16 videos, and publishes on schedule."
                : "Paused. No new research cycles or scheduled uploads will be submitted."}
            </p>
            {enabled && st?.cycle_activity && (
              <p className="text-[11px] text-muted-foreground" aria-live="polite">
                Current activity: {st.cycle_activity}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-muted-foreground">
            {enabled ? "Enabled" : "Paused"}
          </span>
          <Switch
            checked={enabled}
            disabled={toggleAction.running}
            onCheckedChange={(checked) => void toggleAction.run(checked)}
            aria-label="Master Autopilot Switch"
          />
        </div>
      </StudioSurface>

      <InteractiveReply
        running={toggleAction.running}
        progress={toggleAction.progress}
        loadingLabel="Updating Autopilot Master Switch..."
        reply={toggleAction.reply}
        onDismiss={toggleAction.clearReply}
      />

      <AutopilotCustomizationCard
        config={st?.config}
        cycleRunning={isRunning}
        onRefresh={() => refresh(true)}
      />

      {/* Flow + Next Concept + Storage */}
      <div className="grid gap-4 lg:grid-cols-[300px_1fr] min-w-0">
        <AutopilotFlowSvg stage={st?.latest_job?.stage} isRunning={isRunning} />

        <div className="space-y-4 min-w-0">
          <StudioSurface className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="size-4 text-primary shrink-0" />
                Next Video Concept Preview
              </h2>
              {st?.latest_cycle?.winning_niche && (
                <Badge variant="secondary" className="max-w-full truncate">Winner: {st.latest_cycle.winning_niche}</Badge>
              )}
            </div>

            {nextOpp ? (
              <div className="space-y-2 text-xs break-words">
                <p className="text-sm font-semibold text-foreground">{nextOpp.topic}</p>
                <p className="text-muted-foreground">
                  Format: <strong>{nextOpp.selected_format}</strong> · Hook: &ldquo;{nextOpp.selected_angle?.hook}&rdquo;
                </p>
                {nextOpp.selected_angle?.story_mode && (
                  <p className="text-muted-foreground">
                    Story direction: <strong>{nextOpp.selected_angle.story_mode.replaceAll("_", " ")}</strong>
                    {nextOpp.selected_angle.source_platform === "creative_seed" ? " · original premise, no factual-source claim" : ""}
                  </p>
                )}
                <p className="text-muted-foreground">
                  Story: {nextOpp.selected_angle?.progression}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Turn ON Viral Autopilot to discover 15 candidates and generate the next winning video concept.
              </p>
            )}

            {st?.telemetry && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border/50 text-[11px] font-mono text-muted-foreground">
                <div className="truncate">RAM: {st.telemetry.ram_used_pct ?? 0}% ({Math.round((st.telemetry.available_ram_mb ?? 0) / 1024)} GB free)</div>
                <div className="truncate">Disk: {(st.telemetry.disk_total_gb ?? 0) > 10000 ? "HF Bucket (Unmetered)" : `${st.telemetry.disk_free_gb ?? 0} / ${st.telemetry.disk_total_gb ?? 0} GB`}</div>
                <div className="truncate">CPU: {st.telemetry.cpu_percent ?? 0}% · {st.telemetry.active_encoder ?? "unknown encoder"}</div>
              </div>
            )}
            {st?.runtime && (
              <div
                className="text-[11px] font-mono text-muted-foreground"
                title={`Backend started ${new Date(st.runtime.started_at).toLocaleString()}`}
              >
                Backend instance {st.runtime.instance_id} · PID {st.runtime.pid} · uptime {Math.floor(st.runtime.uptime_seconds / 3600)}h {Math.floor((st.runtime.uptime_seconds % 3600) / 60)}m
              </div>
            )}
            <div className="text-[11px] font-mono text-muted-foreground">
              Daily publish quota: {st?.publishing_quota?.published_today ?? 0} / {st?.publishing_quota?.daily_limit ?? st?.config?.daily_publish_limit ?? 1} used · {st?.publishing_quota?.remaining_today ?? st?.config?.daily_publish_limit ?? 1} remaining
            </div>
            {st?.schedule?.next_run_at && (
              <div className="text-[11px] font-mono text-muted-foreground">
                {st.schedule.reason === "quota" ? "Quota reset cycle" : st.schedule.reason === "error_retry" ? "Automatic recovery retry" : "Next research cycle"}: {new Date(st.schedule.next_run_at).toLocaleString()}
              </div>
            )}
            {st?.live_pipeline && (
              <div className="rounded-lg border border-border/60 bg-background/50 p-3 space-y-1 text-[11px] text-muted-foreground">
                <p className="font-semibold text-foreground">
                  Run {st.live_pipeline.status === "running" && !st.cycle_processing ? "checkpoint idle" : st.live_pipeline.status} · {st.live_pipeline.stage}
                </p>
                {st.live_pipeline.creative_plan ? (
                  <>
                    <p>Story: {st.live_pipeline.creative_plan.topic || "Planning"}</p>
                    <p>
                      Style: {st.live_pipeline.creative_plan.style || "not selected"} · Story backend: {st.live_pipeline.creative_plan.story_backend || "not reported"}
                    </p>
                    {st.live_pipeline.creative_plan.generation_status && (
                      <p>Story generation: {st.live_pipeline.creative_plan.generation_status}</p>
                    )}
                    {st.live_pipeline.creative_plan.publish_outcome && (
                      <div className={/failed|partial|connection|required|deferred|publisher/i.test(st.live_pipeline.creative_plan.publish_outcome.status) ? "text-amber-600" : ""}>
                        <p>Video production: complete · Publishing: {st.live_pipeline.creative_plan.publish_outcome.status.replaceAll("_", " ")}</p>
                        {st.live_pipeline.creative_plan.publish_outcome.destinations?.map((destination) => (
                          <p key={`${destination.platform}-${destination.status}`} className="break-words">
                            {destination.platform}: {destination.status.replaceAll("_", " ")}
                            {destination.published_url ? <> · <a href={destination.published_url} target="_blank" rel="noreferrer" className="underline">View post</a></> : ""}
                            {destination.error ? ` · ${destination.error}` : ""}
                          </p>
                        ))}
                      </div>
                    )}
                    <p>
                      Planned providers: {st.live_pipeline.creative_plan.scene_models?.join(", ") || st.live_pipeline.creative_plan.requested_video_model || "not reported"} · Voice: {st.live_pipeline.creative_plan.voice_id || "not selected"}
                    </p>
                    {st.live_pipeline.creative_plan.actual_engines?.length ? (
                      <p>Rendered with: {st.live_pipeline.creative_plan.actual_engines.join(", ")}</p>
                    ) : null}
                    {st.live_pipeline.creative_plan.actual_scene_engines?.length ? (
                      <p className="break-words">
                        Scene route: {st.live_pipeline.creative_plan.actual_scene_engines.map((route) => `${route.scene_id}: ${route.engine}${route.status === "failed" ? " (failed)" : ""}`).join(" · ")}
                      </p>
                    ) : null}
                    {st.live_pipeline.creative_plan.actual_scene_engines?.some((route) => route.fallback_history?.length) ? (
                      <p className="break-words">
                        Provider fallbacks: {st.live_pipeline.creative_plan.actual_scene_engines.filter((route) => route.fallback_history?.length).map((route) => `${route.scene_id}: ${route.fallback_history?.map((item) => item.provider || item.reason || "provider failed").join(" → ")}`).join(" · ")}
                      </p>
                    ) : null}
                    <p>
                      {st.live_pipeline.creative_plan.scene_count ?? 0} scenes · {st.live_pipeline.creative_plan.research_source_count ?? 0} research sources
                    </p>
                    {st.live_pipeline.creative_plan.render_progress ? (
                      <p>
                        Render: {st.live_pipeline.creative_plan.render_progress.completed_scenes ?? 0}/{st.live_pipeline.creative_plan.render_progress.total_scenes ?? st.live_pipeline.creative_plan.scene_count ?? 0} scenes · {st.live_pipeline.creative_plan.render_progress.status || "waiting"}
                        {st.live_pipeline.creative_plan.render_progress.current_scene_id ? ` · Current: ${st.live_pipeline.creative_plan.render_progress.current_scene_id}` : ""}
                      </p>
                    ) : null}
                    {st.live_pipeline.creative_plan.render_details ? (
                      <div className="space-y-2">
                        <p>
                          Production: {st.live_pipeline.creative_plan.render_details.renderer || "auto route"} · {st.live_pipeline.creative_plan.render_details.model_usage === "none" ? "local code render; no generative video API" : "model routed"}
                          {st.live_pipeline.creative_plan.render_details.synced_scenes ? ` · ${st.live_pipeline.creative_plan.render_details.synced_scenes} dialogue-synced scenes` : ""}
                          {st.live_pipeline.creative_plan.render_details.visual_cue_count ? ` · ${st.live_pipeline.creative_plan.render_details.visual_cue_count} speech-timed visual cues` : ""}
                        </p>
                        {st.live_pipeline.creative_plan.render_details.rendered_scene_plan?.length ? (
                          <details className="rounded-md border px-3 py-2">
                            <summary className="cursor-pointer text-sm font-medium">Rendered shot plan ({st.live_pipeline.creative_plan.render_details.rendered_scene_plan.length} scenes)</summary>
                            <ol className="mt-2 space-y-1 pl-5 text-xs text-muted-foreground">
                              {st.live_pipeline.creative_plan.render_details.rendered_scene_plan.map((scene) => (
                                <li key={scene.scene_id}>
                                  {scene.scene_id}: {scene.environment} · {scene.camera_preset}
                                  {scene.props?.length ? ` · ${scene.props.map((prop) => `${prop.label} (${prop.type})`).join(", ")}` : ""}
                                </li>
                              ))}
                            </ol>
                          </details>
                        ) : null}
                      </div>
                    ) : null}
                    {st.live_pipeline.creative_plan.creative_brief ? (
                      <p>Creative plan: {st.live_pipeline.creative_plan.creative_brief.genre || "story"} · {st.live_pipeline.creative_plan.creative_brief.narrative_structure || "structure pending"} · Planned engine: {st.live_pipeline.creative_plan.planned_engine || st.live_pipeline.creative_plan.creative_brief.selected_engine || "auto"}</p>
                    ) : null}
                    {st.live_pipeline.creative_plan.planning_error ? (
                      <p className="text-amber-600">Universal planner: {st.live_pipeline.creative_plan.planning_error}</p>
                    ) : null}
                    {st.live_pipeline.creative_plan.script_history ? (
                      <p className={st.live_pipeline.creative_plan.script_history.recorded ? "text-muted-foreground" : "text-amber-600"}>
                        Script uniqueness: {st.live_pipeline.creative_plan.script_history.status}
                        {st.live_pipeline.creative_plan.script_history.reason ? ` · ${st.live_pipeline.creative_plan.script_history.reason}` : ""}
                      </p>
                    ) : null}
                    {st.live_pipeline.creative_plan.quality_status ? (
                      <div className="space-y-1">
                        <p>Quality gates: {st.live_pipeline.creative_plan.quality_status} · {st.live_pipeline.creative_plan.quality_score}/10</p>
                        <p className="text-muted-foreground">{st.live_pipeline.creative_plan.quality_gates?.map((gate) => `Gate ${gate.gate} ${gate.status}`).join(" · ")}</p>
                      </div>
                    ) : null}
                    {st.live_pipeline.creative_plan.quality_team ? (
                      <details className="rounded-md border border-border/60 bg-background/50 p-2">
                        <summary className="cursor-pointer text-[11px] font-semibold">
                          Five-agent review: {st.live_pipeline.creative_plan.quality_team.status || "pending"}
                          {st.live_pipeline.creative_plan.quality_team.attempt ? ` · attempt ${st.live_pipeline.creative_plan.quality_team.attempt}/3` : ""}
                          {st.live_pipeline.creative_plan.quality_team.failed_roles?.length ? ` · needs repair: ${st.live_pipeline.creative_plan.quality_team.failed_roles.join(", ")}` : ""}
                        </summary>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {st.live_pipeline.creative_plan.quality_team.roles?.map((agent) => (
                            <div key={agent.role} className="rounded border border-border/50 p-2">
                              <p className="font-medium">{agent.status === "PASS" ? "✓" : "↻"} {agent.role} · {agent.status}</p>
                              {agent.findings?.map((finding) => <p key={finding} className="mt-1 text-muted-foreground">{finding}</p>)}
                            </div>
                          ))}
                        </div>
                        {st.live_pipeline.creative_plan.quality_team.applied_repairs?.length ? (
                          <p className="mt-2 text-muted-foreground">Repairs: {st.live_pipeline.creative_plan.quality_team.applied_repairs.join(" · ")}</p>
                        ) : null}
                        {st.live_pipeline.creative_plan.quality_team.local_coder_diagnosis ? (
                          <p className="mt-1 text-muted-foreground">
                            Local coder {st.live_pipeline.creative_plan.quality_team.local_coder_diagnosis.status || "not run"}
                            {st.live_pipeline.creative_plan.quality_team.local_coder_diagnosis.model_id ? ` · ${st.live_pipeline.creative_plan.quality_team.local_coder_diagnosis.model_id}` : ""}
                            {st.live_pipeline.creative_plan.quality_team.local_coder_diagnosis.reason ? ` · ${st.live_pipeline.creative_plan.quality_team.local_coder_diagnosis.reason}` : ""}
                          </p>
                        ) : null}
                        <p className="mt-2 text-muted-foreground">Peer evidence checks: {st.live_pipeline.creative_plan.quality_team.peer_reviews?.filter((peer) => peer.status === "PASS").length ?? 0}/{st.live_pipeline.creative_plan.quality_team.peer_reviews?.length ?? 0} passed</p>
                        {st.live_pipeline.creative_plan.quality_team.peer_reviews?.some((peer) => peer.status !== "PASS") ? (
                          <div className="mt-1 space-y-1 text-amber-600">
                            {st.live_pipeline.creative_plan.quality_team.peer_reviews.filter((peer) => peer.status !== "PASS").map((peer) => (
                              <p key={`${peer.reviewer}-${peer.reviewed_role}`}>{peer.reviewer} challenged {peer.reviewed_role}: {peer.mismatches?.join(", ") || peer.evidence}</p>
                            ))}
                          </div>
                        ) : null}
                      </details>
                    ) : null}
                  </>
                ) : (
                  <p>Creative choices will appear once story planning finishes.</p>
                )}
                {st.live_pipeline.error_detail && <p className="text-destructive">{st.live_pipeline.error_detail}</p>}
              </div>
            )}

            {st?.latest_artifact && (
              <div className="pt-2 border-t border-border/50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-muted-foreground">Live Rendered Preview</p>
                  <Badge variant="outline" className="text-[10px]">
                    {st.latest_artifact.asset_deleted ? "Auto-Cleaned (>48h)" : "48h Auto-Cleanup"}
                  </Badge>
                </div>
                {st.latest_artifact.asset_deleted || !st.latest_artifact.preview_url ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                    {st.latest_artifact.asset_deleted_reason ||
                      "This generated video was automatically removed after 48 hours to keep storage lightweight. Trigger a new cycle above to create the next reel."}
                  </div>
                ) : (
                  <video
                    src={st.latest_artifact.preview_url}
                    controls
                    playsInline
                    className="w-full max-h-64 rounded-lg bg-black object-contain"
                  />
                )}
              </div>
            )}
          </StudioSurface>

          <StudioSurface className="space-y-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Activity className="size-4 text-primary" />
              Recent Activity &amp; Storage
            </h2>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-background/60 p-3">
                <p className="text-muted-foreground">Mount &amp; Capacity</p>
                <p className="font-semibold mt-0.5">
                  {st?.storage
                    ? `${st.storage.mount_path} (${(st.storage.free_mb / 1024).toFixed(1)} GB free)`
                    : "Waiting for backend"}
                </p>
              </div>
              <div className="rounded-xl bg-background/60 p-3">
                <p className="text-muted-foreground">Publishing Queue</p>
                <p className="font-semibold mt-0.5">
                  {(data?.publishing?.length ?? 0)} tracked platform job(s)
                </p>
              </div>
            </div>

            {(data?.events ?? []).slice(0, 4).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-2 text-xs py-1 text-muted-foreground">
                <span className="truncate">
                  <strong className="text-foreground">[{ev.stage}]</strong> {ev.message}
                </span>
                <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
              </div>
            ))}
          </StudioSurface>
        </div>
      </div>

      {/* 3 Research Batches */}
      <CollapsiblePanel
        title="Three-Stage Research Tournament (15 Candidates)"
        subtitle="Batch A, Batch B, and Batch C live discovered niches & scores"
        badge={candidates.length > 0 ? `${candidates.length} discovered` : undefined}
        icon={<Flame className="size-4 text-primary" />}
        defaultOpen
      >
        {candidates.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            No completed research cycle yet. Enable Autopilot above to run the 3-batch tournament.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3 pt-2">
            {batches.map((b) => (
              <div key={b.key} className="rounded-xl bg-background/60 p-3 space-y-2">
                <p className="text-xs font-semibold text-foreground">{b.label}</p>
                {b.items.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg p-2 text-xs space-y-0.5 ${
                      item.stage_reached === 3
                        ? "bg-primary/15 text-foreground"
                        : item.stage_reached === 2
                          ? "bg-muted/60 text-foreground"
                          : "bg-muted/30 text-muted-foreground"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-medium truncate">{item.niche_name}</span>
                      <span className="font-mono font-semibold">{item.score.toFixed(1)}</span>
                    </div>
                    <p className="text-[11px] truncate opacity-80">
                      {item.payload?.top_topic || item.source_platform}
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </CollapsiblePanel>
    </div>
  );
}
