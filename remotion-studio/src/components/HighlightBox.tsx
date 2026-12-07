import React from "react";
import { useCurrentFrame, spring, useVideoConfig } from "remotion";

interface HighlightBoxProps {
  title?: string;
  color?: string;
  startFrame: number;
  durationInFrames: number;
  pixelX?: number;
  pixelY?: number;
}

export const HighlightBox: React.FC<HighlightBoxProps> = ({
  title = "IMPORTANT",
  color = "#F59E0B",
  startFrame,
  durationInFrames,
  pixelX,
  pixelY,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const relFrame = frame - startFrame;
  if (relFrame < 0 || relFrame > durationInFrames) {
    return null;
  }

  // Smooth spring pop entrance
  const enter = spring({
    frame: relFrame,
    fps,
    config: { damping: 12, mass: 0.5, stiffness: 150 },
  });

  // Smooth spring exit transition
  const exitFrames = 10;
  const exitSpring = spring({
    frame: Math.max(0, relFrame - (durationInFrames - exitFrames)),
    fps,
    config: { damping: 14, mass: 0.5, stiffness: 160 },
  });
  const exit =
    relFrame > durationInFrames - exitFrames
      ? Math.max(0, 1 - exitSpring)
      : 1;

  // Intelligent shrink/grow font sizing based on length
  const titleLen = (title || "").length;
  const titleFontSize = titleLen > 24 ? 15 : titleLen > 16 ? 17 : 20;

  // Safe clamping inside 9:16 safe area (1080x1920)
  const targetX = pixelX !== undefined ? Math.max(80, Math.min(1000, pixelX)) : 540;
  const targetY = pixelY !== undefined ? Math.max(160, Math.min(1350, pixelY)) : 200;

  return (
    <div
      style={{
        position: "absolute",
        left: targetX,
        top: targetY,
        transform: `translateX(-50%) scale(${enter * exit})`,
        opacity: enter * exit,
        zIndex: 42,
        maxWidth: "calc(100% - 100px)",
        fontFamily: "'Montserrat', 'Inter', -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          background: "rgba(10, 15, 28, 0.94)",
          backdropFilter: "blur(20px)",
          border: `2px solid ${color}`,
          color: "#FFFFFF",
          fontWeight: 900,
          fontSize: titleFontSize,
          padding: "10px 22px",
          borderRadius: 9999,
          boxShadow: `0 8px 32px rgba(0, 0, 0, 0.6), 0 0 24px ${color}55`,
          textTransform: "uppercase",
          letterSpacing: "1.2px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        <span style={{ color }}>⚡</span>
        <span>{title}</span>
      </div>
    </div>
  );
};
