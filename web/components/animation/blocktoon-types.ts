export type InterpMode = "linear" | "ease_in" | "ease_out" | "ease_in_out" | "cubic_bezier" | "step" | "hold" | "spring";

export interface KeyframeItem {
  id: string;
  t: number;
  prop: "posX" | "posY" | "posZ" | "rotY" | "camera" | "clip";
  val: number | string;
  interp: InterpMode;
}

export interface CharacterDNA {
  id: string;
  name: string;
  entity_type?: string;
  role: string;
  head_shape: "square" | "rounded_square" | "rectangular" | "oversized";
  eye_style: "round" | "large" | "wide" | "determined";
  mouth_style?: string;
  hair_style: string;
  clothing: string;
  shoe_style?: string;
  accessory?: string;
  proportions: { height: number; width: number };
  palette: {
    skin: string;
    skin_shadow?: string;
    hair: string;
    iris: string;
    shirt: string;
    accent?: string;
    pants: string;
    shoes: string;
    accessory?: string;
  };
  voice: { id: string; pitch: string; rate: string };
}

export interface VehicleItem {
  id: string;
  type: "car" | "truck" | "plane" | "tank" | "boat" | "ship";
  color: string;
  pos: [number, number, number];
  rot_y: number;
}

export interface WeatherConfig {
  rain: number;
  snow: number;
  waterLevel: number;
  sunIntensity: number;
  sunElevation: number;
}

export interface ProceduralWorldConfig {
  enabled: boolean;
  seed: number;
  biome: string;
  trees: number;
  buildings: number;
}

export interface NodeMaterialSpec {
  baseColor: string;
  secondaryColor: string;
  pattern: "solid" | "checker" | "stripes" | "noise";
  roughness: number;
  metalness: number;
  emissive: number;
}

export interface StudioActor {
  char: string;
  pos: [number, number, number];
  to_pos?: [number, number, number];
  rot_y: number;
  clip: string;
  emotion: string;
  speed?: number;
}

export interface StudioScene {
  id: string;
  env: string;
  mood: string;
  camera_preset: string;
  dur: number;
  punch_in?: boolean;
  hook_banner?: string;
  lower_third?: string;
  countdown_sec?: number;
  show_safe_zone?: boolean;
  actors: StudioActor[];
  vehicles?: VehicleItem[];
  weather?: WeatherConfig;
  world?: ProceduralWorldConfig;
  pbr_node?: NodeMaterialSpec;
  dialogue: { char: string; text: string; at: number }[];
  keyframes?: KeyframeItem[];
}

export interface YouTubeQuotaStatus {
  channel: string;
  token_status: "valid" | "invalid" | "missing";
  token_expiry?: string | null;
  live_channel?: { title?: string; custom_url?: string; subscribers?: string; videos?: string; error?: string } | null;
  cycle_date: string;
  daily_limit_units: number;
  units_used: number;
  units_remaining: number;
  percent_used: number;
  percent_remaining: number;
  cost_per_upload: number;
  uploads_today: number;
  max_daily_uploads: number;
  uploads_remaining: number;
  safe_daily_cap?: number;
  cooldown_remaining_sec?: number;
  can_upload: boolean;
  next_reset_at: string;
}

export interface PublishedRecord {
  video_id: string;
  title: string;
  watch_url: string;
  embed_url: string;
  is_short: boolean;
  channel: string;
  published_at: string;
  local_deleted: boolean;
}

export interface StudioEpisode {
  episode_id: string;
  title: string;
  category: string;
  preset: string;
  width: number;
  height: number;
  fps: number;
  scenes: StudioScene[];
}
