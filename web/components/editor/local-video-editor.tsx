"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/app-shell";
import {
  CollapsiblePanel,
  InteractiveReply,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { uploadVideoFile, maxVideoUploadBytes } from "@/lib/video-upload";

type AspectPreset = "original" | "9:16" | "16:9" | "1:1";
type OverlayPosition = "top" | "center" | "bottom";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00.0";
  const mins = Math.floor(sec / 60);
  const secs = (sec % 60).toFixed(1).padStart(4, "0");
  return `${mins}:${secs}`;
}

/**
 * Client-side Local Video Editor allowing instant local file loading,
 * trimming, speed/volume adjustment, text overlay, browser export, and AI pipeline handoff.
 */
export function LocalVideoEditor() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);

  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [aspect, setAspect] = useState<AspectPreset>("original");

  const [overlayText, setOverlayText] = useState("");
  const [overlayPos, setOverlayPos] = useState<OverlayPosition>("bottom");
  const [overlayColor, setOverlayColor] = useState("#ffffff");

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [sendingToAi, setSendingToAi] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const [reply, setReply] = useState<{ tone: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const loadLocalFile = useCallback(
    (picked: File) => {
      if (!picked.type.startsWith("video/") && !/\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(picked.name)) {
        toast.error("Please select a valid video file (.mp4, .mov, .webm, .mkv).");
        return;
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      const url = URL.createObjectURL(picked);
      setFile(picked);
      setObjectUrl(url);
      setPlaying(false);
      setCurrentTime(0);
      setTrimStart(0);
      setTrimEnd(0);
      toast.success(`Loaded "${picked.name}" locally`);
    },
    [objectUrl],
  );

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) ? v.duration : 0;
    setDuration(dur);
    setTrimStart(0);
    setTrimEnd(dur);
    v.playbackRate = speed;
    v.volume = muted ? 0 : volume;
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    if (trimEnd > 0 && v.currentTime >= trimEnd) {
      v.pause();
      v.currentTime = trimStart;
      setPlaying(false);
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < trimStart || (trimEnd > 0 && v.currentTime >= trimEnd)) {
        v.currentTime = trimStart;
      }
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const seekTo = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    const clamped = Math.max(0, Math.min(duration || 0, t));
    v.currentTime = clamped;
    setCurrentTime(clamped);
  };

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const handleExportLocal = async () => {
    const v = videoRef.current;
    if (!v || !file || duration <= 0) return;

    setExporting(true);
    setExportProgress(0);
    const wasPlaying = !v.paused;
    if (wasPlaying) v.pause();

    try {
      const srcW = v.videoWidth || 1280;
      const srcH = v.videoHeight || 720;
      let outW = srcW;
      let outH = srcH;
      if (aspect === "9:16") {
        outW = 720;
        outH = 1280;
      } else if (aspect === "16:9") {
        outW = 1280;
        outH = 720;
      } else if (aspect === "1:1") {
        outW = 720;
        outH = 720;
      }

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      const canvasStream = canvas.captureStream(30);
      const videoStream = (v as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
      if (videoStream) {
        videoStream.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
      }

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";
      const recorder = new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 4_000_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const start = Math.max(0, trimStart);
      const end = Math.max(start + 0.1, trimEnd || duration);
      const totalSpan = end - start;

      v.currentTime = start;
      v.playbackRate = speed;
      await new Promise<void>((res) => {
        v.onseeked = () => res();
      });

      let rafId = 0;
      const drawFrame = () => {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, outW, outH);

        const scale = Math.max(outW / srcW, outH / srcH);
        const dw = srcW * scale;
        const dh = srcH * scale;
        ctx.drawImage(v, (outW - dw) / 2, (outH - dh) / 2, dw, dh);

        if (overlayText.trim()) {
          ctx.save();
          const fontSize = Math.round(outH * 0.045);
          ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(0,0,0,0.55)";
          const y = overlayPos === "top" ? outH * 0.14 : overlayPos === "center" ? outH * 0.52 : outH * 0.86;
          const metrics = ctx.measureText(overlayText.trim());
          ctx.fillRect(outW / 2 - metrics.width / 2 - 18, y - fontSize, metrics.width + 36, fontSize * 1.4);
          ctx.fillStyle = overlayColor;
          ctx.fillText(overlayText.trim(), outW / 2, y);
          ctx.restore();
        }

        const pct = Math.min(99, Math.round(((v.currentTime - start) / totalSpan) * 100));
        setExportProgress(Math.max(0, pct));

        if (!v.paused && v.currentTime < end) {
          rafId = requestAnimationFrame(drawFrame);
        }
      };

      const stopped = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          cancelAnimationFrame(rafId);
          resolve(new Blob(chunks, { type: "video/webm" }));
        };
      });

      recorder.start(200);
      await v.play();
      rafId = requestAnimationFrame(drawFrame);

      await new Promise<void>((resolve) => {
        const check = () => {
          if (v.currentTime >= end || v.ended || v.paused) {
            v.pause();
            resolve();
          } else {
            setTimeout(check, 60);
          }
        };
        check();
      });

      recorder.stop();
      const blob = await stopped;
      setExportProgress(100);

      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      const baseName = file.name.replace(/\.[^.]+$/, "");
      a.download = `${baseName}-edited.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
      setReply({ tone: "success", message: `Exported "${baseName}-edited.webm" successfully.` });
      toast.success("Edited video exported!");
    } catch (err: any) {
      const msg = err?.message || "Failed to export local video.";
      setReply({ tone: "error", message: msg });
      toast.error(msg);
    } finally {
      setExporting(false);
    }
  };

  const handleSendToAiPipeline = async () => {
    if (!file || sendingToAi) return;
    setSendingToAi(true);
    setReply(null);
    setAiStatus("Uploading video to AI Studio...");
    try {
      const uploadedPath = await uploadVideoFile(file, maxVideoUploadBytes(), (pct) => {
        setAiStatus(`Uploading to backend (${pct}%)...`);
      });
      setAiStatus("Creating AI clipping task...");
      const res = await fetch("/api/tasks/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_url: uploadedPath,
          file_path: uploadedPath,
          workflow: "highlights",
          add_subtitles: true,
          hook_text: overlayText.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail || data?.error || `Task creation failed (${res.status})`);
      }
      const data = await res.json();
      const taskId = data?.id || data?.task_id;
      toast.success("Uploaded to AI Studio! Opening task...");
      if (taskId) router.push(`/tasks/${taskId}`);
      else router.push("/library");
    } catch (err: any) {
      const msg = err?.message || "Could not send video to AI Studio backend.";
      setReply({ tone: "error", message: msg });
      toast.error(msg);
    } finally {
      setSendingToAi(false);
      setAiStatus("");
    }
  };

  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8 space-y-6">
          <StudioPageHeader
            title="Timeline Editor"
            subtitle={
              file
                ? `${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`
                : "Upload any local video to trim, crop, overlay text, and export."
            }
            icon={<Scissors className="size-5" />}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*,.mp4,.mov,.webm,.mkv"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) loadLocalFile(picked);
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-xl border-0 bg-muted/50 hover:bg-muted"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="size-4 mr-1.5" />
                  {file ? "Replace Video" : "Upload Video"}
                </Button>
                {file && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="rounded-xl border-0 bg-muted/50 hover:bg-muted"
                      onClick={handleSendToAiPipeline}
                      disabled={sendingToAi || exporting}
                    >
                      {sendingToAi ? <Loader2 className="size-4 mr-1.5 animate-spin" /> : <Sparkles className="size-4 mr-1.5" />}
                      {sendingToAi ? aiStatus || "Sending..." : "Send to AI Pipeline"}
                    </Button>
                    <Button size="sm" className="rounded-xl" onClick={handleExportLocal} disabled={exporting || sendingToAi}>
                      {exporting ? <Loader2 className="size-4 mr-1.5 animate-spin" /> : <Download className="size-4 mr-1.5" />}
                      {exporting ? `Exporting ${exportProgress}%` : "Export Video"}
                    </Button>
                  </>
                )}
              </div>
            }
          />

          <InteractiveReply
            running={exporting || sendingToAi}
            progress={exporting ? exportProgress : sendingToAi ? 55 : 0}
            loadingLabel={exporting ? `Exporting edited video (${exportProgress}%)...` : aiStatus || "Sending to AI Studio..."}
            reply={reply}
            onDismiss={() => setReply(null)}
          />

          {!file || !objectUrl ? (
            <StudioSurface className="py-14">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) loadLocalFile(dropped);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`mx-auto max-w-xl rounded-2xl p-10 text-center cursor-pointer transition-colors ${
                  dragging ? "bg-primary/10" : "bg-background/50 hover:bg-background/80"
                }`}
              >
                <div className="mx-auto mb-4 size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                  <Film className="size-7" />
                </div>
                <h2 className="text-lg font-semibold mb-1">Drop a local video here to edit</h2>
                <p className="text-sm text-muted-foreground mb-5">
                  Instant browser preview &amp; editing (MP4, MOV, WebM, MKV) — no upload wait required.
                </p>
                <Button type="button" className="rounded-xl">
                  <Upload className="size-4 mr-2" />
                  Choose Video File
                </Button>
              </div>
            </StudioSurface>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start">
              <div className="flex flex-col gap-4">
                <StudioSurface className="p-3 bg-zinc-950/95 min-h-[320px] flex items-center justify-center">
                  <div
                    className="relative flex items-center justify-center overflow-hidden bg-black rounded-xl"
                    style={{
                      aspectRatio:
                        aspect === "9:16" ? "9 / 16" : aspect === "16:9" ? "16 / 9" : aspect === "1:1" ? "1 / 1" : undefined,
                      maxHeight: "60vh",
                      width: aspect === "original" ? "100%" : undefined,
                      height: aspect === "9:16" ? "60vh" : undefined,
                    }}
                  >
                    <video
                      ref={videoRef}
                      src={objectUrl}
                      onLoadedMetadata={handleLoadedMetadata}
                      onTimeUpdate={handleTimeUpdate}
                      onEnded={() => setPlaying(false)}
                      onClick={togglePlay}
                      className="w-full h-full object-cover cursor-pointer"
                      playsInline
                    />
                    {overlayText.trim() && (
                      <div
                        className={`pointer-events-none absolute inset-x-4 flex justify-center ${
                          overlayPos === "top" ? "top-6" : overlayPos === "center" ? "top-1/2 -translate-y-1/2" : "bottom-6"
                        }`}
                      >
                        <span
                          className="px-3 py-1 rounded-md bg-black/60 font-bold text-lg shadow-lg text-center"
                          style={{ color: overlayColor }}
                        >
                          {overlayText}
                        </span>
                      </div>
                    )}
                  </div>
                </StudioSurface>

                <StudioSurface className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" className="rounded-xl" onClick={togglePlay}>
                        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </Button>
                      <span className="text-xs font-mono text-muted-foreground tabular-nums">
                        {formatTime(currentTime)} / {formatTime(duration)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="rounded-xl border-0 bg-background/60 text-xs"
                        onClick={() => setTrimStart(Math.min(currentTime, Math.max(0, trimEnd - 0.2)))}
                      >
                        Set In ({formatTime(trimStart)})
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="rounded-xl border-0 bg-background/60 text-xs"
                        onClick={() => setTrimEnd(Math.max(currentTime, Math.min(duration, trimStart + 0.2)))}
                      >
                        Set Out ({formatTime(trimEnd)})
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-xl"
                        onClick={() => {
                          setTrimStart(0);
                          setTrimEnd(duration);
                        }}
                        title="Reset trim"
                      >
                        <RotateCcw className="size-4" />
                      </Button>
                    </div>
                  </div>

                  <Slider
                    value={[currentTime]}
                    min={0}
                    max={Math.max(0.1, duration)}
                    step={0.05}
                    onValueChange={([val]) => seekTo(val)}
                  />
                </StudioSurface>
              </div>

              <div className="space-y-4">
                <StudioSurface className="space-y-5">
                  <div className="space-y-2">
                    <Label className="text-xs uppercase tracking-wider text-muted-foreground">Aspect Ratio</Label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(["original", "9:16", "16:9", "1:1"] as AspectPreset[]).map((preset) => (
                        <Button
                          key={preset}
                          size="sm"
                          variant={aspect === preset ? "default" : "secondary"}
                          onClick={() => setAspect(preset)}
                          className="rounded-xl text-xs border-0"
                        >
                          {preset === "original" ? "Orig" : preset}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                      Playback Speed ({speed}x)
                    </Label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[0.5, 0.75, 1, 1.25, 1.5].map((s) => (
                        <Button
                          key={s}
                          size="sm"
                          variant={speed === s ? "default" : "secondary"}
                          onClick={() => setSpeed(s)}
                          className="rounded-xl text-xs border-0"
                        >
                          {s}x
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs uppercase tracking-wider text-muted-foreground">Volume</Label>
                      <Button size="icon" variant="ghost" className="size-7" onClick={() => setMuted((m) => !m)}>
                        {muted || volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                      </Button>
                    </div>
                    <Slider
                      value={[muted ? 0 : Math.round(volume * 100)]}
                      min={0}
                      max={100}
                      step={1}
                      onValueChange={([v]) => {
                        setMuted(false);
                        setVolume(v / 100);
                      }}
                    />
                  </div>
                </StudioSurface>

                <CollapsiblePanel
                  title="Text & Caption Overlay"
                  subtitle={overlayText.trim() ? `Active: "${overlayText}"` : "Add title or hook text"}
                  icon={<Type className="size-4" />}
                  defaultOpen
                >
                  <div className="space-y-3">
                    <Input
                      value={overlayText}
                      onChange={(e) => setOverlayText(e.target.value)}
                      placeholder="Add title or hook text..."
                      className="rounded-xl border-0 bg-background/70"
                    />
                    <div className="flex items-center gap-2">
                      {(["top", "center", "bottom"] as OverlayPosition[]).map((pos) => (
                        <Button
                          key={pos}
                          size="sm"
                          variant={overlayPos === pos ? "default" : "secondary"}
                          onClick={() => setOverlayPos(pos)}
                          className="flex-1 capitalize text-xs rounded-xl border-0"
                        >
                          {pos}
                        </Button>
                      ))}
                      <input
                        type="color"
                        value={overlayColor}
                        onChange={(e) => setOverlayColor(e.target.value)}
                        className="h-8 w-9 rounded-lg border-0 bg-transparent cursor-pointer"
                        title="Text color"
                      />
                    </div>
                  </div>
                </CollapsiblePanel>
              </div>
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
