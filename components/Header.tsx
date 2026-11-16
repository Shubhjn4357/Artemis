"use client";

import { useEffect, useState } from "react";
import { getTelemetry, SystemTelemetry } from "@/lib/api";
import { Cpu, HardDrive, Clock, Plus } from "lucide-react";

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
    <header className="h-14 border-b border-white/10 glass-panel px-6 flex items-center justify-between shrink-0 z-10 text-xs select-none">
      {/* Breadcrumb / Title (Reference 3) */}
      <div className="flex items-center gap-2">
        <span className="text-gray-400 font-medium">Dashboard</span>
        <span className="text-gray-600">&gt;</span>
        <span className="text-white font-bold">{breadcrumb || title || "Videos"}</span>
      </div>

      {/* Hardware Telemetry & Plan Status */}
      <div className="flex items-center gap-3">
        {/* Encoder Status */}
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-dark-800/80 border border-white/5 text-gray-300 font-mono">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
          <Cpu className="w-3.5 h-3.5 text-blue-400" />
          <span>QSV: <b className="text-white">{telemetry?.intel_qsv ? "Active" : "Fallback"}</b></span>
        </div>

        {/* Free RAM Status */}
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-dark-800/80 border border-white/5 text-gray-300 font-mono">
          <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
          <span>RAM: <b className="text-white">{telemetry ? `${Math.round(telemetry.available_ram_mb)} MB` : "--"}</b></span>
        </div>

        {/* Minutes Badge (Reference 3) */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-mono text-[11px]">
          <Clock className="w-3.5 h-3.5" />
          <span>0 min</span>
          <span className="text-[10px]">⚠️</span>
        </div>

        {/* Upgrade / Local Mode Button (Reference 3) */}
        <button className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-md shadow-blue-600/20 transition">
          <Plus className="w-3.5 h-3.5" />
          <span>Upgrade</span>
        </button>
      </div>
    </header>
  );
}
