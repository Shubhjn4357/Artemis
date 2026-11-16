"use client";

import Link from "next/link";
import { ArrowLeft, Undo2, Redo2, Bolt, Cloud, ChevronDown, Folder, MoreHorizontal, User } from "lucide-react";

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
    <header className="h-14 border-b border-white/10 glass-panel px-5 flex items-center justify-between shrink-0 z-20 text-xs select-none">
      {/* Left: Branding & Back Navigation */}
      <div className="flex items-center gap-4">
        <Link
          href="/clips"
          className="p-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-gray-400 hover:text-white border border-white/5 transition"
          title="Back to All Clips"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <div className="flex items-center gap-2">
          <span className="font-black text-sm tracking-tight text-white uppercase">VIDEO STUDIO</span>
          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono font-bold">
            EASY EDITOR
          </span>
        </div>
      </div>

      {/* Center: Project Name & View Controls (Reference 1) */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-gray-200 cursor-pointer hover:border-white/20">
          <Cloud className="w-3.5 h-3.5 text-gray-400" />
          <span className="font-bold text-xs truncate max-w-[200px]">{clipTitle || "NEW PROJECT"}</span>
          <ChevronDown className="w-3 h-3 text-gray-500" />
        </div>

        <div className="flex items-center gap-1.5 bg-dark-900 px-2.5 py-1.5 rounded-xl border border-white/10">
          <button className="p-1 rounded text-gray-400 hover:text-white" title="Undo (Ctrl+Z)">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button className="p-1 rounded text-gray-400 hover:text-white" title="Redo (Ctrl+Y)">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-2.5 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-gray-300 font-mono text-[11px] flex items-center gap-1 cursor-pointer">
          <span>100%</span>
          <ChevronDown className="w-3 h-3 text-gray-500" />
        </div>
      </div>

      {/* Right: Export & Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={onExport}
          disabled={isExporting}
          className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition disabled:opacity-50"
        >
          <Bolt className="w-3.5 h-3.5 fill-black" />
          <span>{isExporting ? "Saving Video..." : "EXPORT VIDEO"}</span>
        </button>

        <button className="p-2 rounded-xl bg-dark-800 text-gray-400 hover:text-white border border-white/5" title="Media Library">
          <Folder className="w-3.5 h-3.5" />
        </button>

        <button className="p-2 rounded-xl bg-dark-800 text-gray-400 hover:text-white border border-white/5" title="More Options">
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>

        <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-500 to-rose-500 flex items-center justify-center text-white font-bold text-[10px] border border-white/20">
          <User className="w-3.5 h-3.5" />
        </div>
      </div>
    </header>
  );
}
