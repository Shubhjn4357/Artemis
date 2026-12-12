/**
 * Strict TypeScript contracts and runtime validators for NEXUS Viral Autopilot APIs.
 */

export interface AutomationConfig {
  enabled: boolean;
  research_enabled: boolean;
  content_generation_enabled: boolean;
  auto_publish: boolean;
  region: string[];
  languages: string[];
  research_interval_hours: number;
  daily_publish_limit: number;
  video_format: string;
  target_duration_seconds: number;
  maximum_duration_seconds: number;
  visual_style_id?: string;
  voice_id?: string;
  caption_style_id?: string;
  accent_color?: string;
  pacing_mode?: string;
  camera_override?: string;
  research_category?: string;
  story_mode?: "auto" | "real_story" | "original_fiction" | "fantasy";
  custom_niche_prompt?: string;
  character_guidance?: string;
  animation_mode?: string;
  video_model?: string;
  character_preset?: string;
  negative_prompt?: string;
  platforms: { youtube: boolean; instagram: boolean };
  source_policy: string;
  resume_failed_jobs: boolean;
  duplicate_protection: boolean;
}

export interface StorageProbe {
  mount_path: string;
  writable: boolean;
  free_mb: number;
  sufficient: boolean;
}

export interface VideoJobRecord {
  id: string;
  stage: string;
  status: string;
  attempt_count: number;
  error_detail: string | null;
  output_ref: string | null;
  updated_at: string;
}

export interface ResearchCycleRecord {
  id: string;
  status: string;
  winning_niche: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface LatestArtifactRecord {
  id: string;
  job_id: string;
  file_path: string;
  width: number;
  height: number;
  duration_seconds: number;
  preview_url: string | null;
  asset_deleted?: boolean;
  asset_deleted_reason?: string | null;
  expires_at?: string | null;
  created_at: string;
}

export interface AutomationStatusResponse {
  ok: boolean;
  config: AutomationConfig;
  ui_status: string;
  cycle_running: boolean;
  cycle_activity?: string;
  /** True only while a cycle is actively working, excluding scheduled quota/interval waits. */
  cycle_processing: boolean;
  runtime?: {
    instance_id: string;
    pid: number;
    started_at: string;
    uptime_seconds: number;
  };
  latest_job: VideoJobRecord | null;
  live_pipeline?: {
    job_id: string;
    stage: string;
    status: string;
    updated_at: string;
    error_detail?: string | null;
    creative_plan?: {
      topic?: string;
      style?: string;
      production_mode?: string;
      story_backend?: string;
      generation_status?: string;
      publish_outcome?: {
        status: string;
        destinations?: Array<{ platform: string; status: string; error?: string | null; published_url?: string | null }>;
      };
      quality_status?: string;
      quality_score?: number;
      quality_gates?: Array<{ gate: string; name: string; status: string; details?: string[] }>;
      quality_attempt?: number;
      script_history?: { recorded: boolean; status: string; reason?: string };
      quality_team?: {
        status?: string;
        attempt?: number;
        failed_roles?: string[];
        applied_repairs?: string[];
        roles?: Array<{ role: string; status: string; findings?: string[]; repair_actions?: string[] }>;
        peer_reviews?: Array<{ reviewer: string; reviewed_role: string; status: string; checks_verified?: number; mismatches?: string[]; evidence: string }>;
        local_coder_diagnosis?: { status?: string; model_id?: string; reason?: string; diagnostic?: Record<string, unknown> };
      };
      creative_brief?: { genre?: string; narrative_structure?: string; selected_engine?: string; engine_rationale?: string };
      planned_engine?: string;
      planning_error?: string;
      requested_video_model?: string;
      scene_models?: string[];
      actual_engines?: string[];
      actual_scene_engines?: Array<{
        scene_id: string;
        engine: string;
        model_id?: string;
        requested_provider?: string;
        status?: string;
        fallback_history?: Array<{ provider?: string; error?: string; reason?: string }>;
      }>;
      render_details?: {
        renderer?: string;
        model_usage?: string;
        preview_available?: boolean;
        synced_scenes?: number;
        visual_cue_count?: number;
        rendered_scene_plan?: Array<{
          scene_id: string;
          environment: string;
          camera_preset: string;
          action?: string;
          props?: Array<{ label: string; type: string }>;
          duration_sec?: number;
        }>;
      };
      render_progress?: {
        completed_scenes?: number;
        total_scenes?: number;
        current_scene_id?: string | null;
        status?: string;
      };
      voice_id?: string;
      scene_count?: number;
      research_source_count?: number;
    } | null;
  } | null;
  latest_cycle: ResearchCycleRecord | null;
  latest_artifact?: LatestArtifactRecord | null;
  schedule?: { next_run_at: string | null; reason: "quota" | "research_interval" | "error_retry" | null };
  telemetry?: {
    ram_used_pct?: number;
    available_ram_mb?: number;
    disk_free_gb?: number;
    disk_total_gb?: number;
    cpu_percent?: number;
    active_encoder?: string;
    tier?: string;
    throttled?: boolean;
  };
  publishing_quota?: { daily_limit: number; published_today: number; remaining_today: number };
  storage: StorageProbe;
}

export interface ResearchCandidatePayload {
  id: string;
  batch: "A" | "B" | "C" | string;
  niche_name: string;
  category: string;
  source_platform: string;
  primary_url: string;
  top_topic?: string;
  evidence_coverage?: number;
  selected_format?: string;
}

export interface ResearchCandidateItem {
  id: string;
  batch: string;
  niche_name: string;
  category: string;
  source_platform: string;
  primary_url: string;
  score: number;
  confidence: number;
  stage_reached: number;
  payload: ResearchCandidatePayload;
}

export interface ContentOpportunityItem {
  id: string;
  niche_name: string;
  topic: string;
  selected_format: string;
  selected_angle: { title: string; hook: string; progression: string; score: number; story_mode?: string; source_platform?: string };
}

export interface PublishingJobItem {
  id: string;
  platform: string;
  status: string;
  published_url: string | null;
  last_error: string | null;
  updated_at: string;
}

export interface AutomationEventItem {
  id: string;
  stage: string;
  level: string;
  message: string;
  created_at: string;
}

export function validateStatusPayload(raw: unknown): AutomationStatusResponse | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.config || typeof obj.config !== "object") return null;
  return raw as AutomationStatusResponse;
}
