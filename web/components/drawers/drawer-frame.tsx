"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface DrawerFrameProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function DrawerFrame({ open, title, subtitle, onClose, children }: DrawerFrameProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      <div className="fixed inset-0 bg-[#050608]/75 backdrop-blur-sm" onClick={onClose} />
      <section className="atlas-sheet atlas-open relative z-10 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[22px]">
        <header className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-serif text-xl text-[#faf8f2] sm:text-2xl">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#a4a4ad]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-[#dfdfe2] transition hover:bg-white/15 hover:text-[#ffdb86]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </section>
    </div>
  );
}
