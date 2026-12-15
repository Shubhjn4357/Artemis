"use client";

import React, { useState } from "react";
import { Clapperboard, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { backendFetch } from "@/lib/backend-url-client";

interface CreateSourceTabProps {
  aspectRatio: "9:16" | "16:9";
  captionStyleId: string;
  onSuccess: () => void;
}

export function CreateSourceTab({ aspectRatio, captionStyleId, onSuccess }: CreateSourceTabProps) {
  const [sourceUrl, setSourceUrl] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [includeBroll, setIncludeBroll] = useState(true);
  const [cutPauses, setCutPauses] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleSourcePipeline = async () => {
    setBusy(true);
    try {
      let inputSource = sourceUrl.trim();
      if (uploadFile) {
        const fd = new FormData();
        fd.append("file", uploadFile);
        const upRes = await backendFetch("/api/upload", { method: "POST", body: fd });
        if (!upRes.ok) throw new Error("File upload failed");
        const upJson = (await upRes.json()) as { path?: string; video_path?: string };
        inputSource = upJson.path || upJson.video_path || "";
      }
      if (!inputSource) throw new Error("Provide a video URL or upload a clip");

      const stylePreset =
        captionStyleId.includes("hormozi")
          ? "hormozi"
          : captionStyleId.includes("cinema") || captionStyleId.includes("editorial")
            ? "cinema"
            : captionStyleId.includes("neon") || captionStyleId.includes("cyber")
              ? "neon"
              : captionStyleId.includes("minimal") || captionStyleId.includes("slate")
                ? "minimal"
                : "tiktok";

      const res = await backendFetch("/api/pipeline/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input_source: inputSource,
          style: stylePreset,
          caption_style_id: captionStyleId,
          aspect: aspectRatio,
          reframe: aspectRatio === "9:16",
          include_broll: includeBroll,
          broll_mode: includeBroll ? "hybrid" : "off",
          cut_long_pauses: cutPauses,
          extract_shorts: true,
        }),
      });
      if (!res.ok) throw new Error(`Pipeline start failed (${res.status})`);
      toast.success("Source clip pipeline queued — check My Videos drawer for finished clips.");
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Pipeline launch failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <label className="block text-xs text-[#bcbcc2]">
        YouTube or Direct Video URL
        <input
          type="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=…"
          className="mt-1 w-full rounded-xl border border-white/15 bg-[#0d0d11] px-4 py-2.5 text-sm text-white placeholder:text-[#7e7e88]"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-white/20 bg-black/25 p-4 text-xs text-[#bcbcc2]">
        <Upload className="h-4 w-4 text-[#ffdb86]" />
        <label className="cursor-pointer font-medium text-[#faf8f2] hover:text-[#ffdb86]">
          {uploadFile ? `Selected: ${uploadFile.name}` : "Or upload local MP4 / MOV clip"}
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-[#dfdfe2]">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={includeBroll}
            onChange={(e) => setIncludeBroll(e.target.checked)}
            className="accent-[#ffdb86]"
          />
          Inject C++ 3D B-Roll Cutaways
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={cutPauses}
            onChange={(e) => setCutPauses(e.target.checked)}
            className="accent-[#ffdb86]"
          />
          Auto-trim dead air pauses &amp; jump cut
        </label>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={busy || (!sourceUrl.trim() && !uploadFile)}
          onClick={handleSourcePipeline}
          className="flex items-center gap-2 rounded-full bg-[#ffdb86] px-5 py-2.5 text-sm font-semibold text-[#1a1712] transition hover:bg-[#ffe5ac] disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clapperboard className="h-4 w-4" />}
          Process Clip with C++ 3D B-Roll
        </button>
      </div>
    </div>
  );
}
