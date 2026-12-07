"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Download,
  FlipHorizontal,
  Grid3X3,
  Mic,
  MicOff,
  Play,
  Square,
  Timer,
  Trash2,
  Upload,
  Zap,
  ZapOff,
  FileText,
} from "lucide-react";

type AspectPreset = "9:16" | "16:9" | "1:1";

interface RecordedTake {
  id: string;
  url: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  createdAt: string;
  uploadedPath?: string;
}

interface TrackCapabilities {
  zoomMin?: number;
  zoomMax?: number;
  torch?: boolean;
}

const API_BASE = process.env.NEXT_PUBLIC_LOCAL_API_URL || "http://localhost:8000";

function pickSupportedMimeType(): string {
  const candidates = [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

export function IPhoneCameraStudio() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [caps, setCaps] = useState<TrackCapabilities>({});
  const [zoom, setZoom] = useState<number>(1);
  const [torchOn, setTorchOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [aspect, setAspect] = useState<AspectPreset>("9:16");
  const [countdownSec, setCountdownSec] = useState<0 | 3 | 10>(0);
  const [activeCountdown, setActiveCountdown] = useState<number | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const [takes, setTakes] = useState<RecordedTake[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  // Teleprompter
  const [showPrompter, setShowPrompter] = useState(false);
  const [prompterText, setPrompterText] = useState(
    "Hook: Stop scrolling — here is the exact workflow I use to film, edit, and ship 10x faster.\n\nPoint 1: Frame your shot in 9:16 with clean lighting.\n\nPoint 2: Let local AI handle dead-air cuts and captions."
  );
  const [prompterRunning, setPrompterRunning] = useState(false);
  const [prompterSpeed, setPrompterSpeed] = useState(28);
  const prompterBoxRef = useRef<HTMLDivElement | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (deviceId?: string) => {
      setCameraError(null);
      stopStream();
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera API (getUserMedia) is not supported in this browser.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
            : { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: !muted,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.getCapabilities === "function") {
          const rawCaps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
            zoom?: { min: number; max: number };
            torch?: boolean;
          };
          setCaps({
            zoomMin: rawCaps.zoom?.min,
            zoomMax: rawCaps.zoom?.max,
            torch: Boolean(rawCaps.torch),
          });
        } else {
          setCaps({});
        }
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        setDevices(allDevices.filter((d) => d.kind === "videoinput"));
      } catch (err) {
        setCameraError(err instanceof Error ? err.message : "Failed to access camera");
      }
    },
    [muted, stopStream]
  );

  useEffect(() => {
    void startCamera(selectedDeviceId || undefined);
    return () => {
      stopStream();
      if (timerIntervalRef.current) window.clearInterval(timerIntervalRef.current);
    };
  }, [selectedDeviceId, startCamera, stopStream]);

  // Apply hardware zoom if supported
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || caps.zoomMin === undefined || caps.zoomMax === undefined) return;
    const clamped = Math.min(caps.zoomMax, Math.max(caps.zoomMin, zoom));
    void track.applyConstraints({ advanced: [{ zoom: clamped } as MediaTrackConstraintSet] }).catch(() => {});
  }, [zoom, caps.zoomMin, caps.zoomMax]);

  // Teleprompter auto-scroll
  useEffect(() => {
    if (!prompterRunning || !prompterBoxRef.current) return;
    const id = window.setInterval(() => {
      if (prompterBoxRef.current) {
        prompterBoxRef.current.scrollTop += 1;
      }
    }, Math.max(12, Math.round(1000 / prompterSpeed)));
    return () => window.clearInterval(id);
  }, [prompterRunning, prompterSpeed]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !caps.torch) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      // Hardware rejected torch constraint
    }
  };

  const beginRecording = useCallback(() => {
    if (!streamRef.current) return;
    const mimeType = pickSupportedMimeType();
    chunksRef.current = [];
    const recorder = mimeType
      ? new MediaRecorder(streamRef.current, { mimeType })
      : new MediaRecorder(streamRef.current);

    const startedAt = Date.now();
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const finalType = recorder.mimeType || mimeType || "video/webm";
      const blob = new Blob(chunksRef.current, { type: finalType });
      const url = URL.createObjectURL(blob);
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      setTakes((prev) => [
        {
          id: `${Date.now()}`,
          url,
          blob,
          mimeType: finalType,
          durationSec,
          createdAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      setIsRecording(false);
      setRecordElapsed(0);
      if (timerIntervalRef.current) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setIsRecording(true);
    setRecordElapsed(0);
    timerIntervalRef.current = window.setInterval(() => {
      setRecordElapsed((s) => s + 1);
    }, 1000);
  }, []);

  const handleShutter = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      return;
    }
    if (countdownSec === 0) {
      beginRecording();
      return;
    }
    setActiveCountdown(countdownSec);
    let remaining = countdownSec;
    const id = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(id);
        setActiveCountdown(null);
        beginRecording();
      } else {
        setActiveCountdown(remaining);
      }
    }, 1000);
  };

  const uploadTakeToStudio = async (take: RecordedTake) => {
    setUploadingId(take.id);
    try {
      const ext = take.mimeType.includes("mp4") ? "mp4" : "webm";
      const form = new FormData();
      form.append("file", take.blob, `camera-take-${take.id}.${ext}`);
      const res = await fetch(`${API_BASE}/api/upload`, { method: "POST", body: form });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { video_path?: string; path?: string; filename?: string };
      setTakes((prev) =>
        prev.map((t) =>
          t.id === take.id ? { ...t, uploadedPath: data.video_path || data.path || data.filename || "Uploaded" } : t
        )
      );
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : "Upload failed (is local backend running?)");
    } finally {
      setUploadingId(null);
    }
  };

  const aspectClass =
    aspect === "9:16" ? "aspect-[9/16] max-h-[72vh]" : aspect === "1:1" ? "aspect-square max-h-[72vh]" : "aspect-video w-full";
  const digitalScale = caps.zoomMax === undefined ? zoom : 1;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      {/* Main Viewfinder */}
      <div className="flex flex-col items-center justify-center rounded-3xl border border-border/60 bg-black/95 p-4 text-white">
        {/* Top Bar */}
        <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            {(["9:16", "16:9", "1:1"] as AspectPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAspect(preset)}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  aspect === preset ? "bg-amber-400 text-black" : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Rule of thirds grid"
              className={`rounded-full p-2 ${showGrid ? "bg-amber-400/20 text-amber-300" : "bg-white/10 text-white/70"}`}
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMirrored((m) => !m)}
              title="Mirror preview"
              className={`rounded-full p-2 ${mirrored ? "bg-amber-400/20 text-amber-300" : "bg-white/10 text-white/70"}`}
            >
              <FlipHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title="Toggle microphone"
              className={`rounded-full p-2 ${!muted ? "bg-white/10 text-white" : "bg-red-500/30 text-red-300"}`}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCountdownSec((c) => (c === 0 ? 3 : c === 3 ? 10 : 0))}
              title="Countdown timer"
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 text-xs"
            >
              <Timer className="h-3.5 w-3.5" />
              {countdownSec === 0 ? "Off" : `${countdownSec}s`}
            </button>
            {caps.torch && (
              <button
                type="button"
                onClick={() => void toggleTorch()}
                title="Flash / Torch"
                className={`rounded-full p-2 ${torchOn ? "bg-amber-400 text-black" : "bg-white/10 text-white/70"}`}
              >
                {torchOn ? <Zap className="h-4 w-4" /> : <ZapOff className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPrompter((p) => !p)}
              title="Teleprompter"
              className={`rounded-full p-2 ${showPrompter ? "bg-amber-400 text-black" : "bg-white/10 text-white/70"}`}
            >
              <FileText className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Camera Frame */}
        <div className={`relative overflow-hidden rounded-2xl bg-zinc-900 ${aspectClass} flex items-center justify-center`}>
          {cameraError ? (
            <div className="p-6 text-center text-xs text-red-300 space-y-2">
              <Camera className="mx-auto h-8 w-8 opacity-70" />
              <p className="font-medium">{cameraError}</p>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                transform: `${mirrored ? "scaleX(-1)" : ""} scale(${digitalScale})`.trim(),
              }}
              className="h-full w-full object-cover transition-transform duration-150"
            />
          )}

          {/* Rule of Thirds */}
          {showGrid && !cameraError && (
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/15" />
              ))}
            </div>
          )}

          {/* Teleprompter Overlay */}
          {showPrompter && (
            <div
              ref={prompterBoxRef}
              className="absolute inset-x-4 top-4 max-h-40 overflow-y-auto rounded-xl bg-black/65 p-3 text-center text-sm leading-relaxed text-white backdrop-blur-sm"
            >
              <p className="whitespace-pre-wrap">{prompterText}</p>
            </div>
          )}

          {/* Recording Pill */}
          {isRecording && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
              REC {Math.floor(recordElapsed / 60)}:{String(recordElapsed % 60).padStart(2, "0")}
            </div>
          )}

          {/* Countdown Overlay */}
          {activeCountdown !== null && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-6xl font-bold text-amber-400">
              {activeCountdown}
            </div>
          )}

          {/* iPhone-style Zoom Pill */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 backdrop-blur-md">
            {[0.5, 1, 2, 3].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`h-7 min-w-7 rounded-full px-2 text-[11px] font-semibold transition ${
                  zoom === z ? "bg-amber-400 text-black" : "text-white/80 hover:text-white"
                }`}
              >
                {z}×
              </button>
            ))}
          </div>
        </div>

        {/* Shutter & Device Selector */}
        <div className="mt-4 flex w-full items-center justify-between gap-4">
          <select
            value={selectedDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
            className="max-w-[180px] truncate rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="" className="text-black">Default Camera</option>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId} className="text-black">
                {d.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleShutter}
            disabled={Boolean(cameraError)}
            aria-label={isRecording ? "Stop recording" : "Start recording"}
            className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white p-1 transition active:scale-95 disabled:opacity-40"
          >
            {isRecording ? (
              <Square className="h-6 w-6 fill-red-500 text-red-500" />
            ) : (
              <span className="h-full w-full rounded-full bg-red-500" />
            )}
          </button>

          <div className="text-right text-[11px] text-white/60 min-w-[120px]">
            {caps.zoomMax !== undefined ? "Hardware Zoom" : "Digital Crop"}
          </div>
        </div>
      </div>

      {/* Right Sidebar: Teleprompter Editor & Recorded Takes */}
      <div className="space-y-4">
        {showPrompter && (
          <div className="rounded-2xl border border-border/60 bg-card/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Teleprompter</h3>
              <button
                type="button"
                onClick={() => setPrompterRunning((r) => !r)}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
              >
                <Play className="h-3 w-3" />
                {prompterRunning ? "Pause" : "Scroll"}
              </button>
            </div>
            <textarea
              value={prompterText}
              onChange={(e) => setPrompterText(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-border/60 bg-background p-2 text-xs"
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Speed</span>
              <input
                type="range"
                min={10}
                max={60}
                value={prompterSpeed}
                onChange={(e) => setPrompterSpeed(Number(e.target.value))}
              />
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border/60 bg-card/60 p-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Recorded Takes ({takes.length})
          </h3>
          {takes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Hit the red shutter button to record a real take.
            </p>
          ) : (
            <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
              {takes.map((take) => (
                <div key={take.id} className="rounded-xl border border-border/50 bg-background/60 p-2.5 space-y-2">
                  <video src={take.url} controls className="w-full rounded-lg bg-black max-h-40" />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{take.createdAt} · {take.durationSec}s</span>
                    {take.uploadedPath && <span className="text-emerald-400">Saved to Studio</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={take.url}
                      download={`take-${take.id}.${take.mimeType.includes("mp4") ? "mp4" : "webm"}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-border/60 py-1 text-xs hover:bg-muted/50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                    <button
                      type="button"
                      onClick={() => void uploadTakeToStudio(take)}
                      disabled={uploadingId === take.id}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingId === take.id ? "Saving..." : "To Studio"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(take.url);
                        setTakes((prev) => prev.filter((t) => t.id !== take.id));
                      }}
                      className="rounded-lg border border-border/60 p-1.5 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
