"use client";

import { useState } from "react";
import { Header } from "@/components/Header";
import { Settings, Save, Check, Key, Folder, Video, Sliders } from "lucide-react";

export default function SettingsPage() {
  const [outputDir, setOutputDir] = useState("D:\\Video-genartor\\output");
  const [fps, setFps] = useState("30");
  const [whisperModel, setWhisperModel] = useState("base");
  const [geminiKey, setGeminiKey] = useState("");
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-dark-900">
      <Header title="Settings" breadcrumb="Settings" />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-4xl mx-auto w-full text-xs">
        {/* Banner */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Studio Engine Configuration</h2>
              <p className="text-gray-400 mt-0.5">
                Manage hardware encoder directories, transcription models, and API integrations.
              </p>
            </div>
          </div>

          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold flex items-center gap-2 transition shadow-lg shadow-emerald-500/20"
          >
            {isSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{isSaved ? "Saved!" : "Save Changes"}</span>
          </button>
        </div>

        {/* Section 1: Output & Directories */}
        <div className="glass-card rounded-2xl border border-white/10 p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-white text-sm border-b border-white/5 pb-2">
            <Folder className="w-4 h-4 text-emerald-400" />
            <span>Storage & Render Paths</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Output Directory (Deliverables)
            </label>
            <input
              type="text"
              value={outputDir}
              onChange={(e) => setOutputDir(e.target.value)}
              className="w-full bg-dark-900 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Video Target Framerate
              </label>
              <select
                value={fps}
                onChange={(e) => setFps(e.target.value)}
                className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              >
                <option value="30">30.0 FPS (Recommended - Smooth CFR)</option>
                <option value="60">60.0 FPS (High-Motion Gameplay)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                CTranslate2 Whisper Model
              </label>
              <select
                value={whisperModel}
                onChange={(e) => setWhisperModel(e.target.value)}
                className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              >
                <option value="tiny.en">tiny.en (Fastest - 140MB RAM)</option>
                <option value="base">base (Balanced - 250MB RAM)</option>
                <option value="small">small (Highest Accuracy - 600MB RAM)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: AI Integrations */}
        <div className="glass-card rounded-2xl border border-white/10 p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-white text-sm border-b border-white/5 pb-2">
            <Key className="w-4 h-4 text-amber-400" />
            <span>AI API Keys & LLM Analysis</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Google Gemini API Key (Optional Deep Hook Analysis)
            </label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIzaSy... (leave blank to use built-in local heuristics)"
              className="w-full bg-dark-900 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
            />
            <p className="text-[10px] text-gray-500">
              When present, Gemini 2.5 Flash performs multi-modal emotional resonance analysis to refine virality scores.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
