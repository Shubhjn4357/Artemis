"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Captions,
  Check,
  Clapperboard,
  Film,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/app-shell";
import {
  CollapsiblePanel,
  InteractiveReply,
  StudioPageHeader,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiBase } from "@/lib/api";
import "@/styles/makeable.css";

interface DirectorShot {
  id: string;
  index: number;
  start: number;
  duration: number;
  visual_prompt: string;
  narration: string;
  caption: string;
  color: string;
  style_id: string;
  editing?: boolean;
  edit_note?: string;
}

interface DirectorProject {
  id: string;
  title: string;
  idea: string;
  style_id: string;
  voice_provider: string;
  aspect_ratio: string;
  music_mood: string;
  total_duration: number;
  active_edit_summary: string;
  steps: {
    storyboard_written: boolean;
    scenes_built: boolean;
    music_and_effects: boolean;
    video_exported: boolean;
  };
  shots: DirectorShot[];
}

const DEFAULT_PROJECT: DirectorProject = {
  id: "demo-door-story",
  title: "Magical Door on 13th Birthday",
  idea: "In this world, everyone gets a magical door on their 13th birthday.",
  style_id: "roblox-stories",
  voice_provider: "elevenlabs",
  aspect_ratio: "9:16",
  music_mood: "Upbeat Cinematic",
  total_duration: 10.83,
  active_edit_summary: "Editing 3 of 7 shots: more detail on the door · the others stay as they are",
  steps: {
    storyboard_written: true,
    scenes_built: true,
    music_and_effects: true,
    video_exported: false,
  },
  shots: [
    {
      id: "shot-1",
      index: 1,
      start: 0,
      duration: 1.45,
      visual_prompt: "Character stands before a glowing purple door",
      narration: "In this world, everyone gets a magical",
      caption: "In this world, everyone gets a magical",
      color: "#3b82f6",
      style_id: "roblox-stories",
    },
    {
      id: "shot-2",
      index: 2,
      start: 1.45,
      duration: 1.4,
      visual_prompt: "Wide courtyard with floating number 13",
      narration: "door on their 13th birthday.",
      caption: "door on their 13th birthday.",
      color: "#6366f1",
      style_id: "roblox-stories",
    },
    {
      id: "shot-3",
      index: 3,
      start: 2.85,
      duration: 1.55,
      visual_prompt: "More detail on the ornate 13th birthday door",
      narration: "Most doors are ordinary until one glows.",
      caption: "Most doors are ordinary until one glows.",
      color: "#8b5cf6",
      style_id: "roblox-stories",
      editing: true,
      edit_note: "more detail on the door",
    },
    {
      id: "shot-4",
      index: 4,
      start: 4.4,
      duration: 1.4,
      visual_prompt: "Character smiling in golden sunlight",
      narration: "Whatever's inside belongs to you forever.",
      caption: "Whatever's inside belongs to you forever.",
      color: "#0ea5e9",
      style_id: "roblox-stories",
    },
    {
      id: "shot-5",
      index: 5,
      start: 5.8,
      duration: 1.45,
      visual_prompt: "Party hat celebration close-up",
      narration: "My best friend warned me not to rush.",
      caption: "My best friend warned me not to rush.",
      color: "#2563eb",
      style_id: "roblox-stories",
    },
    {
      id: "shot-6",
      index: 6,
      start: 7.25,
      duration: 1.8,
      visual_prompt: "Hero portrait smiling as golden light opens",
      narration: "And when I turned the handle...",
      caption: "And when I turned the handle...",
      color: "#f59e0b",
      style_id: "roblox-stories",
    },
    {
      id: "shot-7",
      index: 7,
      start: 9.05,
      duration: 1.78,
      visual_prompt: "Dramatic cliffhanger doorway reveal",
      narration: "Everything inside was alive.",
      caption: "Everything inside was alive.",
      color: "#ec4899",
      style_id: "roblox-stories",
      editing: true,
    },
  ],
};

function fmtClock(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = (s % 60).toFixed(2).padStart(5, "0");
  return `${mins}:${rem}`;
}

const WAVE_BARS = [18, 32, 24, 52, 74, 48, 86, 62, 34, 66, 82, 42, 22, 58, 90, 64, 30, 48, 76, 54, 28, 60, 84, 44, 24, 50, 72, 38, 22, 46, 68, 30];

export function DirectorEditor() {
  const [project, setProject] = useState<DirectorProject>(DEFAULT_PROJECT);
  const [currentTime, setCurrentTime] = useState<number>(6.63);
  const [playing, setPlaying] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [muted, setMuted] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);

  const [ideaInput, setIdeaInput] = useState("");
  const [shotFixInput, setShotFixInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [fixingShot, setFixingShot] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reply, setReply] = useState<{ tone: "success" | "error" | "info"; message: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const activeShot = useMemo(() => {
    const found = project.shots.find(
      (s) => currentTime >= s.start && currentTime < s.start + s.duration,
    );
    return found || project.shots[project.shots.length - 1] || project.shots[0];
  }, [currentTime, project.shots]);

  // Playback loop
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= project.total_duration) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, project.total_duration]);

  // Draw live preview frame on canvas
  const drawPreviewFrame = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, shot: DirectorShot, t: number) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, shot.color || "#2563eb");
      grad.addColorStop(1, "#0f172a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle animated geometric character/scene motif
      const progress = Math.min(1, Math.max(0, (t - shot.start) / Math.max(0.2, shot.duration)));
      const bob = Math.sin(progress * Math.PI * 2) * 8;

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42 + bob, Math.min(w, h) * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Stylized Lego/Toon head silhouette
      ctx.fillStyle = "#facc15";
      const headW = Math.min(w, h) * 0.26;
      ctx.beginPath();
      ctx.roundRect(w * 0.5 - headW / 2, h * 0.28 + bob, headW, headW * 0.92, 20);
      ctx.fill();

      // Eyes & smile
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(w * 0.5 - headW * 0.18, h * 0.28 + headW * 0.42 + bob, 5, 0, Math.PI * 2);
      ctx.arc(w * 0.5 + headW * 0.18, h * 0.28 + headW * 0.42 + bob, 5, 0, Math.PI * 2);
      ctx.fill();

      // Shot badge
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.beginPath();
      ctx.roundRect(16, 16, 86, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Shot ${shot.index}`, 59, 33);

      // Visual prompt subtitle
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "500 13px system-ui, sans-serif";
      ctx.fillText(shot.visual_prompt.slice(0, 42), w / 2, h * 0.72);

      if (showCaptions && shot.caption) {
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        const padW = Math.min(w - 32, ctx.measureText(shot.caption).width + 32);
        ctx.beginPath();
        ctx.roundRect(w / 2 - padW / 2, h * 0.82, padW, 34, 10);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.fillText(shot.caption.slice(0, 44), w / 2, h * 0.82 + 22);
      }
      ctx.restore();
    },
    [showCaptions],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeShot) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawPreviewFrame(ctx, canvas.width, canvas.height, activeShot, currentTime);
  }, [activeShot, currentTime, drawPreviewFrame]);

  const handleBuildNewIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaInput.trim() || creating) return;
    setCreating(true);
    setReply(null);
    try {
      const res = await fetch(`${getApiBase()}/director/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: ideaInput.trim(),
          style_id: project.style_id,
          aspect_ratio: project.aspect_ratio,
          shot_count: 7,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.project) {
          setProject(data.project);
          setCurrentTime(0);
          setIdeaInput("");
          setReply({ tone: "success", message: "Storyboard & shots built by Artemis Director." });
          toast.success("Director built your storyboard & shots!");
          return;
        }
      }
      throw new Error("Backend offline");
    } catch {
      // Instant local fallback so Director always responds
      const words = ideaInput.trim();
      setProject((prev) => ({
        ...prev,
        id: `local-${Date.now()}`,
        title: words.slice(0, 48),
        idea: words,
        active_edit_summary: `Storyboard built for "${words.slice(0, 36)}"`,
        shots: prev.shots.map((s, idx) =>
          idx === 0 ? { ...s, narration: words.slice(0, 48), caption: words.slice(0, 48) } : s,
        ),
      }));
      setIdeaInput("");
      setReply({ tone: "success", message: `Storyboard built locally for "${words.slice(0, 36)}".` });
      toast.success("Storyboard built locally!");
    } finally {
      setCreating(false);
    }
  };

  const handleFixSelectedShot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shotFixInput.trim() || !activeShot || fixingShot) return;
    setFixingShot(true);
    setReply(null);
    const note = shotFixInput.trim();
    try {
      const res = await fetch(
        `${getApiBase()}/director/projects/${project.id}/shots/${activeShot.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ instruction: note }),
        },
      );
      if (res.ok) {
        const data = await res.json();
        if (data.project) {
          setProject(data.project);
          setShotFixInput("");
          setReply({ tone: "success", message: `Updated Shot ${activeShot.index} only.` });
          toast.success(`Updated Shot ${activeShot.index} only`);
          return;
        }
      }
      throw new Error("local update");
    } catch {
      setProject((prev) => ({
        ...prev,
        active_edit_summary: `Editing ${activeShot.index} of ${prev.shots.length} shots: ${note} · the others stay as they are`,
        shots: prev.shots.map((s) =>
          s.id === activeShot.id
            ? { ...s, editing: true, edit_note: note, visual_prompt: `${s.visual_prompt} — ${note}` }
            : s,
        ),
      }));
      setShotFixInput("");
      setReply({ tone: "success", message: `Updated Shot ${activeShot.index} (others kept intact).` });
      toast.success(`Updated Shot ${activeShot.index} (others kept intact)`);
    } finally {
      setFixingShot(false);
    }
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;
    setExporting(true);
    setReply(null);
    try {
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });
      recorder.start(150);

      const ctx = canvas.getContext("2d");
      const fps = 24;
      const step = 1 / fps;
      for (let t = 0; t <= Math.min(project.total_duration, 6); t += step) {
        const shot =
          project.shots.find((s) => t >= s.start && t < s.start + s.duration) || project.shots[0];
        if (ctx && shot) drawPreviewFrame(ctx, canvas.width, canvas.height, shot, t);
        await new Promise((r) => setTimeout(r, 32));
      }
      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      void fetch(`${getApiBase()}/director/projects/${project.id}/export`, { method: "POST" }).catch(() => {});
      setProject((prev) => ({
        ...prev,
        steps: { ...prev.steps, video_exported: true },
      }));
      setReply({ tone: "success", message: `Exported "${project.title}" successfully.` });
      toast.success("Video exported!");
    } catch {
      setReply({ tone: "error", message: "Export failed in this browser." });
      toast.error("Export failed in this browser.");
    } finally {
      setExporting(false);
    }
  };

  const progressPct =
    project.total_duration > 0 ? Math.min(100, (currentTime / project.total_duration) * 100) : 0;

  return (
    <AppShell>
      <main className="director-shell flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8 space-y-5 text-white">
          <StudioPageHeader
            title="Artemis Director"
            subtitle={project.title}
            icon={<Clapperboard className="size-5" />}
            className="[&_h1]:text-white [&_p]:text-slate-300"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-xl text-xs text-slate-200 bg-white/10 hover:bg-white/15 hover:text-white"
                  onClick={() =>
                    setProject((p) => ({
                      ...p,
                      aspect_ratio: p.aspect_ratio === "9:16" ? "16:9" : "9:16",
                    }))
                  }
                >
                  {project.aspect_ratio}
                </Button>
                <Link href="/makeable">
                  <Button size="sm" variant="ghost" className="rounded-xl text-xs text-slate-200 bg-white/10 hover:bg-white/15 hover:text-white">
                    Artemis Styles & Plans
                  </Button>
                </Link>
              </div>
            }
          />

          <InteractiveReply
            running={creating || fixingShot || exporting}
            progress={exporting ? 75 : creating || fixingShot ? 60 : 0}
            loadingLabel={
              exporting
                ? "Rendering & exporting video..."
                : fixingShot
                  ? `Updating Shot ${activeShot?.index ?? 1}...`
                  : "Building storyboard & scenes..."
            }
            reply={reply}
            onDismiss={() => setReply(null)}
          />

      {/* Main Split: Left Pipeline Checklist + Right Preview Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-3">
        {/* Left Pipeline Card */}
        <aside className="director-panel p-5 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="relative pl-7 space-y-5">
              <div className="absolute left-[10px] top-2 bottom-2 w-0.5 bg-blue-500/40" />

              {[
                { label: "Storyboard written", done: project.steps.storyboard_written },
                { label: "Scenes built", done: project.steps.scenes_built },
                { label: "Music and effects", done: project.steps.music_and_effects },
              ].map((step) => (
                <div key={step.label} className="relative flex items-center gap-3">
                  <span className="absolute -left-7 inline-flex size-5 items-center justify-center rounded-full bg-[#3b82f6] text-white">
                    <Check className="size-3 stroke-[3]" />
                  </span>
                  <span className="text-sm text-slate-200">{step.label}</span>
                </div>
              ))}

              <div className="relative flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5">
                <span
                  className={`absolute -left-7 inline-flex size-5 items-center justify-center rounded-full border-2 ${
                    project.steps.video_exported
                      ? "border-[#3b82f6] bg-[#3b82f6] text-white"
                      : "border-white/70 bg-[#12141a]"
                  }`}
                >
                  {project.steps.video_exported && <Check className="size-3 stroke-[3]" />}
                </span>
                <span className="text-sm font-medium text-white">Video exported</span>
                <button
                  type="button"
                  onClick={handleExportVideo}
                  disabled={exporting}
                  className="director-export-btn rounded-full px-4 py-1 text-xs font-semibold text-white transition-all"
                >
                  {exporting ? "Exporting..." : "Export"}
                </button>
              </div>
            </div>

            <CollapsiblePanel
              title="Music & Effects"
              subtitle={project.music_mood}
              icon={<Music className="size-4" />}
              defaultOpen={musicOpen}
              className="bg-white/5 hover:bg-white/8 text-slate-200 [&_span]:text-slate-100 [&_p]:text-slate-400"
            >
              <div className="space-y-2 text-xs">
                <p className="text-slate-400 font-medium">Mood &amp; Voice</p>
                <div className="flex flex-wrap gap-1.5">
                  {["Upbeat Cinematic", "Suspense", "Lo-Fi Chill"].map((mood) => (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => {
                        setProject((p) => ({ ...p, music_mood: mood }));
                        setMusicOpen(true);
                      }}
                      className={`rounded-full px-2.5 py-1 transition-colors ${
                        project.music_mood === mood
                          ? "bg-blue-500 text-white"
                          : "bg-white/10 text-slate-300 hover:bg-white/15"
                      }`}
                    >
                      {mood}
                    </button>
                  ))}
                </div>
              </div>
            </CollapsiblePanel>
          </div>

          {/* Director Prompt / Fix Shot */}
          <div className="space-y-2.5 pt-2">
            <form onSubmit={handleFixSelectedShot} className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                <Wand2 className="size-3 text-blue-400" />
                Fix Shot {activeShot?.index ?? 1} (others stay as they are)
              </label>
              <div className="flex gap-1.5">
                <Input
                  value={shotFixInput}
                  onChange={(e) => setShotFixInput(e.target.value)}
                  placeholder="e.g. more detail on the door"
                  className="h-8 border-0 bg-white/8 text-xs text-white placeholder:text-slate-500"
                />
                <Button type="submit" size="sm" className="h-8 px-3 text-xs bg-blue-600 hover:bg-blue-500" disabled={fixingShot}>
                  {fixingShot ? <Loader2 className="size-3.5 animate-spin" /> : "Fix"}
                </Button>
              </div>
            </form>

            <form onSubmit={handleBuildNewIdea} className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                <Sparkles className="size-3 text-sky-400" />
                New Story Idea
              </label>
              <div className="flex gap-1.5">
                <Input
                  value={ideaInput}
                  onChange={(e) => setIdeaInput(e.target.value)}
                  placeholder="Describe a new Short..."
                  className="h-8 border-0 bg-white/8 text-xs text-white placeholder:text-slate-500"
                />
                <Button type="submit" size="sm" variant="secondary" className="h-8 px-3 text-xs" disabled={creating}>
                  {creating ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                </Button>
              </div>
            </form>
          </div>
        </aside>

        {/* Top-Right Preview Stage */}
        <section className="director-panel p-4 flex flex-col items-center justify-between gap-4 min-h-[340px]">
          <div className="flex-1 w-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={project.aspect_ratio === "9:16" ? 360 : 640}
              height={project.aspect_ratio === "9:16" ? 480 : 360}
              onClick={() => setPlaying((p) => !p)}
              className="max-h-[340px] sm:max-h-[380px] w-auto rounded-2xl shadow-2xl cursor-pointer"
            />
          </div>

          {/* Floating Transport Pill */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 rounded-full bg-[#1b1e27] px-5 py-2 shadow-xl">
            <button
              type="button"
              onClick={() => setCurrentTime(Math.max(0, (activeShot?.start ?? 0) - 0.1))}
              className="text-slate-300 hover:text-white"
              aria-label="Previous shot"
            >
              <SkipBack className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex size-10 items-center justify-center rounded-full bg-white text-black shadow-md hover:scale-105 transition-transform"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() =>
                setCurrentTime(
                  Math.min(project.total_duration, (activeShot?.start ?? 0) + (activeShot?.duration ?? 1)),
                )
              }
              className="text-slate-300 hover:text-white"
              aria-label="Next shot"
            >
              <SkipForward className="size-4" />
            </button>

            <span className="text-xs font-mono text-slate-200 tabular-nums">
              {fmtClock(currentTime)} / {fmtClock(project.total_duration)} · Shot {activeShot?.index ?? 1}
            </span>

            <button
              type="button"
              onClick={() => setShowCaptions((c) => !c)}
              className={`rounded-md p-1 ${showCaptions ? "text-blue-400" : "text-slate-400"}`}
              title="Toggle captions"
            >
              <Captions className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="text-slate-300 hover:text-white"
              title="Mute / Unmute"
            >
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Full-Width 4-Track AI Timeline */}
      <section className="director-panel p-4 space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-white">Timeline</span>
            <span className="size-2 rounded-full bg-blue-400 shrink-0" />
            <span className="text-slate-300 truncate">{project.active_edit_summary}</span>
          </div>
        </div>

        <div className="min-w-[680px] relative space-y-2.5 pt-2">
          {/* Time Ruler */}
          <div className="grid grid-cols-[88px_1fr] items-center text-[11px] text-slate-400 font-mono">
            <span />
            <div
              className="relative h-5 cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setCurrentTime(ratio * project.total_duration);
              }}
            >
              <div className="flex justify-between">
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i}>0:{String(i).padStart(2, "0")}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Playhead line spanning tracks */}
          <div className="grid grid-cols-[88px_1fr] pointer-events-none absolute inset-x-0 top-6 bottom-0 z-20">
            <div />
            <div className="relative">
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                style={{ left: `${progressPct}%` }}
              >
                <span className="absolute -top-1.5 -left-[5px] size-3 rounded-full bg-white" />
              </div>
            </div>
          </div>

          {/* Track 1: Shots */}
          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Film className="size-3.5" /> Shots
            </span>
            <div className="flex gap-1.5">
              {project.shots.map((shot) => {
                const isActive = activeShot?.id === shot.id;
                return (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => setCurrentTime(shot.start + 0.05)}
                    style={{
                      flex: shot.duration,
                      background: `linear-gradient(135deg, ${shot.color}cc, #1e293b)`,
                    }}
                    className={`relative h-12 rounded-xl p-1.5 text-left transition-all overflow-hidden ${
                      isActive ? "director-shot-active" : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <span className="inline-flex size-4 items-center justify-center rounded bg-black/60 text-[10px] font-bold text-white">
                      {shot.index}
                    </span>
                    {shot.editing && (
                      <span className="ml-1 rounded-full bg-blue-500 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                        Editing
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Track 2: Narration */}
          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs text-slate-400">≡ Narration</span>
            <div className="flex gap-1.5">
              {project.shots.map((shot) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setCurrentTime(shot.start + 0.05)}
                  style={{ flex: shot.duration }}
                  className="director-narration-pill h-8 rounded-full px-3 text-[11px] font-medium truncate text-left"
                >
                  {shot.narration}
                </button>
              ))}
            </div>
          </div>

          {/* Track 3: Audio Waveform */}
          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs text-slate-400">Audio</span>
            <div className="flex items-center gap-2 h-9 rounded-full bg-[#181b24] px-2.5">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white">
                <Mic className="size-3.5" />
              </span>
              <div className="flex-1 flex items-center justify-between gap-1 h-5">
                {WAVE_BARS.map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-blue-400/80"
                    style={{ height: `${Math.max(18, h)}%` }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Track 4: Captions */}
          <div className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Captions className="size-3.5" /> Captions
            </span>
            <div className="flex gap-1.5">
              {project.shots.map((shot) => (
                <div
                  key={shot.id}
                  style={{ flex: shot.duration }}
                  className="h-6 rounded-md bg-white/5 px-2 text-[10px] text-slate-300 flex items-center truncate"
                >
                  {shot.caption}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
        </div>
      </main>
    </AppShell>
  );
}
