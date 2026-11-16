"use client";

import Link from "next/link";
import { ArrowLeft, Undo2, Redo2, Bolt, Download, ZoomIn } from "lucide-react";

export function EditorHeader({
  clipTitle,
  onExport,
  isExporting,
}: {
  clipTitle: string;
  onExport: () => void;
  isExporting: boolean;
}) {
  return (
    <header className="h-14 border-b border-white/10 glass-panel px-6 flex items-center justify-between shrink-0 z-20 text-xs">
      <div className="flex items-center gap-4">
        <Link
          href="/clips"
          className="p-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-gray-400 hover:text-white border border-white/5 transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="font-bold text-white flex items-center gap-2">
            <span>{clipTitle || "Project Studio"}</span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">
              9:16 VERTICAL
            </span>
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Undo / Redo */}
        <div className="flex items-center gap-1 bg-dark-800/80 p-1 rounded-lg border border-white/5">
          <button className="p-1 rounded text-gray-400 hover:text-white" title="Undo (Ctrl+Z)">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button className="p-1 rounded text-gray-400 hover:text-white" title="Redo (Ctrl+Y)">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom Scale */}
        <div className="px-2.5 py-1 rounded-lg bg-dark-800 border border-white/5 text-gray-300 font-mono text-[11px] flex items-center gap-1.5">
          <ZoomIn className="w-3 h-3 text-gray-400" />
          <span>100%</span>
        </div>

        {/* Intel QSV Export Button */}
        <button
          onClick={onExport}
          disabled={isExporting}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition disabled:opacity-50"
        >
          <Bolt className="w-3.5 h-3.5 fill-black" />
          <span>{isExporting ? "Rendering QSV..." : "Export (Intel QSV)"}</span>
        </button>
      </div>
    </header>
  );
}
