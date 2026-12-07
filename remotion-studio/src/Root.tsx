import React from "react";
import { Composition } from "remotion";
import { OverlayTrack } from "./OverlayTrack";
import { OverlayTrackProps } from "./types";

export const RemotionRoot: React.FC = () => {
  const defaultProps: OverlayTrackProps = {
    events: [
      {
        id: "intro-badge",
        type: "lower_third",
        startFrame: 15,
        durationInFrames: 90,
        title: "VIRAL STUDIO",
        subtitle: "Local AI Video Engine",
        color: "#3B82F6",
      },
      {
        id: "stat-sample",
        type: "callout",
        startFrame: 120,
        durationInFrames: 75,
        title: "SPEED BOOST",
        value: "10X",
        color: "#10B981",
      },
    ],
    videoDurationSec: 10,
    width: 1080,
    height: 1920,
    accentColor: "#FFDD00",
  };

  return (
    <>
      <Composition
        id="OverlayTrack"
        component={OverlayTrack}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={defaultProps}
        calculateMetadata={({ props }) => {
          const durSec = props.videoDurationSec || 30;
          return {
            durationInFrames: Math.max(30, Math.round(durSec * 30)),
            width: props.width || 1080,
            height: props.height || 1920,
          };
        }}
      />
    </>
  );
};
