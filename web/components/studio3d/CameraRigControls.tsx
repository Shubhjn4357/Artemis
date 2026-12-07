"use client";

import React, { useState } from "react";
import { Camera, ChevronDown, ChevronRight, Lock, Unlock, Link2, Unlink, Crosshair, Move3d } from "lucide-react";
import type { CameraConfig, SceneObjectConfig, Vec3 } from "@/lib/studio3d/engine";

export type StudioCameraRigMode = "free" | "orbit" | "point" | "attached";

interface CameraRigControlsProps {
  camera?: CameraConfig;
  objects: SceneObjectConfig[];
  selectedId: string | null;
  onUpdateCamera: (cam: Partial<CameraConfig>) => void;
  onMoveObject: (id: string, pos: Vec3) => void;
}

/**
 * Collapsible Camera Rig & Track Separation panel:
 * Supports Free World, Orbit, Point-at-Target, Attach/Detach to Character/Object,
 * Locked Camera vs Separate Camera Movement & Separate Character Movement.
 */
export function CameraRigControls({
  camera,
  objects,
  selectedId,
  onUpdateCamera,
  onMoveObject,
}: CameraRigControlsProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [rigMode, setRigMode] = useState<StudioCameraRigMode>("orbit");
  const [cameraLocked, setCameraLocked] = useState(false);
  const [attachedId, setAttachedId] = useState<string | null>(null);

  const pos = camera?.position || [0, 3, 7];
  const target = camera?.target || [0, 1, 0];
  const selectedObj = objects.find((o) => o.id === selectedId) || null;

  const applyRigMode = (mode: StudioCameraRigMode) => {
    setRigMode(mode);
    if (mode === "point" && selectedObj) {
      onUpdateCamera({ target: [...selectedObj.position] as Vec3 });
    }
    if (mode === "attached" && selectedObj) {
      setAttachedId(selectedObj.id);
      const p = selectedObj.position;
      onUpdateCamera({ position: [p[0], p[1] + 1.5, p[2] + 4.5], target: [...p] as Vec3 });
    }
  };

  const toggleAttach = () => {
    if (attachedId) {
      setAttachedId(null);
      setRigMode("free");
    } else if (selectedObj) {
      setAttachedId(selectedObj.id);
      setRigMode("attached");
      const p = selectedObj.position;
      onUpdateCamera({ position: [p[0], p[1] + 1.5, p[2] + 4.5], target: [...p] as Vec3 });
    }
  };

  const nudgeCamera = (axis: 0 | 1 | 2, delta: number) => {
    if (cameraLocked) return;
    const next: Vec3 = [pos[0], pos[1], pos[2]];
    next[axis] = Number((next[axis] + delta).toFixed(2));
    onUpdateCamera({ position: next });
  };

  const nudgeCharacter = (axis: 0 | 1 | 2, delta: number) => {
    if (!selectedObj) return;
    const next: Vec3 = [...selectedObj.position] as Vec3;
    next[axis] = Number((next[axis] + delta).toFixed(2));
    onMoveObject(selectedObj.id, next);
    if (attachedId === selectedObj.id && !cameraLocked) {
      onUpdateCamera({ position: [next[0], next[1] + 1.5, next[2] + 4.5], target: next });
    }
  };

  return (
    <div className="absolute right-3 top-3 z-20 w-60 max-w-[calc(100%-1.5rem)] rounded-xl border border-border bg-card/90 text-xs text-foreground shadow-xl backdrop-blur-md">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between px-3 py-2 font-semibold text-sky-300"
      >
        <span className="flex items-center gap-1.5">
          <Camera className="h-3.5 w-3.5" />
          Camera &amp; Rig Controls
        </span>
        {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {!collapsed && (
        <div className="space-y-2.5 border-t border-white/10 p-2.5">
          {/* Rig Mode Selector */}
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: "free", label: "Free" },
                { id: "orbit", label: "Orbit" },
                { id: "point", label: "Point" },
                { id: "attached", label: "Attach" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => applyRigMode(m.id)}
                className={`rounded px-1.5 py-1 text-[10px] font-semibold ${
                  rigMode === m.id ? "bg-sky-500 text-slate-950" : "bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Lock Camera & Attach/Detach */}
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setCameraLocked((v) => !v)}
              className={`flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[10px] font-semibold ${
                cameraLocked ? "bg-amber-500/20 text-amber-300" : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {cameraLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              {cameraLocked ? "Cam Locked" : "Cam Free"}
            </button>
            <button
              type="button"
              disabled={!selectedObj && !attachedId}
              onClick={toggleAttach}
              className={`flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[10px] font-semibold disabled:opacity-40 ${
                attachedId ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {attachedId ? <Unlink className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
              {attachedId ? "Detach" : "Attach"}
            </button>
          </div>

          {/* Separate Camera Movement */}
          <div className="space-y-1 rounded-lg bg-black/30 p-2">
            <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400">
              <span className="flex items-center gap-1">
                <Crosshair className="h-3 w-3 text-sky-400" /> Camera Track
              </span>
              <span className="font-mono text-[9px] text-zinc-400">
                [{pos[0].toFixed(1)}, {pos[1].toFixed(1)}, {pos[2].toFixed(1)}]
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {(["-X", "+X", "-Y", "+Y", "-Z", "+Z"] as const).map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  disabled={cameraLocked}
                  onClick={() => nudgeCamera((idx >> 1) as 0 | 1 | 2, idx % 2 === 0 ? -0.5 : 0.5)}
                  className="rounded bg-white/5 py-0.5 text-[10px] hover:bg-sky-500/30 disabled:opacity-35"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Separate Character / Object Movement */}
          <div className="space-y-1 rounded-lg bg-black/30 p-2">
            <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400">
              <span className="flex items-center gap-1">
                <Move3d className="h-3 w-3 text-emerald-400" />{" "}
                {selectedObj ? selectedObj.name : "Select Actor/Object"}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {(["-X", "+X", "-Y", "+Y", "-Z", "+Z"] as const).map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  disabled={!selectedObj}
                  onClick={() => nudgeCharacter((idx >> 1) as 0 | 1 | 2, idx % 2 === 0 ? -0.5 : 0.5)}
                  className="rounded bg-white/5 py-0.5 text-[10px] hover:bg-emerald-500/30 disabled:opacity-35"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between text-[10px] text-zinc-400">
            <span>Target: [{target.map((n) => n.toFixed(1)).join(", ")}]</span>
            <button
              type="button"
              onClick={() => onUpdateCamera({ position: [0, 3, 7], target: [0, 1, 0] })}
              className="text-sky-400 hover:underline"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
