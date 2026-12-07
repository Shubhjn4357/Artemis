import React from "react";
import { useCurrentFrame, spring, useVideoConfig } from "remotion";

interface LowerThirdProps {
  title?: string;
  subtitle?: string;
  color?: string;
  startFrame: number;
  durationInFrames: number;
}

export const LowerThird: React.FC<LowerThirdProps> = ({
  title = "TOPIC",
  subtitle = "KEY TAKEAWAY",
  color = "#3B82F6",
  startFrame,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const relFrame = frame - startFrame;
  if (relFrame < 0 || relFrame > durationInFrames) {
    return null;
  }

  // Smooth spring entrance from left
  const enterProgress = spring({
    frame: relFrame,
    fps,
    config: { damping: 14, mass: 0.6, stiffness: 120 },
  });

  // Smooth spring exit transition
  const exitFrames = 14;
  const exitSpring = spring({
    frame: Math.max(0, relFrame - (durationInFrames - exitFrames)),
    fps,
    config: { damping: 14, mass: 0.5, stiffness: 150 },
  });
  const exitProgress =
    relFrame > durationInFrames - exitFrames
      ? Math.max(0, 1 - exitSpring)
      : 1;

  const translateX = (1 - enterProgress) * -400;
  const opacity = enterProgress * exitProgress;

  // Intelligent shrink/grow based on subtitle text length
  const subLen = (subtitle || "").length;
  const subFontSize = subLen > 36 ? 17 : subLen > 24 ? 19 : 22;

  return (
    <div
      style={{
        position: "absolute",
        left: 50,
        top: 260,
        maxWidth: "calc(100% - 100px)",
        transform: `translateX(${translateX}px)`,
        opacity,
        display: "flex",
        alignItems: "center",
        zIndex: 40,
        fontFamily: "'Montserrat', 'Inter', -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          width: 6,
          height: 60,
          backgroundColor: color,
          borderRadius: 4,
          boxShadow: `0 0 16px ${color}`,
          flexShrink: 0,
        }}
      />
      <div
        style={{
          background: "rgba(10, 15, 28, 0.92)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderRadius: 16,
          marginLeft: 10,
          padding: "10px 20px",
          display: "flex",
          flexDirection: "column",
          gap: 2,
          boxShadow: "0 12px 40px rgba(0, 0, 0, 0.6)",
          maxWidth: "100%",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: color }} />
          <span
            style={{
              color,
              fontSize: 13,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "1.5px",
            }}
          >
            {title}
          </span>
        </div>
        <span
          style={{
            color: "#FFFFFF",
            fontSize: subFontSize,
            fontWeight: 700,
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            wordBreak: "break-word",
          }}
        >
          {subtitle}
        </span>
      </div>
    </div>
  );
};
