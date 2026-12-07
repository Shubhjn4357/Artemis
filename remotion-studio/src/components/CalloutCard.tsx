import React from "react";
import { useCurrentFrame, spring, useVideoConfig } from "remotion";

interface CalloutCardProps {
  title?: string;
  value?: string;
  color?: string;
  startFrame: number;
  durationInFrames: number;
  pixelX?: number;
  pixelY?: number;
}

export const CalloutCard: React.FC<CalloutCardProps> = ({
  title = "STATISTIC",
  value = "+100%",
  color = "#10B981",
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
  const popProgress = spring({
    frame: relFrame,
    fps,
    config: { damping: 10, mass: 0.5, stiffness: 180 },
  });

  // Smooth spring exit transition
  const exitFrames = 12;
  const exitSpring = spring({
    frame: Math.max(0, relFrame - (durationInFrames - exitFrames)),
    fps,
    config: { damping: 14, mass: 0.5, stiffness: 160 },
  });
  const exitProgress =
    relFrame > durationInFrames - exitFrames
      ? Math.max(0, 1 - exitSpring)
      : 1;

  const scale = popProgress * exitProgress;
  const opacity = Math.min(popProgress * 2, 1) * exitProgress;

  // Intelligent shrink/grow typography based on text length
  const valLen = (value || "").length;
  const valueFontSize = valLen > 10 ? 30 : valLen > 6 ? 38 : 46;

  // Safe horizontal clamping inside 9:16 vertical viewport (1080x1920)
  const cardWidth = 380;
  const safeMargin = 50;
  let targetX = 540 - cardWidth / 2;
  if (pixelX !== undefined) {
    targetX = pixelX < 540 ? pixelX : pixelX - cardWidth / 2;
  }
  const clampedLeft = Math.max(safeMargin, Math.min(1080 - cardWidth - safeMargin, targetX));
  const clampedTop = pixelY !== undefined ? Math.max(160, Math.min(1300, pixelY)) : 260;

  return (
    <div
      style={{
        position: "absolute",
        left: clampedLeft,
        top: clampedTop,
        width: cardWidth,
        maxWidth: "calc(100% - 100px)",
        transform: `scale(${scale})`,
        opacity,
        zIndex: 45,
        fontFamily: "'Montserrat', 'Inter', -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          background: "rgba(10, 15, 28, 0.92)",
          backdropFilter: "blur(20px)",
          border: `1.5px solid ${color}`,
          borderRadius: 20,
          padding: "16px 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          boxShadow: `0 16px 48px rgba(0, 0, 0, 0.6), 0 0 24px ${color}44`,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            fontSize: valueFontSize,
            fontWeight: 900,
            color,
            textShadow: `0 0 24px ${color}88`,
            letterSpacing: "-1px",
            textAlign: "center",
            wordBreak: "break-word",
          }}
        >
          {value}
        </div>
        <div
          style={{
            color: "#E2E8F0",
            fontSize: 13,
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "1.5px",
            textAlign: "center",
            maxWidth: "100%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </div>
      </div>
    </div>
  );
};
