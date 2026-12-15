"use client";

import React from "react";
import { X } from "lucide-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<[string, string]> = [
  ["/", "Focus style search"],
  ["1 / 2 / 3 / 4", "Switch Globe · Bubbles · Drift · Index Grid"],
  ["J", "Shuffle styles"],
  ["Space", "Pause or resume spatial motion"],
  ["+ / − / 0", "Zoom in, zoom out, or reset atlas"],
  ["ArrowLeft / ArrowRight", "Previous / Next style inside Screening"],
  ["B", "Bookmark current style"],
  ["Esc", "Close Screening or active drawer"],
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="atlas-sheet atlas-open relative z-10 w-full max-w-md rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-serif text-xl text-[#faf8f2]">Keyboard shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1 text-[#bcbcc2] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <dl className="space-y-2.5 text-sm">
          {SHORTCUTS.map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between gap-4">
              <dt className="text-[#dfdfe2]">{desc}</dt>
              <dd className="shrink-0 rounded-md border border-white/15 bg-black/40 px-2 py-0.5 font-mono text-xs text-[#ffdb86]">
                {keys}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
