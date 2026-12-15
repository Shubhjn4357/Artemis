"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Compass,
  Download,
  Film,
  Grid,
  HelpCircle,
  MoreHorizontal,
  Settings,
  Share2,
  Upload,
} from "lucide-react";
import { AtlasSurfaceMode, WorkspaceDrawer } from "@/lib/cpp-styles-types";

interface AtlasHeaderMenuProps {
  surface: AtlasSurfaceMode;
  onChangeSurface: (mode: AtlasSurfaceMode) => void;
  onOpenDrawer: (drawer: WorkspaceDrawer) => void;
  onExportBookmarks: () => void;
  onImportBookmarks: (file: File) => void;
  onOpenShortcuts: () => void;
}

export function AtlasHeaderMenu({
  surface,
  onChangeSurface,
  onOpenDrawer,
  onExportBookmarks,
  onImportBookmarks,
  onOpenShortcuts,
}: AtlasHeaderMenuProps) {
  const [open, setOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Workspace & tools menu"
        className="atlas-glass flex h-11 w-11 items-center justify-center rounded-full text-[#faf8f2] transition hover:text-[#ffdb86]"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>

      {open && (
        <div className="atlas-sheet atlas-open absolute right-0 top-[calc(100%+10px)] z-40 w-60 rounded-[20px] p-1.5">
          <button
            type="button"
            onClick={() => {
              onOpenDrawer("library");
              setOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            <Film className="h-4 w-4 text-[#bcbcc2]" /> My Videos &amp; Clips
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenDrawer("social");
              setOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            <Share2 className="h-4 w-4 text-[#bcbcc2]" /> Social Hub &amp; Voices
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenDrawer("settings");
              setOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            <Settings className="h-4 w-4 text-[#bcbcc2]" /> Engine &amp; C++20 Settings
          </button>

          <hr className="my-1.5 border-white/10" />

          <button
            type="button"
            onClick={() => {
              onChangeSurface(surface === "grid" ? "globe" : "grid");
              setOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            {surface === "grid" ? (
              <>
                <Compass className="h-4 w-4 text-[#bcbcc2]" /> Back to 3D Canvas
              </>
            ) : (
              <>
                <Grid className="h-4 w-4 text-[#bcbcc2]" /> Browse as Index
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onExportBookmarks();
              setOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            <Download className="h-4 w-4 text-[#bcbcc2]" /> Download Bookmarks
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            <Upload className="h-4 w-4 text-[#bcbcc2]" /> Restore Bookmarks…
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBookmarks(file);
                setOpen(false);
              }
              e.target.value = "";
            }}
          />

          <hr className="my-1.5 border-white/10" />

          <button
            type="button"
            onClick={() => {
              onOpenShortcuts();
              setOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#eeeef1] hover:bg-white/10 hover:text-[#ffdb86]"
          >
            <HelpCircle className="h-4 w-4 text-[#bcbcc2]" /> Keyboard Shortcuts
          </button>
        </div>
      )}
    </div>
  );
}
