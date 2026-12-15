"use client";

import React from "react";
import { Play, Send } from "lucide-react";
import { getBackendUrl } from "@/lib/backend-url-client";
import {
  ChatMessageItem,
  VideoProjectItem,
  VideoVersionItem,
} from "@/lib/video-studio-types";

interface CreateStoryboardPanelProps {
  project: VideoProjectItem;
  messages: ChatMessageItem[];
  versions: VideoVersionItem[];
  chatInput: string;
  onChangeChatInput: (val: string) => void;
  busy: boolean;
  onGenerate: () => void;
  onChatRevise: () => void;
}

export function CreateStoryboardPanel({
  project,
  messages,
  versions,
  chatInput,
  onChangeChatInput,
  busy,
  onGenerate,
  onChatRevise,
}: CreateStoryboardPanelProps) {
  const latestCompleted = [...versions].reverse().find((v) => v.status === "completed" && v.preview_url);
  const baseUrl = getBackendUrl().replace(/\/$/, "");

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs text-[#ffdb86]">Status: {project.status.replace("_", " ")}</span>
          <h3 className="font-serif text-lg text-[#faf8f2]">{project.title}</h3>
        </div>
        <button
          type="button"
          disabled={busy || project.status === "generating"}
          onClick={onGenerate}
          className="flex items-center gap-2 rounded-full bg-[#faf8f2] px-4 py-2 text-xs font-semibold text-[#17171a] transition hover:bg-[#ffdb86] disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          {project.status === "generating" ? "Rendering…" : "Approve & Render MP4"}
        </button>
      </div>

      {latestCompleted?.preview_url && (
        <video
          src={`${baseUrl}${latestCompleted.preview_url}`}
          controls
          autoPlay
          className="aspect-video w-full rounded-xl bg-black object-contain"
        />
      )}

      {project.preview_plan?.scenes?.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {project.preview_plan.scenes.map((sc) => (
            <div key={sc.scene_index} className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs">
              <div className="font-semibold text-[#ffdb86]">
                Scene {sc.scene_index} · {sc.purpose} ({sc.duration_sec}s)
              </div>
              <p className="mt-1 text-[#e5e5ea]">{sc.narration || sc.visual_direction}</p>
            </div>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div className="max-h-32 space-y-1.5 overflow-y-auto border-t border-white/10 pt-2 text-xs">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "text-[#ffdb86]" : "text-[#c4c4cc]"}>
              <strong>{m.role === "user" ? "You" : "Director"}:</strong> {m.content}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={chatInput}
          onChange={(e) => onChangeChatInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onChatRevise();
          }}
          placeholder="Ask Director to revise lighting, narration, pacing, or scene…"
          className="flex-1 rounded-full border border-white/15 bg-black/40 px-4 py-2 text-xs text-white placeholder:text-[#7e7e88] focus:border-[#ffdb86]/60 focus:outline-none"
        />
        <button
          type="button"
          disabled={busy || !chatInput.trim()}
          onClick={onChatRevise}
          className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-[#ffdb86] hover:text-[#17171a]"
          aria-label="Send chat revision"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
