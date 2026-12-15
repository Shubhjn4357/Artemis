"use client";

import React, { useEffect, useState } from "react";
import { Compass, Sparkles } from "lucide-react";
import { backendFetch, getBackendUrl } from "@/lib/backend-url-client";
import { CppStyleSummary, formatStyleNumber } from "@/lib/cpp-styles-types";
import { CaptionStyleItem, VoiceOption } from "@/lib/video-studio-types";
import { CreatePromptTab } from "./create-prompt-tab";
import { CreateSourceTab } from "./create-source-tab";
import { DrawerFrame } from "./drawer-frame";

interface CreateFilmDrawerProps {
  open: boolean;
  selectedStyle: CppStyleSummary | null;
  onClearSelectedStyle: () => void;
  onBrowseAtlasForStyle: () => void;
  onClose: () => void;
}

export function CreateFilmDrawer({
  open,
  selectedStyle,
  onClearSelectedStyle,
  onBrowseAtlasForStyle,
  onClose,
}: CreateFilmDrawerProps) {
  const [tab, setTab] = useState<"prompt" | "source">("prompt");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [captionStyleId, setCaptionStyleId] = useState("kinetic_yellow_pop");
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [captions, setCaptions] = useState<CaptionStyleItem[]>([]);

  useEffect(() => {
    if (!open) return;
    Promise.all([backendFetch("/api/voices/registry"), backendFetch("/api/captions/registry")])
      .then(async ([vr, cr]) => {
        if (vr.ok) {
          const vj = (await vr.json()) as { voices?: VoiceOption[] };
          if (vj.voices?.length) setVoices(vj.voices);
        }
        if (cr.ok) {
          const cj = (await cr.json()) as { captions?: CaptionStyleItem[] };
          if (cj.captions?.length) setCaptions(cj.captions);
        }
      })
      .catch(() => {});
  }, [open]);

  const baseUrl = getBackendUrl().replace(/\/$/, "");

  return (
    <DrawerFrame
      open={open}
      title="Create Film"
      subtitle="Direct a native C++20 3D production or remix a source clip with Kokoro voice & captions."
      onClose={onClose}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div className="flex items-center gap-3">
          {selectedStyle ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${baseUrl}${selectedStyle.still_url}`}
                alt={selectedStyle.name}
                className="h-10 w-18 rounded-lg object-cover ring-1 ring-white/15"
              />
              <div>
                <div className="text-xs text-[#ffdb86]">
                  Style #{formatStyleNumber(selectedStyle.number)} · {selectedStyle.collection}
                </div>
                <div className="text-sm font-medium text-[#faf8f2]">{selectedStyle.name}</div>
              </div>
              <button
                type="button"
                onClick={onClearSelectedStyle}
                className="ml-2 text-xs text-[#bcbcc2] underline hover:text-white"
              >
                Auto-match
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 text-sm text-[#dfdfe2]">
              <Sparkles className="h-4 w-4 text-[#ffdb86]" />
              <span>Style: Auto-match best of 630 C++ 3D styles</span>
              <button
                type="button"
                onClick={onBrowseAtlasForStyle}
                className="ml-2 inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-0.5 text-xs text-[#ffdb86] hover:bg-white/10"
              >
                <Compass className="h-3 w-3" /> Pick on Atlas
              </button>
            </div>
          )}
        </div>

        <div className="flex rounded-full border border-white/15 bg-black/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("prompt")}
            className={`rounded-full px-3 py-1 font-medium transition ${
              tab === "prompt" ? "bg-[#faf8f2] text-[#17171a]" : "text-[#bcbcc2] hover:text-white"
            }`}
          >
            Prompt &amp; Chat Studio
          </button>
          <button
            type="button"
            onClick={() => setTab("source")}
            className={`rounded-full px-3 py-1 font-medium transition ${
              tab === "source" ? "bg-[#faf8f2] text-[#17171a]" : "text-[#bcbcc2] hover:text-white"
            }`}
          >
            Source Clip &amp; B-Roll
          </button>
        </div>
      </div>

      {tab === "prompt" ? (
        <CreatePromptTab
          open={open}
          selectedStyle={selectedStyle}
          aspectRatio={aspectRatio}
          onChangeAspectRatio={setAspectRatio}
          captionStyleId={captionStyleId}
          onChangeCaptionStyleId={setCaptionStyleId}
          voices={voices}
          captions={captions}
        />
      ) : (
        <CreateSourceTab
          aspectRatio={aspectRatio}
          captionStyleId={captionStyleId}
          onSuccess={onClose}
        />
      )}
    </DrawerFrame>
  );
}
