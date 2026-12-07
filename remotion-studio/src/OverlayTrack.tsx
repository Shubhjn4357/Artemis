import React from "react";
import { AbsoluteFill } from "remotion";
import { OverlayTrackProps } from "./types";
import { ProgressBar } from "./components/ProgressBar";
import { LowerThird } from "./components/LowerThird";
import { CalloutCard } from "./components/CalloutCard";
import { HighlightBox } from "./components/HighlightBox";

export const OverlayTrack: React.FC<OverlayTrackProps> = ({
  events = [],
  accentColor = "#FFDD00",
}) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "transparent",
        overflow: "hidden",
      }}
    >
      {/* Dynamic Retention Progress Bar */}
      <ProgressBar color={accentColor} position="top" />

      {/* Render semantic timeline overlay events */}
      {events.map((ev) => {
        if (ev.type === "lower_third") {
          return (
            <LowerThird
              key={ev.id}
              title={ev.title}
              subtitle={ev.subtitle}
              color={ev.color || accentColor}
              startFrame={ev.startFrame}
              durationInFrames={ev.durationInFrames}
            />
          );
        }
        if (ev.type === "callout") {
          return (
            <CalloutCard
              key={ev.id}
              title={ev.title}
              value={ev.value}
              color={ev.color || "#10B981"}
              startFrame={ev.startFrame}
              durationInFrames={ev.durationInFrames}
              pixelX={ev.pixelX}
              pixelY={ev.pixelY}
            />
          );
        }
        if (ev.type === "highlight") {
          return (
            <HighlightBox
              key={ev.id}
              title={ev.title}
              color={ev.color || "#F59E0B"}
              startFrame={ev.startFrame}
              durationInFrames={ev.durationInFrames}
              pixelX={ev.pixelX}
              pixelY={ev.pixelY}
            />
          );
        }
        return null;
      })}
    </AbsoluteFill>
  );
};
