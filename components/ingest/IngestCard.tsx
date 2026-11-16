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
  CheckCircle2,
  Loader2,
} from "lucide-react";

export function IngestCard({ onPipelineStarted }: { onPipelineStarted: () => void }) {
  const [urlInput, setUrlInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeMode, setActiveMode] = useState<"viral_shorts" | "split_gameplay" | "podcast">("viral_shorts");
  const [gameplayTheme, setGameplayTheme] = useState("minecraft");
  const [selectedStyle, setSelectedStyle] = useState("hormozi");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleLaunch = async () => {
    if (!urlInput.trim() && !selectedFile) {
      alert("Please paste a video link or choose a local file!");
      return;
    }

    setIsSubmitting(true);
    try {
      let inputSource = urlInput.trim();
      if (selectedFile) {
        const uploadRes = await uploadMedia(selectedFile);
        inputSource = uploadRes.path;
      }

      await startPipeline({
        input_source: inputSource,
        style: selectedStyle,
        reframe_mode: activeMode === "split_gameplay" ? "split_gameplay" : "face_track",
        gameplay_theme: gameplayTheme,
        extract_shorts: true,
      });

      setUrlInput("");
      setSelectedFile(null);
      onPipelineStarted();
    } catch (err: any) {
      alert("Failed to start pipeline: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-6 border border-white/10 space-y-5">
      {/* Top URL Input Box */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-gray-300">
          <span className="flex items-center gap-2">
            <LinkIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Paste Video Link</span>
          </span>
          <span className="text-[11px] text-gray-400 font-normal">YouTube, Twitch, Google Drive, Loom, Dropbox</span>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or direct MP4 link"
              className="w-full bg-dark-900/90 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500/80 transition"
            />
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-3 rounded-xl bg-dark-800 hover:bg-dark-700 border border-white/10 text-xs font-bold text-gray-300 flex items-center gap-2 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{selectedFile ? selectedFile.name.substring(0, 16) + "..." : "Upload File"}</span>
          </button>
          <input ref={fileInputRef} type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
        </div>
      </div>

      {/* Retention Strategy Radio Cards */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-gray-400">
          Retention Format (ScaleReach Architecture)
        </label>
        <div className="grid grid-cols-3 gap-3">
          <div
            onClick={() => setActiveMode("viral_shorts")}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeMode === "viral_shorts"
                ? "bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/30"
                : "bg-dark-900/60 border-white/5 hover:border-white/20"
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-400 mb-1.5" />
            <div className="text-xs font-bold text-white">Viral Shorts (AI Hook)</div>
            <div className="text-[10px] text-gray-400 mt-0.5">BlazeFace 9:16 vertical reframe with retention scoring.</div>
          </div>

          <div
            onClick={() => setActiveMode("split_gameplay")}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeMode === "split_gameplay"
                ? "bg-cyan-500/15 border-cyan-500 ring-1 ring-cyan-500/30"
                : "bg-dark-900/60 border-white/5 hover:border-white/20"
            }`}
          >
            <Gamepad2 className="w-4 h-4 text-cyan-400 mb-1.5" />
            <div className="text-xs font-bold text-white">Gameplay Split-Screen</div>
            <div className="text-[10px] text-gray-400 mt-0.5">Speaker top + Minecraft / Subway kinetic loop bottom.</div>
          </div>

          <div
            onClick={() => setActiveMode("podcast")}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeMode === "podcast"
                ? "bg-amber-500/15 border-amber-500 ring-1 ring-amber-500/30"
                : "bg-dark-900/60 border-white/5 hover:border-white/20"
            }`}
          >
            <Users className="w-4 h-4 text-amber-400 mb-1.5" />
            <div className="text-xs font-bold text-white">Podcast Two-Speaker</div>
            <div className="text-[10px] text-gray-400 mt-0.5">Dual stacked 1080x960 face-tracking layout.</div>
          </div>
        </div>

        {activeMode === "split_gameplay" && (
          <div className="mt-2 p-3 rounded-xl bg-dark-900/80 border border-white/5 flex items-center justify-between text-xs">
            <span className="font-bold text-gray-300">Bottom Gameplay Loop:</span>
            <select
              value={gameplayTheme}
              onChange={(e) => setGameplayTheme(e.target.value)}
              className="bg-dark-800 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
            >
              <option value="minecraft">Minecraft Parkour (Procedural)</option>
              <option value="subway">Subway Surfers Loop</option>
              <option value="asmr">Kinetic ASMR Color Waves</option>
            </select>
          </div>
        )}
      </div>

      {/* Launch CTA */}
      <button
        onClick={handleLaunch}
        disabled={isSubmitting}
        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition disabled:opacity-50"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Streaming to Intel QSV Pipeline...</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5 fill-black" />
            <span>Launch AI Studio Production</span>
          </>
        )}
      </button>
    </div>
  );
}
