"use client";

import { useState, useRef } from "react";
import { uploadMedia, startPipeline } from "@/lib/api";
import {
  Link as LinkIcon,
  Upload,
  Play,
  Gamepad2,
  Users,
  Sparkles,
  Loader2,
  Lock,
} from "lucide-react";

function YoutubeIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

export function IngestCard({ onPipelineStarted }: { onPipelineStarted: () => void }) {
  const [urlInput, setUrlInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeMode, setActiveMode] = useState<"viral_shorts" | "split_gameplay" | "podcast">("viral_shorts");
  const [gameplayTheme, setGameplayTheme] = useState("minecraft");
  const [selectedStyle, setSelectedStyle] = useState("hormozi");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formatSize = (bytes: number) => {
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.size > 3 * 1024 * 1024 * 1024) {
        setErrorMsg(`File exceeds 3GB limit (${formatSize(file.size)}). Please select a smaller file.`);
        return;
      }
      setSelectedFile(file);
      setErrorMsg(null);
    }
  };

  const handleLaunch = async () => {
    if (!urlInput.trim() && !selectedFile) {
      setErrorMsg("Please paste a video link or choose a local file first.");
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    setStatusMsg(selectedFile ? "Uploading local media to pipeline..." : "Initializing pipeline...");
    try {
      let inputSource = urlInput.trim();
      if (selectedFile) {
        const uploadRes = await uploadMedia(selectedFile);
        inputSource = uploadRes.path;
      }

      setStatusMsg("Launching production pipeline...");
      const isShorts = activeMode === "viral_shorts";
      await startPipeline({
        input_source: inputSource,
        style: selectedStyle,
        reframe_mode: activeMode === "split_gameplay" ? "split_gameplay" : "face_track",
        gameplay_theme: gameplayTheme,
        extract_shorts: isShorts,
      });

      setUrlInput("");
      setSelectedFile(null);
      onPipelineStarted();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to start pipeline");
    } finally {
      setIsSubmitting(false);
      setStatusMsg(null);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-6 border border-white/10 space-y-5">
      {/* Dynamic Error Banner */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold">Error:</span>
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-red-400 hover:text-white text-base font-bold px-1"
          >
            ×
          </button>
        </div>
      )}
      {/* 1. YouTube Quick Connect Box (Reference 3) */}
      <div className="p-3.5 rounded-xl bg-dark-900/80 border border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-600/20 text-red-500 flex items-center justify-center">
            <YoutubeIcon className="w-4 h-4 fill-red-500" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>Connect your YouTube channel to import videos in one click</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-mono">+10 min bonus</span>
            </div>
            <div className="text-[10px] text-gray-500 mt-0.5">Auto-fetches latest uploads with full timestamp markers</div>
          </div>
        </div>
        <button className="px-3 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-gray-200 text-xs font-bold border border-white/10 transition">
          Connect
        </button>
      </div>

      {/* 2. Omni-Link Input Bar */}
      <div className="space-y-2">
        <div className="relative flex items-center">
          <div className="absolute left-4 text-cyan-400 font-mono text-base font-bold">♾</div>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste a YouTube, Twitch, Drive, Dropbox or video link"
            className="w-full bg-dark-900/90 border border-white/10 rounded-xl pl-10 pr-4 py-3.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500/80 transition"
          />
        </div>
        <div className="flex items-center gap-1.5 px-2 text-[11px] text-amber-400/90 font-medium">
          <Lock className="w-3 h-3" />
          <span>Local Intel Iris Xe Hardware active. Unlimited clips &bull; Zero subscription fees.</span>
        </div>
      </div>

      {/* 3. Action Button (Reference 3) */}
      <button
        onClick={handleLaunch}
        disabled={isSubmitting}
        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition disabled:opacity-50"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{statusMsg || "Streaming to Intel QSV Pipeline..."}</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Generate Clips</span>
          </>
        )}
      </button>

      {/* 4. Bottom Upload and Supported Logos Row */}
      <div className="flex items-center justify-between pt-1 text-xs">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 text-gray-400 hover:text-white transition"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="font-bold">
            {selectedFile ? `${selectedFile.name} (${formatSize(selectedFile.size)})` : "Upload file"}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 text-[9px] font-mono">MAX 3GB</span>
        </button>
        <input ref={fileInputRef} type="file" accept="video/*" onChange={handleFileChange} className="hidden" />

        <div className="text-[11px] text-gray-500 font-mono flex items-center gap-1.5">
          <span>Works with YouTube &bull; Twitch &bull; Drive &bull; + .mp4/.mov links</span>
        </div>
      </div>

      {/* 5. Retention Strategy Radio Cards */}
      <div className="space-y-2 pt-2 border-t border-white/5">
        <div className="grid grid-cols-3 gap-3">
          <div
            onClick={() => setActiveMode("viral_shorts")}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              activeMode === "viral_shorts"
                ? "bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/30"
                : "bg-dark-900/60 border-white/5 hover:border-white/20"
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-400 mb-1" />
            <div className="text-xs font-bold text-white">Viral Shorts</div>
            <div className="text-[10px] text-gray-400 mt-0.5">9:16 vertical reframe with retention scoring.</div>
          </div>

          <div
            onClick={() => setActiveMode("split_gameplay")}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              activeMode === "split_gameplay"
                ? "bg-cyan-500/15 border-cyan-500 ring-1 ring-cyan-500/30"
                : "bg-dark-900/60 border-white/5 hover:border-white/20"
            }`}
          >
            <Gamepad2 className="w-4 h-4 text-cyan-400 mb-1" />
            <div className="text-xs font-bold text-white">Gameplay Split</div>
            <div className="text-[10px] text-gray-400 mt-0.5">Speaker top + Minecraft parkour bottom.</div>
          </div>

          <div
            onClick={() => setActiveMode("podcast")}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              activeMode === "podcast"
                ? "bg-amber-500/15 border-amber-500 ring-1 ring-amber-500/30"
                : "bg-dark-900/60 border-white/5 hover:border-white/20"
            }`}
          >
            <Users className="w-4 h-4 text-amber-400 mb-1" />
            <div className="text-xs font-bold text-white">Podcast Dual</div>
            <div className="text-[10px] text-gray-400 mt-0.5">Stacked 1080x960 face-tracking layout.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
