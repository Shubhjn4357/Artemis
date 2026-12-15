"use client";

import React, { useState } from "react";
import { Check, Cpu, Globe, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { getBackendUrl, setBackendUrl } from "@/lib/backend-url-client";
import { CppStatusInfo } from "@/lib/cpp-styles-types";

export interface SystemTelemetrySummary {
  status?: string;
  hardware?: {
    intel_qsv?: boolean;
    available_ram_mb?: number;
  };
}

interface EngineSettingsTabProps {
  cppStatus: CppStatusInfo | null;
  sysStatus: SystemTelemetrySummary | null;
  onRefresh: () => void;
}

export function EngineSettingsTab({ cppStatus, sysStatus, onRefresh }: EngineSettingsTabProps) {
  const [backendUrlInput, setBackendUrlInput] = useState(() => getBackendUrl());

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-4">
          <div className="flex items-center gap-2 text-xs text-[#9d9da6]">
            <Cpu className="h-3.5 w-3.5 text-[#ffdb86]" /> C++20 Compiler
          </div>
          <div className="mt-1 text-base font-medium text-[#faf8f2]">
            {cppStatus?.compiler_available
              ? `${cppStatus.compiler?.name ?? "clang++/g++"} ready`
              : "Not detected on PATH"}
          </div>
          <p className="mt-1 text-xs text-[#9d9da6]">
            {cppStatus?.total_styles ?? 630} bundled C++20 3D recipes indexed.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121216] p-4">
          <div className="flex items-center gap-2 text-xs text-[#9d9da6]">
            <Volume2 className="h-3.5 w-3.5 text-[#ffdb86]" /> Runtime &amp; Kokoro TTS
          </div>
          <div className="mt-1 text-base font-medium text-[#faf8f2]">
            {sysStatus?.status === "online" ? "Backend Online" : "Connecting…"}
          </div>
          <p className="mt-1 text-xs text-[#9d9da6]">
            Available RAM:{" "}
            {sysStatus?.hardware?.available_ram_mb
              ? `${Math.round(sysStatus.hardware.available_ram_mb)} MB`
              : "—"}
          </p>
        </div>
      </div>

      <div className="space-y-2 rounded-2xl border border-white/10 bg-[#121216] p-4">
        <label className="block text-xs text-[#bcbcc2]">
          <span className="flex items-center gap-1.5 font-medium text-[#faf8f2]">
            <Globe className="h-3.5 w-3.5 text-[#ffdb86]" /> API Backend Endpoint
          </span>
          <input
            type="text"
            value={backendUrlInput}
            onChange={(e) => setBackendUrlInput(e.target.value)}
            placeholder="http://127.0.0.1:8000 (or empty for built-in Next.js proxy)"
            className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
          />
        </label>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setBackendUrl(backendUrlInput);
              toast.success("Backend URL updated");
              onRefresh();
            }}
            className="flex items-center gap-1.5 rounded-full bg-[#ffdb86] px-4 py-1.5 text-xs font-semibold text-[#1a1712]"
          >
            <Check className="h-3.5 w-3.5" /> Save &amp; Reconnect
          </button>
        </div>
      </div>
    </div>
  );
}
