"use client";

import { ArrowRight, Layers, Sparkles } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import type { NodeMaterialSpec } from "./blocktoon-types";

interface PBRNodeProps {
  nodeMat: NodeMaterialSpec;
  onChange: (next: NodeMaterialSpec) => void;
}

export function BlocktoonPBRNodes({ nodeMat, onChange }: PBRNodeProps) {
  return (
    <div className="space-y-3 pt-1">
      <div className="text-[11px] font-bold uppercase text-amber-400 flex items-center gap-1.5">
        <Layers className="size-3.5" /> Node PBR Shader Graph
      </div>

      {/* Visual Node Flow Cards */}
      <div className="space-y-2 rounded-lg border border-border bg-background/80 p-2.5 text-xs">
        <div className="rounded border border-sky-500/40 bg-sky-950/20 p-2 space-y-1.5">
          <div className="font-mono text-[10px] text-sky-400">NODE 1: PROCEDURAL TEXTURE</div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-[10px]">
              <input type="color" value={nodeMat.baseColor} onChange={(e) => onChange({ ...nodeMat, baseColor: e.target.value })} className="h-5 w-7 rounded bg-transparent" />
              Base
            </label>
            <label className="flex items-center gap-1 text-[10px]">
              <input type="color" value={nodeMat.secondaryColor} onChange={(e) => onChange({ ...nodeMat, secondaryColor: e.target.value })} className="h-5 w-7 rounded bg-transparent" />
              Pattern
            </label>
            <select
              className="flex-1 rounded border border-border bg-background px-1.5 py-0.5 text-[11px]"
              value={nodeMat.pattern}
              onChange={(e) => onChange({ ...nodeMat, pattern: e.target.value as NodeMaterialSpec["pattern"] })}
            >
              <option value="solid">Solid</option>
              <option value="checker">Checker</option>
              <option value="stripes">Stripes</option>
              <option value="noise">Noise</option>
            </select>
          </div>
        </div>

        <div className="flex justify-center text-muted-foreground"><ArrowRight className="size-3.5 rotate-90" /></div>

        <div className="rounded border border-amber-500/40 bg-amber-950/20 p-2 space-y-2">
          <div className="font-mono text-[10px] text-amber-400 flex items-center gap-1">
            <Sparkles className="size-3" /> NODE 2: PRINCIPLED BSDF OUTPUT
          </div>
          <div>
            <Label className="text-[10px]">Roughness: {nodeMat.roughness.toFixed(2)}</Label>
            <Slider value={[nodeMat.roughness]} min={0.05} max={1} step={0.05} onValueChange={([v]) => onChange({ ...nodeMat, roughness: v })} />
          </div>
          <div>
            <Label className="text-[10px]">Metalness: {nodeMat.metalness.toFixed(2)}</Label>
            <Slider value={[nodeMat.metalness]} min={0} max={1} step={0.05} onValueChange={([v]) => onChange({ ...nodeMat, metalness: v })} />
          </div>
          <div>
            <Label className="text-[10px]">Emissive Glow: {nodeMat.emissive.toFixed(2)}</Label>
            <Slider value={[nodeMat.emissive]} min={0} max={1} step={0.05} onValueChange={([v]) => onChange({ ...nodeMat, emissive: v })} />
          </div>
        </div>
      </div>
    </div>
  );
}
