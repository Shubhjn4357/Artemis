"use client";

import { use, useEffect, useState, useRef } from "react";
import { getClipDetails, renderTimeline, ClipItem } from "@/lib/api";
import { EditorHeader } from "@/components/editor/EditorHeader";
import { ToolRail } from "@/components/editor/ToolRail";
import { PresetsGrid, PresetCardItem } from "@/components/editor/PresetsGrid";
import { CanvasViewport } from "@/components/editor/CanvasViewport";
import { MultiTrackTimeline } from "@/components/editor/MultiTrackTimeline";

export default function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const clipId = resolvedParams.id;

  const [clip, setClip] = useState<ClipItem | null>(null);
  const [activeCategory, setActiveCategory] = useState("effects");
  const [activeStyle, setActiveStyle] = useState("hormozi");
  const [activeEffect, setActiveEffect] = useState("Retro Shake 3");
  const [hookTitle, setHookTitle] = useState("SECRET TRICK EXPOSED");
  const [splitGameplay, setSplitGameplay] = useState(false);
  const [gameplayTheme, setGameplayTheme] = useState("minecraft");
  const [duckingDb, setDuckingDb] = useState(-14);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(58);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    getClipDetails(clipId).then((data) => {
      if (data) {
        setClip(data);
        if (data.hook_title) setHookTitle(data.hook_title);
        if (data.duration) setDuration(data.duration);
      }
    });
  }, [clipId]);

  const handleTogglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (sec: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = sec;
    setCurrentTime(sec);
  };

  const handleSelectPreset = (preset: PresetCardItem) => {
    if (preset.category === "gameplay") {
      setSplitGameplay(true);
      setGameplayTheme(preset.id);
    } else {
      setActiveStyle(preset.id);
    }
  };

  const handleExport = async () => {
    if (!clip) return;
    setIsExporting(true);
    try {
      const res = await renderTimeline({
        clip_id: clip.id,
        cuts: [{ start: trimStart, end: trimEnd || duration }],
        subtitle_style: activeStyle,
        hook_title: hookTitle,
        split_gameplay: splitGameplay,
        gameplay_theme: gameplayTheme,
      });
      alert(`Intel QSV Render complete!\nDeliverable: ${res.output_filename}`);
    } catch (err: any) {
      alert("Export failed: " + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const videoSrc = clip ? `/api/backend/media/${encodeURIComponent(clip.filename)}` : "";

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-dark-900 text-gray-100 select-none">
      <EditorHeader
        clipTitle={clip?.hook_title || clip?.filename || "Pro NLE Studio"}
        onExport={handleExport}
        isExporting={isExporting}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Leftmost Tool Rail */}
        <ToolRail activeCategory={activeCategory} onSelectCategory={setActiveCategory} />

        {/* Secondary Presets & Effects Grid */}
        <PresetsGrid
          activeCategory={activeCategory}
          activePreset={splitGameplay ? gameplayTheme : activeStyle}
          activeEffect={activeEffect}
          hookTitle={hookTitle}
          duckingDb={duckingDb}
          onSelectPreset={handleSelectPreset}
          onSelectEffect={setActiveEffect}
          onChangeHookTitle={setHookTitle}
          onChangeDucking={setDuckingDb}
        />

        {/* Center Viewport */}
        <main className="flex-1 flex flex-col overflow-hidden bg-dark-950 relative">
          <CanvasViewport
            videoSrc={videoSrc}
            hookTitle={hookTitle}
            activeStyle={activeStyle}
            splitGameplay={splitGameplay}
            gameplayTheme={gameplayTheme}
            onTimeUpdate={(cur, dur) => {
              setCurrentTime(cur);
              if (dur > 0) setDuration(dur);
            }}
            onLoadedMetadata={(dur) => setDuration(dur)}
            videoRef={videoRef}
          />

          {/* Bottom Layered Multi-Track Timeline */}
          <MultiTrackTimeline
            currentTime={currentTime}
            duration={duration}
            isPlaying={isPlaying}
            trimStart={trimStart}
            trimEnd={trimEnd}
            splitGameplay={splitGameplay}
            activeStyle={activeStyle}
            activeEffect={activeEffect}
            duckingDb={duckingDb}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onSetIn={() => setTrimStart(Math.round(currentTime * 10) / 10)}
            onSetOut={() => setTrimEnd(Math.round(currentTime * 10) / 10)}
            onToggleSplit={() => setSplitGameplay(!splitGameplay)}
          />
        </main>
      </div>
    </div>
  );
}
