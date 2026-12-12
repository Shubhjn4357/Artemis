/** Strictly typed interfaces synchronized with src/video_studio/schemas.py */

export type RevisionScope =
  | "script_only"
  | "voice_only"
  | "single_scene"
  | "selected_scenes"
  | "visual_style"
  | "audio_mix"
  | "full_video"
  | "export_only";

export interface DurationConfig {
  mode: "auto" | "preset" | "custom";
  preset?: "short" | "standard" | "extended_short" | "long_form" | null;
  seconds?: number | null;
}

export interface VoiceConfig {
  voice_id: string;
  language: string;
  speaking_rate: number;
  delivery: string;
  authorized_clone: boolean;
}

export interface VisualStyleConfig {
  template_id: string;
  reference_profile_id?: string | null;
  custom_direction?: string | null;
  accent_color?: string | null;
  pacing_mode?: string | null;
  camera_override?: string | null;
  animation_mode?: string | null;
  video_model?: string | null;
  character_preset?: string | null;
  negative_prompt?: string | null;
}

export interface SubtitleConfig {
  enabled: boolean;
  language: string;
  mode: "burned_in" | "separate" | "none";
  caption_style_id?: string;
}

export interface VideoProductionConfig {
  duration: DurationConfig;
  aspect_ratio: "9:16" | "16:9" | "1:1" | "4:5";
  quality: "data_saver" | "standard" | "high" | "maximum";
  voice: VoiceConfig;
  visual_style: VisualStyleConfig;
  subtitles: SubtitleConfig;
  music_enabled: boolean;
  workflow_mode: "manual" | "assisted" | "autopilot";
}

export interface AttachmentRef {
  id: string;
  kind: "video" | "image" | "audio" | "document" | "url";
  name: string;
  source_url?: string | null;
  local_path?: string | null;
  reference_profile_id?: string | null;
  reference_style_direction?: string | null;
  reference_style_confidence?: string | null;
  apply_mode: "full_profile" | "visual_only" | "narration_only" | "structure_only";
}

export interface ChatMessageItem {
  id: string;
  project_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  attachments: AttachmentRef[];
  revision_scope?: RevisionScope | null;
  created_at: string;
}

export interface StorySceneItem {
  scene_index: number;
  scene_id?: string;
  start_sec: number;
  duration_sec: number;
  purpose: string;
  narration: string;
  visual_direction: string;
  caption_text?: string;
  animation?: string;
  sfx_cue?: string;
  keyframe_url?: string;
  visibility_state?: string;
  camera?: { movement?: string; shot?: string; shot_type?: string; lens_look?: string };
  model_routing?: {
    selected_provider?: string;
    selected_model?: string;
    reason?: string;
    expected_cost_usd?: number;
  };
}

export interface AudienceScoreAxis {
  score: number;
  confidence: number;
  evidence: string;
}

export interface StoryPlanPreview {
  id: string;
  title?: string;
  topic: string;
  aspect_ratio: string;
  language?: string;
  voice_id?: string;
  caption_style_id?: string;
  character_profile?: string;
  environment_context?: string;
  generation_backend?: string;
  reference_style_profile_id?: string | null;
  reference_style?: {
    preview_label?: string;
    style_bible?: {
      confidence?: string;
      rules?: string[];
      unknowns?: string[];
      sources?: Record<string, unknown>;
    };
  } | null;
  production_mode?: string;
  story_truth?: {
    concept_key?: string;
    definition?: string;
    hypothetical_rules?: string[];
  };
  character_reference_urls?: Record<string, string>;
  audience_analysis?: {
    platform_profile?: string;
    production_quality_score?: AudienceScoreAxis;
    story_coherence_score?: AudienceScoreAxis;
    hook_strength_score?: AudienceScoreAxis;
    predicted_performance_score?: AudienceScoreAxis;
    calibration_note?: string;
  };
  agent_events?: Array<{ agent: string; state: string; summary: string }>;
  winning_hook: string;
  total_duration_sec: number;
  scenes: StorySceneItem[];
}

export interface VideoVersionItem {
  id: string;
  project_id: string;
  version_number: number;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  job_id?: string | null;
  revision_note: string;
  revision_scope: RevisionScope;
  config: VideoProductionConfig;
  story_plan: StoryPlanPreview;
  artifact_path?: string | null;
  preview_url?: string | null;
  duration_seconds: number;
  width: number;
  height: number;
  qa_report: Record<string, unknown>;
  error_detail?: string | null;
  asset_deleted?: boolean;
  asset_deleted_at?: string | null;
  asset_deleted_reason?: string | null;
  expires_at?: string | null;
  hours_remaining?: number | null;
  created_at: string;
}

export interface VideoProjectItem {
  id: string;
  user_id: string;
  title: string;
  prompt: string;
  status: "draft" | "preview_ready" | "generating" | "completed" | "failed";
  active_version_id?: string | null;
  config: VideoProductionConfig;
  preview_plan: StoryPlanPreview;
  references: AttachmentRef[];
  created_at: string;
  updated_at: string;
}

export interface VoiceOption {
  voice_id: string;
  name: string;
  initials?: string;
  avatar_color?: string;
  gender: string;
  language: string;
  accent: string;
  style: string;
  description: string;
  available: boolean;
}

export interface CaptionStyleItem {
  id: string;
  name: string;
  category: string;
  primary_color: string;
  highlight_color: string;
  bg_color: string;
  uppercase: boolean;
}

export interface StyleTemplateItem {
  template_id: string;
  name: string;
  category: string;
  motion_archetype?: string;
  description: string;
  camera_movement: string;
  animation_behavior: string;
  palette: string[];
  subtitle_treatment: string;
  recommended_categories: string[];
  supported_ratios: string[];
  preview_gradient: string;
  preview_image_url?: string;
  prompt_style?: string;
  sample_caption?: string;
  reference_profile_id?: string;
}

export interface ExportJobItem {
  id: string;
  project_id: string;
  version_id: string;
  format: "mp4" | "hevc" | "webm" | "mp3" | "srt" | "vtt";
  resolution: "480p" | "720p" | "1080p" | "1440p";
  fps: number;
  status: "queued" | "running" | "completed" | "failed";
  download_url?: string | null;
  error_detail?: string | null;
  asset_deleted?: boolean;
  expires_at?: string | null;
}
