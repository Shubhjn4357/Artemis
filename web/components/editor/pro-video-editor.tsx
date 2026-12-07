"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Captions,
  Check,
  Film,
  Flame,
  Layers,
  Loader2,
  Mic,
  Palette,
  Pause,
  Play,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { ColorWheelsPanel } from "@/components/editor/color-wheels-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiBase } from "@/lib/api";
import {
  DEFAULT_COLOR_GRADE,
  buildCanvasFilterString,
  drawVignetteAndTint,
  type ColorGradeState,
} from "@/lib/editor/color-grading";
import {
  MOTION_TEMPLATE_PRESETS,
  evaluateTransformAtTime,
} from "@/lib/editor/keyframe-engine";
import { maxVideoUploadBytes, uploadVideoFile } from "@/lib/video-upload";
import "@/styles/makeable.css";

interface ShotItem {
  id: string;
  index: number;
  start: number;
  duration: number;
  visual_prompt: string;
  narration: string;
  caption: string;
  color: string;
  editing?: boolean;
}

interface ViralityMetrics {
  overall_score: number;
  hook_strength: number;
  pacing_score: number;
  visual_density: number;
  retention_score: number;
  cta_score: number;
}

interface HookVariant {
  id: string;
  rank: number;
  angle: string;
  hook: string;
  cta: string;
  metrics: ViralityMetrics;
}

type InspectorTab = "director" | "color" | "motion" | "virality";

const INITIAL_SHOTS: ShotItem[] = [
  { id: "shot-1", index: 1, start: 0, duration: 1.5, visual_prompt: "Opening hook establishing the glowing door", narration: "In this world, everyone gets a magical", caption: "In this world, everyone gets a magical", color: "#3b82f6" },
  { id: "shot-2", index: 2, start: 1.5, duration: 1.4, visual_prompt: "Floating 13th birthday emblem", narration: "door on their 13th birthday.", caption: "door on their 13th birthday.", color: "#6366f1" },
  { id: "shot-3", index: 3, start: 2.9, duration: 1.6, visual_prompt: "More detail on the ornate door", narration: "Most doors are ordinary until one glows.", caption: "Most doors are ordinary until one glows.", color: "#8b5cf6", editing: true },
  { id: "shot-4", index: 4, start: 4.5, duration: 1.5, visual_prompt: "Golden reveal inside the room", narration: "Whatever's inside belongs to you forever.", caption: "Whatever's inside belongs to you forever.", color: "#0ea5e9" },
  { id: "shot-5", index: 5, start: 6.0, duration: 1.6, visual_prompt: "Character reaction & smile", narration: "And that one choice changed everything.", caption: "And that one choice changed everything.", color: "#f59e0b" },
];

const WAVE_BARS = [20, 42, 68, 35, 84, 58, 28, 74, 90, 46, 30, 62, 78, 52, 24, 66, 86, 40, 26, 56, 72, 34];

function fmtClock(sec: number): string {
  const s = Math.max(0, sec);
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
}

/**
 * Unified Pro Video Editor combining AI Director, Custom Video Upload,
 * DaVinci Resolve Color Grading, After Effects Keyframes, and Automated Viral Pipeline.
 */
export function ProVideoEditor({ initialTab = "director" }: { initialTab?: InspectorTab }) {
  const [tab, setTab] = useState<InspectorTab>(initialTab);
  const [title, setTitle] = useState("Magical Door on 13th Birthday");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9" | "1:1">("9:16");
  const [shots, setShots] = useState<ShotItem[]>(INITIAL_SHOTS);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [muted, setMuted] = useState(false);

  // Custom local video upload state
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [localDuration, setLocalDuration] = useState<number>(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Color & Motion state
  const [colorGrade, setColorGrade] = useState<ColorGradeState>(DEFAULT_COLOR_GRADE);
  const [motionId, setMotionId] = useState<string>("kinetic-hook");

  // Director & Virality state
  const [topicInput, setTopicInput] = useState("");
  const [shotFixInput, setShotFixInput] = useState("");
  const [viralityVariants, setViralityVariants] = useState<HookVariant[]>([]);
  const [runningAi, setRunningAi] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [editSummary, setEditSummary] = useState("Editing 3 of 5 shots: more detail on the door · others stay as they are");

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const totalDuration = useMemo(() => {
    if (localVideoUrl && localDuration > 0) return localDuration;
    return Math.max(1, shots.reduce((acc, s) => acc + s.duration, 0));
  }, [localVideoUrl, localDuration, shots]);

  const activeShot = useMemo(() => {
    return shots.find((s) => currentTime >= s.start && currentTime < s.start + s.duration) || shots[0];
  }, [currentTime, shots]);

  useEffect(() => {
    return () => {
      if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    };
  }, [localVideoUrl]);

  const handleUploadLocal = (file: File) => {
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    const url = URL.createObjectURL(file);
    setLocalFile(file);
    setLocalVideoUrl(url);
    setTitle(file.name.replace(/\.[^.]+$/, ""));
    setCurrentTime(0);
    setPlaying(false);
    toast.success(`Loaded "${file.name}" into Pro Editor`);
  };

  // Playback loop
  useEffect(() => {
    if (!playing) return;
    if (localVideoUrl && videoRef.current) {
      void videoRef.current.play().catch(() => {});
    }
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (localVideoUrl && videoRef.current) {
        setCurrentTime(videoRef.current.currentTime);
        if (videoRef.current.ended) setPlaying(false);
      } else {
        setCurrentTime((prev) => {
          const next = prev + dt;
          if (next >= totalDuration) {
            setPlaying(false);
            return 0;
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (localVideoUrl && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };
  }, [playing, localVideoUrl, totalDuration]);

  // Real-time Canvas 2D compositing with Color Grading + Keyframes + Captions
  const drawFrame = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      const motion = MOTION_TEMPLATE_PRESETS.find((m) => m.id === motionId) || MOTION_TEMPLATE_PRESETS[0];
      const shotLocalTime = activeShot ? Math.max(0, t - activeShot.start) : t;
      const tf = evaluateTransformAtTime(motion.tracks, shotLocalTime);

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.filter = buildCanvasFilterString(colorGrade, tf.blur);
      ctx.globalAlpha = tf.opacity;
      ctx.translate(w / 2 + tf.x, h / 2 + tf.y);
      ctx.scale(tf.scale, tf.scale);
      ctx.rotate((tf.rotation * Math.PI) / 180);
      ctx.translate(-w / 2, -h / 2);

      if (localVideoUrl && videoRef.current && videoRef.current.readyState >= 2) {
        const v = videoRef.current;
        const vw = v.videoWidth || w;
        const vh = v.videoHeight || h;
        const scale = Math.max(w / vw, h / vh);
        ctx.drawImage(v, (w - vw * scale) / 2, (h - vh * scale) / 2, vw * scale, vh * scale);
      } else if (activeShot) {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, activeShot.color);
        grad.addColorStop(1, "#0f172a");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = "rgba(255,255,255,0.14)";
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.42, Math.min(w, h) * 0.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "600 13px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(activeShot.visual_prompt.slice(0, 40), w / 2, h * 0.68);
      }
      ctx.restore();

      drawVignetteAndTint(ctx, w, h, colorGrade);

      if (showCaptions && activeShot?.caption) {
        ctx.save();
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        const padW = Math.min(w - 28, ctx.measureText(activeShot.caption).width + 28);
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.beginPath();
        ctx.roundRect(w / 2 - padW / 2, h * 0.82, padW, 32, 10);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(activeShot.caption.slice(0, 42), w / 2, h * 0.82 + 21);
        ctx.restore();
      }
    },
    [activeShot, colorGrade, localVideoUrl, motionId, showCaptions],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawFrame(ctx, canvas.width, canvas.height, currentTime);
  }, [currentTime, drawFrame]);

  const handleAutoViral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicInput.trim() || runningAi) return;
    setRunningAi(true);
    try {
      const res = await fetch(`${getApiBase()}/pro-editor/auto-viral`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topicInput.trim(),
          lut_id: colorGrade.lutId,
          motion_template_id: motionId,
          aspect_ratio: aspectRatio,
        }),
      });
      if (!res.ok) throw new Error("API unavailable");
      const data = await res.json();
      if (data.project) {
        setTitle(data.project.title);
        setShots(data.project.shots);
        setEditSummary(data.project.active_edit_summary);
      }
      if (Array.isArray(data.variants)) {
        setViralityVariants(data.variants);
        setTab("virality");
      }
      setCurrentTime(0);
      toast.success("Automated Viral Script, Ranker & Storyboard Ready!");
    } catch {
      toast.error("Could not reach AI backend; check Settings -> Backend URL.");
    } finally {
      setRunningAi(false);
    }
  };

  const handleFixShot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shotFixInput.trim() || !activeShot) return;
    const note = shotFixInput.trim();
    setShots((prev) =>
      prev.map((s) =>
        s.id === activeShot.id ? { ...s, editing: true, visual_prompt: `${s.visual_prompt} — ${note}` } : s,
      ),
    );
    setEditSummary(`Editing ${activeShot.index} of ${shots.length} shots: ${note} · others stay as they are`);
    setShotFixInput("");
    toast.success(`Updated Shot ${activeShot.index}`);
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      if (localFile) {
        try {
          const uploadedPath = await uploadVideoFile(localFile, maxVideoUploadBytes());
          const res = await fetch(`${getApiBase()}/pro-editor/render`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              source_path: uploadedPath,
              aspect_ratio: aspectRatio,
              color_grade: colorGrade,
              overlay_text: activeShot?.caption || "",
              motion_template_id: motionId,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.media_url) {
              setExported(true);
              toast.success("Rendered on FFmpeg server! Downloading MP4...");
              window.open(`${getApiBase().replace(/\/api$/, "")}${data.media_url}`, "_blank");
              return;
            }
          }
        } catch {
          // Fall back to instant browser canvas export
        }
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => ev.data.size > 0 && chunks.push(ev.data);
      const done = new Promise<Blob>((r) => {
        recorder.onstop = () => r(new Blob(chunks, { type: "video/webm" }));
      });
      recorder.start(150);
      const ctx = canvas.getContext("2d");
      for (let t = 0; t <= Math.min(totalDuration, 5); t += 1 / 24) {
        if (ctx) drawFrame(ctx, canvas.width, canvas.height, t);
        await new Promise((r) => setTimeout(r, 30));
      }
      recorder.stop();
      const blob = await done;
      const dl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dl;
      a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webm`;
      a.click();
      setExported(true);
      toast.success("Exported video!");
    } finally {
      setExporting(false);
    }
  };

  const progressPct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <div className="director-shell min-h-screen flex flex-col p-3 sm:p-4 gap-3">
      {/* Hidden local video element for frame sampling */}
      {localVideoUrl && (
        <video
          ref={videoRef}
          src={localVideoUrl}
          muted={muted}
          playsInline
          onLoadedMetadata={() => setLocalDuration(videoRef.current?.duration || 0)}
          className="hidden"
        />
      )}

      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <Link href="/">
            <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-white/10">
              <ArrowLeft className="size-4 mr-1.5" /> Studio
            </Button>
          </Link>
          <span className="text-sm font-semibold text-white truncate max-w-[180px] sm:max-w-xs">{title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mp4,.mov,.webm,.mkv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadLocal(f);
            }}
          />
          <Button size="sm" variant="ghost" className="text-xs text-slate-200 bg-white/8 hover:bg-white/15" onClick={() => fileInputRef.current?.click()}>
            <Upload className="size-3.5 mr-1.5" /> Upload Video
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-xs text-slate-200 bg-white/8 hover:bg-white/15"
            onClick={() => setAspectRatio((a) => (a === "9:16" ? "16:9" : a === "16:9" ? "1:1" : "9:16"))}
          >
            {aspectRatio}
          </Button>
          <Link href="/social">
            <Button size="sm" variant="ghost" className="text-xs text-sky-300 bg-sky-500/15 hover:bg-sky-500/25">
              <Send className="size-3.5 mr-1.5" /> Auto-Publish
            </Button>
          </Link>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="director-export-btn rounded-full px-4 py-1.5 text-xs font-semibold text-white"
          >
            {exporting ? "Rendering..." : "Export"}
          </button>
        </div>
      </header>

      {/* Main 3-Column Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr_310px] gap-3">
        {/* Left: Pipeline + Automated Viral Script Writer */}
        <aside className="director-panel p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="relative pl-6 space-y-4">
              <div className="absolute left-[9px] top-2 bottom-2 w-0.5 bg-blue-500/40" />
              {["Storyboard written", "Scenes built", "Music and effects"].map((step) => (
                <div key={step} className="relative flex items-center gap-2.5 text-xs text-slate-200">
                  <span className="absolute -left-6 inline-flex size-4 items-center justify-center rounded-full bg-blue-500 text-white">
                    <Check className="size-2.5 stroke-[3]" />
                  </span>
                  {step}
                </div>
              ))}
              <div className="relative flex items-center justify-between rounded-xl bg-white/6 px-3 py-2 text-xs">
                <span className={`absolute -left-6 inline-flex size-4 items-center justify-center rounded-full border-2 ${exported ? "border-blue-500 bg-blue-500" : "border-white/70 bg-[#12141a]"}`} />
                <span className="font-medium text-white">Video exported</span>
              </div>
            </div>

            <form onSubmit={handleAutoViral} className="space-y-2 pt-2 border-t border-white/10">
              <label className="text-[11px] font-semibold text-sky-300 flex items-center gap-1.5">
                <Sparkles className="size-3.5" /> Auto-Viral Script &amp; Hook Ranker
              </label>
              <Input
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="Topic or reel idea..."
                className="h-8 border-0 bg-white/8 text-xs text-white placeholder:text-slate-500"
              />
              <Button type="submit" size="sm" className="w-full h-8 text-xs bg-blue-600 hover:bg-blue-500" disabled={runningAi}>
                {runningAi ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : <Flame className="size-3.5 mr-1.5" />}
                {runningAi ? "Writing & Ranking..." : "Generate & Rank Viral Reel"}
              </Button>
            </form>

            <form onSubmit={handleFixShot} className="space-y-1.5 pt-2 border-t border-white/10">
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                <Wand2 className="size-3 text-blue-400" /> Fix Shot {activeShot?.index ?? 1} only
              </label>
              <div className="flex gap-1.5">
                <Input
                  value={shotFixInput}
                  onChange={(e) => setShotFixInput(e.target.value)}
                  placeholder="e.g. more detail on the door"
                  className="h-8 border-0 bg-white/8 text-xs text-white placeholder:text-slate-500"
                />
                <Button type="submit" size="sm" variant="secondary" className="h-8 px-3 text-xs">
                  Fix
                </Button>
              </div>
            </form>
          </div>
        </aside>

        {/* Center: Live Preview Canvas + Transport */}
        <section className="director-panel p-4 flex flex-col items-center justify-between gap-4 min-h-[340px]">
          <div className="flex-1 w-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={aspectRatio === "9:16" ? 360 : aspectRatio === "1:1" ? 420 : 640}
              height={aspectRatio === "9:16" ? 480 : aspectRatio === "1:1" ? 420 : 360}
              onClick={() => setPlaying((p) => !p)}
              className="max-h-[340px] sm:max-h-[380px] w-auto rounded-2xl shadow-2xl cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 rounded-full bg-[#1b1e27] px-5 py-2 shadow-xl">
            <button type="button" onClick={() => setCurrentTime(Math.max(0, (activeShot?.start ?? 0) - 0.1))} className="text-slate-300 hover:text-white">
              <SkipBack className="size-4" />
            </button>
            <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex size-10 items-center justify-center rounded-full bg-white text-black shadow-md">
              {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current ml-0.5" />}
            </button>
            <button type="button" onClick={() => setCurrentTime(Math.min(totalDuration, (activeShot?.start ?? 0) + (activeShot?.duration ?? 1)))} className="text-slate-300 hover:text-white">
              <SkipForward className="size-4" />
            </button>
            <span className="text-xs font-mono text-slate-200 tabular-nums">
              {fmtClock(currentTime)} / {fmtClock(totalDuration)} · Shot {activeShot?.index ?? 1}
            </span>
            <button type="button" onClick={() => setShowCaptions((c) => !c)} className={showCaptions ? "text-blue-400" : "text-slate-400"}>
              <Captions className="size-4" />
            </button>
            <button type="button" onClick={() => setMuted((m) => !m)} className="text-slate-300 hover:text-white">
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </section>

        {/* Right: Resolve Color / AE Motion / Virality Ranker Inspector */}
        <aside className="director-panel p-4 flex flex-col gap-3 max-h-[470px] overflow-y-auto">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1 text-[11px]">
            {[
              { id: "color" as const, label: "Color", icon: Palette },
              { id: "motion" as const, label: "Motion", icon: Layers },
              { id: "virality" as const, label: "Ranker", icon: Flame },
              { id: "director" as const, label: "Shot", icon: Film },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium transition-colors ${
                  tab === item.id ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                <item.icon className="size-3" />
                {item.label}
              </button>
            ))}
          </div>

          {tab === "color" && <ColorWheelsPanel grade={colorGrade} onChange={setColorGrade} />}

          {tab === "motion" && (
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-white">After Effects Motion Templates</p>
              {MOTION_TEMPLATE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setMotionId(preset.id)}
                  className={`w-full rounded-xl p-3 text-left transition-colors ${
                    motionId === preset.id ? "bg-blue-600 text-white" : "bg-white/6 text-slate-200 hover:bg-white/12"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>{preset.name}</span>
                    <span className="text-[10px] opacity-80">{preset.easing}</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === "virality" && (
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-white">Virality Hook Ranker</p>
              {viralityVariants.length === 0 ? (
                <p className="text-slate-400">
                  Enter a topic in &ldquo;Auto-Viral Script &amp; Hook Ranker&rdquo; to generate and rank 4 hook angles.
                </p>
              ) : (
                viralityVariants.map((v) => (
                  <div key={v.id} className="rounded-xl bg-white/6 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sky-300">#{v.rank} {v.angle}</span>
                      <span className="rounded-full bg-emerald-500/20 text-emerald-300 px-2 py-0.5 font-bold">
                        {v.metrics.overall_score}/100
                      </span>
                    </div>
                    <p className="text-slate-200">{v.hook}</p>
                    <p className="text-[10px] text-slate-400">
                      Hook {v.metrics.hook_strength} · Pacing {v.metrics.pacing_score} · Retention {v.metrics.retention_score}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "director" && activeShot && (
            <div className="space-y-3 text-xs">
              <p className="font-semibold text-white">Shot {activeShot.index} Inspector</p>
              <div className="space-y-1">
                <span className="text-slate-400">Visual Prompt</span>
                <p className="rounded-xl bg-white/6 p-2.5 text-slate-200">{activeShot.visual_prompt}</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400">Narration &amp; Caption</span>
                <Input
                  value={activeShot.narration}
                  onChange={(e) => {
                    const val = e.target.value;
                    setShots((prev) =>
                      prev.map((s) => (s.id === activeShot.id ? { ...s, narration: val, caption: val } : s)),
                    );
                  }}
                  className="h-8 border-0 bg-white/8 text-xs text-white"
                />
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom 5-Track Timeline */}
      <section className="director-panel p-4 space-y-2.5 overflow-x-auto">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-white">Timeline</span>
          <span className="size-2 rounded-full bg-blue-400" />
          <span className="text-slate-300 truncate">{editSummary}</span>
        </div>

        <div className="min-w-[680px] relative space-y-2 pt-1">
          <div
            className="grid grid-cols-[88px_1fr] items-center text-[11px] text-slate-400 font-mono cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 88) / Math.max(1, rect.width - 88)));
              const nextT = ratio * totalDuration;
              setCurrentTime(nextT);
              if (videoRef.current) videoRef.current.currentTime = nextT;
            }}
          >
            <span />
            <div className="flex justify-between">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i}>0:{String(i).padStart(2, "0")}</span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[88px_1fr] pointer-events-none absolute inset-x-0 top-5 bottom-0 z-20">
            <div />
            <div className="relative">
              <div className="absolute top-0 bottom-0 w-0.5 bg-white" style={{ left: `${progressPct}%` }}>
                <span className="absolute -top-1 -left-[5px] size-3 rounded-full bg-white" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs text-slate-400 flex items-center gap-1.5"><Film className="size-3.5" /> Shots</span>
            <div className="flex gap-1.5">
              {shots.map((shot) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setCurrentTime(shot.start + 0.05)}
                  style={{ flex: shot.duration, background: `linear-gradient(135deg, ${shot.color}cc, #1e293b)` }}
                  className={`h-11 rounded-xl p-1.5 text-left ${activeShot?.id === shot.id ? "director-shot-active" : "opacity-85"}`}
                >
                  <span className="inline-flex size-4 items-center justify-center rounded bg-black/60 text-[10px] font-bold text-white">
                    {shot.index}
                  </span>
                  {shot.editing && <span className="ml-1 rounded-full bg-blue-500 px-1.5 py-0.5 text-[9px] text-white">Editing</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs text-slate-400">≡ Narration</span>
            <div className="flex gap-1.5">
              {shots.map((shot) => (
                <div key={shot.id} style={{ flex: shot.duration }} className="director-narration-pill h-7 rounded-full px-3 text-[11px] flex items-center truncate">
                  {shot.narration}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs text-slate-400">小 Audio</span>
            <div className="flex items-center gap-2 h-8 rounded-full bg-[#181b24] px-2.5 border border-blue-500/30">
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-blue-500 text-white">
                <Mic className="size-3" />
              </span>
              <div className="flex-1 flex items-center justify-between gap-1 h-4">
                {WAVE_BARS.map((h, i) => (
                  <span key={i} className="w-1 rounded-full bg-blue-400/80" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs text-slate-400 flex items-center gap-1.5"><Captions className="size-3.5" /> Captions</span>
            <div className="flex gap-1.5">
              {shots.map((shot) => (
                <div key={shot.id} style={{ flex: shot.duration }} className="h-6 rounded-md bg-white/5 px-2 text-[10px] text-slate-300 flex items-center truncate">
                  {shot.caption}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
