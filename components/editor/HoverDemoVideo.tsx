"use client";

import { useEffect, useRef } from "react";

export function HoverDemoVideo({
  isHovered,
  type,
  styleId,
  gradient,
  label,
}: {
  isHovered: boolean;
  type: "effect" | "caption" | "gameplay";
  styleId: string;
  gradient?: string;
  label?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;
    if (isHovered) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    } else {
      videoRef.current.pause();
    }
  }, [isHovered]);

  const getEffectFilter = () => {
    switch (styleId) {
      case "sharpen":
        return "contrast(175%) saturate(130%)";
      case "spooky_night":
      case "dark_night":
        return "contrast(160%) brightness(65%) sepia(30%)";
      case "auto_style":
      case "cartoon":
        return "saturate(220%) contrast(140%) hue-rotate(15deg)";
      case "diamond":
        return "brightness(130%) contrast(120%) saturate(150%)";
      case "multi_pass":
        return "hue-rotate(90deg) saturate(160%)";
      case "bright_cam":
        return "brightness(140%) contrast(110%)";
      case "play_day":
        return "sepia(25%) saturate(180%)";
      case "betamax":
      case "low_quality":
        return "contrast(140%) brightness(85%) grayscale(20%)";
      default:
        return "none";
    }
  };

  const isShake = ["retro_shake", "retro_shake_2", "retro_shake_3"].includes(styleId);
  const isDizzy = styleId === "dizzy";
  const isVhs = ["betamax", "low_quality"].includes(styleId);

  return (
    <div className="w-full h-full relative overflow-hidden rounded-lg bg-black">
      {/* Background Gradient fallback when not hovered */}
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${
          isHovered ? "opacity-0 pointer-events-none" : "opacity-100"
        } bg-gradient-to-br ${gradient || "from-dark-800 to-dark-900"}`}
      />

      {/* Video Element rendered on Hover */}
      <video
        ref={videoRef}
        src="/demo.mp4"
        playsInline
        muted
        loop
        style={{ filter: getEffectFilter() }}
        className={`w-full h-full object-cover transition-opacity duration-200 ${
          isHovered ? "opacity-100" : "opacity-0"
        } ${isShake && isHovered ? "effect-shake" : ""} ${isDizzy && isHovered ? "effect-dizzy" : ""}`}
      />

      {/* VHS Scanline Overlay */}
      {isVhs && isHovered && (
        <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-80" />
      )}

      {/* Diamond Sparkle Shimmer Overlay */}
      {styleId === "diamond" && isHovered && (
        <div className="absolute inset-0 bg-gradient-to-tr from-yellow-400/20 via-transparent to-white/40 animate-pulse pointer-events-none" />
      )}

      {/* Caption Preview Pill Overlay */}
      {type === "caption" && isHovered && (
        <div className="absolute inset-0 flex items-center justify-center p-1 pointer-events-none">
          {styleId === "hormozi" && (
            <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-black text-[10px] uppercase shadow-lg shadow-emerald-500/40">
              VIRAL HOOK
            </span>
          )}
          {styleId === "mrbeast" && (
            <span className="px-2 py-0.5 rounded bg-yellow-400 text-black font-black text-[10px] uppercase border-2 border-black shadow-lg">
              INSANE!
            </span>
          )}
          {styleId === "neon" && (
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-black text-[10px] uppercase border border-cyan-400 shadow-lg shadow-cyan-500/50">
              CYBER
            </span>
          )}
          {styleId === "tiktok" && (
            <span className="px-2 py-0.5 rounded bg-pink-500 text-white font-black text-[10px] uppercase shadow-lg shadow-pink-500/40">
              WATCH THIS
            </span>
          )}
          {styleId === "minimal" && (
            <span className="px-2 py-0.5 rounded bg-slate-900/90 text-white font-bold text-[10px] uppercase border border-white/20">
              MINIMAL
            </span>
          )}
          {styleId === "cinema" && (
            <span className="px-2 py-0.5 rounded bg-amber-950/90 text-amber-300 font-serif italic text-[10px] border border-amber-500/40">
              Cinematic
            </span>
          )}
        </div>
      )}

      {/* Split Gameplay Mock Overlay */}
      {type === "gameplay" && isHovered && (
        <div className="absolute bottom-0 inset-x-0 h-1/2 bg-emerald-950/90 border-t border-cyan-400/40 flex items-center justify-center pointer-events-none">
          <span className="text-[9px] font-mono text-cyan-300 font-bold">PARKOUR 60FPS</span>
        </div>
      )}
    </div>
  );
}
