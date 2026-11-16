"use client";

import { useEffect, useState } from "react";
import { getTelemetry, SystemTelemetry } from "@/lib/api";
import { Cpu, HardDrive, Sparkles, Activity } from "lucide-react";

export function Header({ title, breadcrumb }: { title?: string; breadcrumb?: string }) {
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);

  useEffect(() => {
    getTelemetry().then(setTelemetry);
    const id = setInterval(() => {
      getTelemetry().then(setTelemetry);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="h-14 border-b border-white/10 glass-panel px-6 flex items-center justify-between shrink-0 z-10 text-xs">
      {/* Breadcrumb / Title */}
      <div className="flex items-center gap-3">
        <span className="text-gray-400 font-medium">Dashboard</span>
        <span className="text-gray-600">/</span>
        <span className="text-white font-bold">{breadcrumb || title || "Overview"}</span>
      </div>

      {/* Hardware Telemetry Pills */}
      <div className="flex items-center gap-3 font-mono">
        {/* Encoder Status */}
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-dark-800/80 border border-white/5 text-gray-300">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
          <Cpu className="w-3.5 h-3.5 text-blue-400" />
          <span>QSV: <b className="text-white">{telemetry?.intel_qsv ? "Active" : "CPU fallback"}</b></span>
        </div>

        {/* RAM Status */}
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-dark-800/80 border border-white/5 text-gray-300">
          <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
          <span>Free RAM: <b className="text-white">{telemetry ? `${Math.round(telemetry.available_ram_mb)} MB` : "--"}</b></span>
        </div>

        {/* Tier Status */}
        <div
          className={`px-2.5 py-1 rounded-lg font-bold uppercase tracking-wider text-[10px] border ${
            telemetry?.tier === "NORMAL"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : telemetry?.tier === "ELEVATED"
              ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
              : "bg-rose-500/10 border-rose-500/30 text-rose-400"
          }`}
        >
          {telemetry?.tier || "NORMAL"}
        </div>
      </div>
    </header>
  );
}
