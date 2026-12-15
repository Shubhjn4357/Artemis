"use client";

import React, { useEffect, useState } from "react";
import { Clapperboard, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { backendFetch } from "@/lib/backend-url-client";
import { CppStyleSummary } from "@/lib/cpp-styles-types";
import {
  CaptionStyleItem,
  ChatMessageItem,
  VideoProjectItem,
  VideoVersionItem,
  VoiceOption,
} from "@/lib/video-studio-types";
import { CreateStoryboardPanel } from "./create-storyboard-panel";

interface CreatePromptTabProps {
  open: boolean;
  selectedStyle: CppStyleSummary | null;
  aspectRatio: "9:16" | "16:9";
  onChangeAspectRatio: (val: "9:16" | "16:9") => void;
  captionStyleId: string;
  onChangeCaptionStyleId: (val: string) => void;
  voices: VoiceOption[];
  captions: CaptionStyleItem[];
}

export function CreatePromptTab({
  open,
  selectedStyle,
  aspectRatio,
  onChangeAspectRatio,
  captionStyleId,
  onChangeCaptionStyleId,
  voices,
  captions,
}: CreatePromptTabProps) {
  const [prompt, setPrompt] = useState("");
  const [durationSec, setDurationSec] = useState<number>(30);
  const [voiceId, setVoiceId] = useState("en-US-AndrewMultilingualNeural");
  const [project, setProject] = useState<VideoProjectItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [versions, setVersions] = useState<VideoVersionItem[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [busy, setBusy] = useState(false);

  const projectId = project?.id ?? null;
  const isGenerating = project?.status === "generating";

  useEffect(() => {
    if (!open || !projectId || !isGenerating) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await backendFetch(`/api/video-projects/${projectId}`);
        if (res.ok) {
          const json = (await res.json()) as {
            project?: VideoProjectItem;
            messages?: ChatMessageItem[];
            versions?: VideoVersionItem[];
          };
          if (json.project) setProject(json.project);
          if (json.messages) setMessages(json.messages);
          if (json.versions) setVersions(json.versions);
        }
      } catch {
        // ignore transient poll failure
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [open, projectId, isGenerating]);

  const handlePlanProject = async () => {
    if (!prompt.trim()) {
      toast.error("Describe what your 3D video should be about.");
      return;
    }
    setBusy(true);
    try {
      const styleToken = selectedStyle ? selectedStyle.style_id : "auto";
      const res = await backendFetch("/api/video-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          config: {
            aspect_ratio: aspectRatio,
            quality: "high",
            duration: { mode: "custom", seconds: durationSec },
            voice: {
              voice_id: voiceId,
              language: "en",
              speaking_rate: 1.0,
              delivery: "engaging",
              authorized_clone: false,
            },
            visual_style: { template_id: styleToken },
            subtitles: {
              enabled: true,
              language: "en",
              mode: "burned_in",
              caption_style_id: captionStyleId,
            },
            music_enabled: true,
            workflow_mode: "assisted",
          },
        }),
      });
      if (!res.ok) throw new Error(`Failed to plan storyboard (${res.status})`);
      const json = (await res.json()) as {
        project?: VideoProjectItem;
        messages?: ChatMessageItem[];
      };
      if (json.project) setProject(json.project);
      if (json.messages) setMessages(json.messages);
      setVersions([]);
      toast.success("Storyboard & C++ 3D scene plan ready");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Planning failed");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!project) return;
    setBusy(true);
    try {
      const res = await backendFetch(`/api/video-projects/${project.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revision_note: "Direct C++20 3D Render",
          story_plan: project.preview_plan,
        }),
      });
      if (!res.ok) throw new Error(`Render start failed (${res.status})`);
      setProject({ ...project, status: "generating" });
      toast.success("Rendering C++20 3D scenes + Kokoro audio");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Render failed");
    } finally {
      setBusy(false);
    }
  };

  const handleChatRevise = async () => {
    if (!project || !chatInput.trim()) return;
    setBusy(true);
    try {
      const res = await backendFetch(`/api/video-projects/${project.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: chatInput.trim(), attachments: [] }),
      });
      if (!res.ok) throw new Error("Revision failed");
      const json = (await res.json()) as {
        project?: VideoProjectItem;
        messages?: ChatMessageItem[];
      };
      if (json.project) setProject(json.project);
      if (json.messages) setMessages(json.messages);
      setChatInput("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send instruction");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="text-xs text-[#bcbcc2]">
          Aspect Ratio
          <select
            value={aspectRatio}
            onChange={(e) => onChangeAspectRatio(e.target.value === "16:9" ? "16:9" : "9:16")}
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#121216] px-3 py-2 text-sm text-white"
          >
            <option value="9:16">9:16 Vertical</option>
            <option value="16:9">16:9 Widescreen</option>
          </select>
        </label>
        <label className="text-xs text-[#bcbcc2]">
          Duration
          <select
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#121216] px-3 py-2 text-sm text-white"
          >
            <option value={15}>15s Short</option>
            <option value={30}>30s Reel</option>
            <option value={60}>60s Story</option>
          </select>
        </label>
        <label className="text-xs text-[#bcbcc2]">
          Kokoro Voice
          <select
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#121216] px-3 py-2 text-sm text-white"
          >
            {voices.length ? (
              voices.map((v) => (
                <option key={v.voice_id} value={v.voice_id}>
                  {v.name} ({v.accent})
                </option>
              ))
            ) : (
              <option value="en-US-AndrewMultilingualNeural">Andrew (US Neutral)</option>
            )}
          </select>
        </label>
        <label className="text-xs text-[#bcbcc2]">
          Caption Style
          <select
            value={captionStyleId}
            onChange={(e) => onChangeCaptionStyleId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-[#121216] px-3 py-2 text-sm text-white"
          >
            {captions.length ? (
              captions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))
            ) : (
              <option value="kinetic_yellow_pop">Kinetic Yellow Pop</option>
            )}
          </select>
        </label>
      </div>

      <div>
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., A silent bronze pendulum ticks inside a rain-soaked train hall while golden fog drifts across the arches…"
          className="w-full rounded-2xl border border-white/15 bg-[#0d0d11] p-4 text-sm text-white placeholder:text-[#7e7e88] focus:border-[#ffdb86]/60 focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handlePlanProject}
            className="flex items-center gap-2 rounded-full bg-[#ffdb86] px-5 py-2.5 text-sm font-semibold text-[#1a1712] transition hover:bg-[#ffe5ac] disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clapperboard className="h-4 w-4" />}
            {project ? "Re-Plan Storyboard" : "Draft C++ 3D Storyboard"}
          </button>
        </div>
      </div>

      {project && (
        <CreateStoryboardPanel
          project={project}
          messages={messages}
          versions={versions}
          chatInput={chatInput}
          onChangeChatInput={setChatInput}
          busy={busy}
          onGenerate={() => void handleGenerateVideo()}
          onChatRevise={() => void handleChatRevise()}
        />
      )}
    </div>
  );
}
