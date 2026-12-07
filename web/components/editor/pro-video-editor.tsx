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
import { BrollSearchPanel } from "@/components/editor/broll-search-panel";
import { LumaScope } from "@/components/editor/luma-scope";
import { ProTimeline, type TimelineShot } from "@/components/editor/pro-timeline";
import { InteractiveReply } from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncAction } from "@/hooks/use-async-action";
import { getApiBase } from "@/lib/api";
import {
  DEFAULT_COLOR_GRADE,
  buildCanvasFilterString,
  drawVignetteAndTint,
  type ColorGradeState,
} from "@/lib/editor/color-grading";
import { MOTION_TEMPLATE_PRESETS, evaluateTransformAtTime } from "@/lib/editor/keyframe-engine";
import { maxVideoUploadBytes, uploadVideoFile } from "@/lib/video-upload";
import "@/styles/makeable.css";

interface HookVariant {
  id: string;
  rank: number;
  angle: string;
  hook: string;
  cta: string;
  metrics: {
    overall_score: number;
    hook_strength: number;
    pacing_score: number;
    retention_score: number;
  };
}

type InspectorTab = "director" | "color" | "motion" | "virality" | "broll";

const INITIAL_SHOTS: TimelineShot[] = [
  { id: "shot-1", index: 1, start: 0, duration: 1.5, visual_prompt: "Opening hook establishing the glowing door", narration: "In this world, everyone gets a magical", caption: "In this world, everyone gets a magical", color: "#3b82f6" },
  { id: "shot-2", index: 2, start: 1.5, duration: 1.4, visual_prompt: "Floating 13th birthday emblem", narration: "door on their 13th birthday.", caption: "door on their 13th birthday.", color: "#6366f1" },
  { id: "shot-3", index: 3, start: 2.9, duration: 1.6, visual_prompt: "More detail on the ornate door", narration: "Most doors are ordinary until one glows.", caption: "Most doors are ordinary until one glows.", color: "#8b5cf6", editing: true },
  { id: "shot-4", index: 4, start: 4.5, duration: 1.5, visual_prompt: "Golden reveal inside the room", narration: "Whatever's inside belongs to you forever.", caption: "Whatever's inside belongs to you forever.", color: "#0ea5e9" },
  { id: "shot-5", index: 5, start: 6.0, duration: 1.6, visual_prompt: "Character reaction & smile", narration: "And that one choice changed everything.", caption: "And that one choice changed everything.", color: "#f59e0b" },
];

function fmtClock(sec: number): string {
  const s = Math.max(0, sec);
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
}

/**
 * Unified Pro Video Editor combining AI Director, Custom Video Upload,
 * DaVinci Resolve Color Grading + Luma Scope, After Effects Keyframes, and Automated Viral Publishing.
 */
export function ProVideoEditor({ initialTab = "director" }: { initialTab?: InspectorTab }) {
  const [tab, setTab] = useState<InspectorTab>(initialTab);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [title, setTitle] = useState("Magical Door on 13th Birthday");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9" | "1:1">("9:16");
  const [speed, setSpeed] = useState<number>(1);
  const [shots, setShots] = useState<TimelineShot[]>(INITIAL_SHOTS);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [muted, setMuted] = useState(false);

  const [localFile, setLocalFile] = useState<File | null>(null);
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [localDuration, setLocalDuration] = useState<number>(0);
  const [lastRenderedPath, setLastRenderedPath] = useState<string>("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [colorGrade, setColorGrade] = useState<ColorGradeState>(DEFAULT_COLOR_GRADE);
  const [motionId, setMotionId] = useState<string>("kinetic-hook");
  const [topicInput, setTopicInput] = useState("");
  const [shotFixInput, setShotFixInput] = useState("");
  const [viralityVariants, setViralityVariants] = useState<HookVariant[]>([]);
  const [exported, setExported] = useState(false);
  const [scopeTick, setScopeTick] = useState(0);
  const [waveformBars, setWaveformBars] = useState<number[] | undefined>(undefined);
  const [publishPlatform, setPublishPlatform] = useState<"youtube" | "instagram" | "tiktok">("youtube");
  const [editSummary, setEditSummary] = useState("Editing 3 of 5 shots: more detail on the door · others stay as they are");

  const totalDuration = useMemo(() => {
    if (localVideoUrl && localDuration > 0) return localDuration;
    return Math.max(1, shots.reduce((acc, s) => acc + s.duration, 0));
  }, [localVideoUrl, localDuration, shots]);

  const activeShot = useMemo(
    () => shots.find((s) => currentTime >= s.start && currentTime < s.start + s.duration) || shots[0],
    [currentTime, shots],
  );

  useEffect(() => {
    return () => {
      if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    };
  }, [localVideoUrl]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed]);

  const handleUploadLocal = (file: File) => {
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    setLocalFile(file);
    setLocalVideoUrl(URL.createObjectURL(file));
    setTitle(file.name.replace(/\.[^.]+$/, ""));
    setCurrentTime(0);
    setPlaying(false);
    toast.success(`Loaded "${file.name}" into Pro Editor`);

    // Extract real audio waveform peaks via Web Audio API
    void file.arrayBuffer().then(async (buf) => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buf);
        const ch = decoded.getChannelData(0);
        const buckets = 28;
        const step = Math.max(1, Math.floor(ch.length / buckets));
        const peaks: number[] = [];
        for (let i = 0; i < buckets; i++) {
          let peak = 0;
          for (let j = 0; j < step; j += 16) {
            const val = Math.abs(ch[i * step + j] || 0);
            if (val > peak) peak = val;
          }
          peaks.push(Math.max(14, Math.min(100, Math.round(peak * 120))));
        }
        setWaveformBars(peaks);
        void ctx.close();
      } catch {
        // Silent or unsupported audio codec
      }
    });
  };

  useEffect(() => {
    if (!playing) return;
    if (localVideoUrl && videoRef.current) {
      videoRef.current.playbackRate = speed;
      void videoRef.current.play().catch(() => {});
    }
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * speed;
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
      if (localVideoUrl && videoRef.current && !videoRef.current.paused) videoRef.current.pause();
    };
  }, [playing, localVideoUrl, speed, totalDuration]);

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
    setScopeTick((n) => n + 1);
  }, [currentTime, drawFrame]);

  const autoViralAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!topicInput.trim()) throw new Error("Enter a topic or reel idea first.");
      setProgress(35);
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
      if (!res.ok) throw new Error("Backend AI pipeline unreachable.");
      setProgress(85);
      const data = await res.json();
      if (data.project) {
        setProjectId(data.project.id);
        setTitle(data.project.title);
        setShots(data.project.shots);
        setEditSummary(data.project.active_edit_summary);
      }
      if (Array.isArray(data.variants)) {
        setViralityVariants(data.variants);
        setTab("virality");
      }
      setCurrentTime(0);
    },
    { successMessage: "Viral script ranked & storyboard built.", autoClearMs: 4000 },
  );

  const fixShotAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!shotFixInput.trim() || !activeShot) throw new Error("Enter an edit instruction for this shot.");
      const note = shotFixInput.trim();
      setProgress(40);
      if (projectId) {
        const res = await fetch(`${getApiBase()}/director/projects/${projectId}/shots/${activeShot.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ instruction: note }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.project) {
            setShots(data.project.shots);
            setEditSummary(data.project.active_edit_summary);
            setShotFixInput("");
            return;
          }
        }
      }
      setShots((prev) =>
        prev.map((s) =>
          s.id === activeShot.id ? { ...s, editing: true, visual_prompt: `${s.visual_prompt} — ${note}` } : s,
        ),
      );
      setEditSummary(`Editing ${activeShot.index} of ${shots.length} shots: ${note} · others stay as they are`);
      setShotFixInput("");
    },
    { successMessage: "Updated targeted shot only.", autoClearMs: 3000 },
  );

  const exportAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(25);
      if (localFile) {
        const uploadedPath = await uploadVideoFile(localFile, maxVideoUploadBytes(), (pct) => setProgress(25 + pct * 0.35));
        const res = await fetch(`${getApiBase()}/pro-editor/render`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source_path: uploadedPath,
            speed,
            aspect_ratio: aspectRatio,
            color_grade: colorGrade,
            overlay_text: activeShot?.caption || "",
            motion_template_id: motionId,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.output_path) setLastRenderedPath(data.output_path);
          if (data.media_url) {
            setExported(true);
            window.open(`${getApiBase().replace(/\/api$/, "")}${data.media_url}`, "_blank");
            return "FFmpeg MP4 render complete.";
          }
        }
      }

      const canvas = canvasRef.current;
      if (!canvas) throw new Error("Preview canvas unavailable.");
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => ev.data.size > 0 && chunks.push(ev.data);
      const done = new Promise<Blob>((r) => {
        recorder.onstop = () => r(new Blob(chunks, { type: "video/webm" }));
      });
      recorder.start(150);
      const ctx = canvas.getContext("2d");
      const maxSpan = Math.min(totalDuration, 5);
      for (let t = 0; t <= maxSpan; t += 1 / 24) {
        if (ctx) drawFrame(ctx, canvas.width, canvas.height, t);
        setProgress(Math.min(95, Math.round(35 + (t / maxSpan) * 60)));
        await new Promise((r) => setTimeout(r, 28));
      }
      recorder.stop();
      const blob = await done;
      const dl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dl;
      a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webm`;
      a.click();
      setExported(true);
      return "Exported video file.";
    },
    { successMessage: (msg) => String(msg || "Export complete."), autoClearMs: 4500 },
  );

  const publishAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(50);
      const res = await fetch("/api/scheduler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          taskType: "publish_social",
          storageProvider: "drive",
          targetPlatform: publishPlatform,
          payload: { filePath: lastRenderedPath || title, title },
        }),
      });
      if (!res.ok) throw new Error("Could not queue auto-publish task.");
    },
    { successMessage: `Queued for automated ${publishPlatform} publishing.`, autoClearMs: 4500 },
  );

  const handleSplitAtPlayhead = () => {
    if (!activeShot || activeShot.duration < 0.8) {
      toast.info("Move playhead into a longer shot to split.");
      return;
    }
    const splitOffset = Math.max(0.4, Math.min(activeShot.duration - 0.4, currentTime - activeShot.start));
    const nextShots: TimelineShot[] = [];
    for (const s of shots) {
      if (s.id !== activeShot.id) {
        nextShots.push(s);
      } else {
        nextShots.push({ ...s, duration: Number(splitOffset.toFixed(2)) });
        nextShots.push({
          ...s,
          id: `${s.id}-b-${Date.now().toString(36)}`,
          start: Number((s.start + splitOffset).toFixed(2)),
          duration: Number((s.duration - splitOffset).toFixed(2)),
        });
      }
    }
    let cursor = 0;
    const normalized = nextShots.map((s, idx) => {
      const item = { ...s, index: idx + 1, start: Number(cursor.toFixed(2)) };
      cursor += item.duration;
      return item;
    });
    setShots(normalized);
    toast.success(`Split into ${normalized.length} shots`);
  };

  const anyRunning = autoViralAction.running || fixShotAction.running || exportAction.running || publishAction.running;
  const anyProgress = autoViralAction.running
    ? autoViralAction.progress
    : exportAction.running
      ? exportAction.progress
      : publishAction.running
        ? publishAction.progress
        : fixShotAction.progress;
  const anyReply = exportAction.reply || publishAction.reply || autoViralAction.reply || fixShotAction.reply;

  return (
    <div className="director-shell min-h-screen flex flex-col p-3 sm:p-4 gap-3">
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
            onClick={() => setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : s === 1.5 ? 0.75 : 1))}
          >
            {speed}x
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-xs text-slate-200 bg-white/8 hover:bg-white/15"
            onClick={() => setAspectRatio((a) => (a === "9:16" ? "16:9" : a === "16:9" ? "1:1" : "9:16"))}
          >
            {aspectRatio}
          </Button>
          <select
            value={publishPlatform}
            onChange={(e) => setPublishPlatform(e.target.value as "youtube" | "instagram" | "tiktok")}
            aria-label="Target social platform"
            className="h-8 rounded-md bg-white/8 px-2 text-xs text-slate-200 outline-none"
          >
            <option value="youtube" className="bg-slate-900">YouTube</option>
            <option value="instagram" className="bg-slate-900">Instagram</option>
            <option value="tiktok" className="bg-slate-900">TikTok</option>
          </select>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void publishAction.run()}
            disabled={publishAction.running}
            className="text-xs text-sky-300 bg-sky-500/15 hover:bg-sky-500/25"
          >
            <Send className="size-3.5 mr-1.5" /> Queue Publish
          </Button>
          <button
            type="button"
            onClick={() => void exportAction.run()}
            disabled={exportAction.running}
            className="director-export-btn rounded-full px-4 py-1.5 text-xs font-semibold text-white"
          >
            {exportAction.running ? "Rendering..." : "Export"}
          </button>
        </div>
      </header>

      <InteractiveReply
        running={anyRunning}
        progress={anyProgress}
        loadingLabel={exportAction.running ? "Rendering video..." : autoViralAction.running ? "Writing & ranking viral reel..." : "Processing..."}
        reply={anyReply}
        onDismiss={() => {
          exportAction.clearReply();
          publishAction.clearReply();
          autoViralAction.clearReply();
          fixShotAction.clearReply();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr_310px] gap-3">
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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void autoViralAction.run();
              }}
              className="space-y-2 pt-2 border-t border-white/10"
            >
              <label className="text-[11px] font-semibold text-sky-300 flex items-center gap-1.5">
                <Sparkles className="size-3.5" /> Auto-Viral Script &amp; Hook Ranker
              </label>
              <Input
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="Topic or reel idea..."
                className="h-8 border-0 bg-white/8 text-xs text-white placeholder:text-slate-500"
              />
              <Button type="submit" size="sm" className="w-full h-8 text-xs bg-blue-600 hover:bg-blue-500" disabled={autoViralAction.running}>
                {autoViralAction.running ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : <Flame className="size-3.5 mr-1.5" />}
                {autoViralAction.running ? "Writing & Ranking..." : "Generate & Rank Viral Reel"}
              </Button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fixShotAction.run();
              }}
              className="space-y-1.5 pt-2 border-t border-white/10"
            >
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
                <Button type="submit" size="sm" variant="secondary" className="h-8 px-3 text-xs" disabled={fixShotAction.running}>
                  Fix
                </Button>
              </div>
            </form>
          </div>
        </aside>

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

        <aside className="director-panel p-4 flex flex-col gap-3 max-h-[470px] overflow-y-auto">
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-white/5 p-1 text-[10px]">
            {[
              { id: "color" as const, label: "Color", icon: Palette },
              { id: "motion" as const, label: "Motion", icon: Layers },
              { id: "virality" as const, label: "Ranker", icon: Flame },
              { id: "broll" as const, label: "B-Roll", icon: Sparkles },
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

          {tab === "color" && (
            <div className="space-y-4">
              <LumaScope canvasRef={canvasRef} tick={scopeTick} />
              <ColorWheelsPanel grade={colorGrade} onChange={setColorGrade} />
            </div>
          )}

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
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] text-slate-400">
                        Hook {v.metrics.hook_strength} · Pacing {v.metrics.pacing_score} · Retention {v.metrics.retention_score}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setShots((prev) =>
                            prev.map((s, idx) => (idx === 0 ? { ...s, narration: v.hook, caption: v.hook } : s)),
                          );
                          setTitle(v.hook.slice(0, 48));
                          toast.success(`Applied Rank #${v.rank} hook to Shot 1`);
                        }}
                        className="rounded-full bg-blue-600 hover:bg-blue-500 px-2 py-0.5 text-[10px] font-semibold text-white"
                      >
                        Use Hook
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "broll" && (
            <BrollSearchPanel
              onAttachBroll={(asset) => {
                if (!activeShot) return;
                setShots((prev) =>
                  prev.map((s) =>
                    s.id === activeShot.id
                      ? { ...s, visual_prompt: `${s.visual_prompt} [B-Roll: ${asset.title || asset.url}]`, editing: true }
                      : s,
                  ),
                );
                toast.success(`Attached B-Roll to Shot ${activeShot.index}`);
              }}
            />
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

      <ProTimeline
        shots={shots}
        activeShotId={activeShot?.id}
        currentTime={currentTime}
        totalDuration={totalDuration}
        editSummary={editSummary}
        waveformBars={waveformBars}
        onSeek={(t) => {
          setCurrentTime(t);
          if (videoRef.current) videoRef.current.currentTime = t;
        }}
        onSplitAtPlayhead={handleSplitAtPlayhead}
      />
    </div>
  );
}
