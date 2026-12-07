export type OverlayType = "lower_third" | "callout" | "highlight" | "progress";

export interface OverlayEvent {
  id: string;
  type: OverlayType;
  startFrame: number;
  durationInFrames: number;
  title?: string;
  subtitle?: string;
  value?: string;
  icon?: string;
  color?: string;
  pixelX?: number;
  pixelY?: number;
  sfxCue?: string;
  packId?: string;
}

export interface OverlayTrackProps {
  events: OverlayEvent[];
  videoDurationSec?: number;
  width?: number;
  height?: number;
  accentColor?: string;
}
