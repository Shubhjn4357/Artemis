"use client";

import { Diamond, Palette, Sliders, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BlocktoonPBRNodes } from "./blocktoon-pbr-nodes";
import type { CharacterDNA, NodeMaterialSpec, StudioActor, StudioScene } from "./blocktoon-types";

interface InspectorProps {
  scene: StudioScene;
  actor: StudioActor;
  dna: CharacterDNA;
  clips: string[];
  emotions: string[];
  visemes: string[];
  cameraPresets: string[];
  accessories: string[];
  hairStyles: string[];
  shoeStyles: string[];
  viseme: string;
  nodeMat: NodeMaterialSpec;
  onChangeNodeMat: (m: NodeMaterialSpec) => void;
  onChangeViseme: (v: string) => void;
  onUpdateActor: (patch: Partial<StudioActor>) => void;
  onUpdateScene: (patch: Partial<StudioScene>) => void;
  onUpdateDNA: (dna: CharacterDNA) => void;
  onSaveDNA: () => void;
  onAddKeyframe: (prop: "posX" | "posY" | "posZ" | "rotY") => void;
}

export function BlocktoonInspector({
  scene, actor, dna, clips, emotions, visemes, cameraPresets, accessories, hairStyles, shoeStyles,
  viseme, nodeMat, onChangeNodeMat, onChangeViseme, onUpdateActor, onUpdateScene, onUpdateDNA, onSaveDNA, onAddKeyframe,
}: InspectorProps) {
  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-card/70 overflow-y-auto p-3 space-y-3">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <Sliders className="size-3.5" /> Inspector: {dna.name}
        </span>
      </div>

      <Tabs defaultValue="transform" className="w-full">
        <TabsList className="grid w-full grid-cols-4 h-8">
          <TabsTrigger value="transform" className="text-[11px]">Rig</TabsTrigger>
          <TabsTrigger value="acting" className="text-[11px]">Act</TabsTrigger>
          <TabsTrigger value="dna" className="text-[11px]">DNA</TabsTrigger>
          <TabsTrigger value="nodes" className="text-[11px]">PBR</TabsTrigger>
        </TabsList>

        <TabsContent value="transform" className="space-y-3 pt-2">
          {([
            { label: "Pos X", idx: 0, prop: "posX" as const, min: -4, max: 4, step: 0.05 },
            { label: "Pos Y", idx: 1, prop: "posY" as const, min: 0, max: 3, step: 0.05 },
            { label: "Pos Z", idx: 2, prop: "posZ" as const, min: -5, max: 5, step: 0.05 },
          ]).map((axis) => (
            <div key={axis.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{axis.label}: {actor.pos[axis.idx].toFixed(2)}</span>
                <Button size="icon" variant="ghost" className="size-5 text-amber-400" title="Insert Keyframe" onClick={() => onAddKeyframe(axis.prop)}>
                  <Diamond className="size-3" />
                </Button>
              </div>
              <Slider
                value={[actor.pos[axis.idx]]}
                min={axis.min}
                max={axis.max}
                step={axis.step}
                onValueChange={([v]) => {
                  const next: [number, number, number] = [...actor.pos];
                  next[axis.idx] = v;
                  onUpdateActor({ pos: next });
                }}
              />
            </div>
          ))}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Rot Y: {Math.round((actor.rot_y * 180) / Math.PI)}°</span>
              <Button size="icon" variant="ghost" className="size-5 text-amber-400" title="Insert Rotation Keyframe" onClick={() => onAddKeyframe("rotY")}>
                <Diamond className="size-3" />
              </Button>
            </div>
            <Slider
              value={[actor.rot_y]}
              min={-3.14}
              max={3.14}
              step={0.05}
              onValueChange={([v]) => onUpdateActor({ rot_y: v })}
            />
          </div>

          <div className="space-y-1 pt-2 border-t border-border">
            <Label className="text-xs">Camera Shot (9:16)</Label>
            <select
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={scene.camera_preset}
              onChange={(e) => onUpdateScene({ camera_preset: e.target.value })}
            >
              {cameraPresets.map((cp) => (
                <option key={cp} value={cp}>{cp.replaceAll("_", " ").toUpperCase()}</option>
              ))}
            </select>
          </div>
        </TabsContent>

        <TabsContent value="acting" className="space-y-3 pt-2">
          <div className="space-y-1">
            <Label className="text-xs">Skeletal Clip ({clips.length} Presets)</Label>
            <select
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={actor.clip}
              onChange={(e) => onUpdateActor({ clip: e.target.value })}
            >
              {clips.map((c) => (
                <option key={c} value={c}>{c.replaceAll("_", " ")}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Facial Emotion</Label>
            <select
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={actor.emotion}
              onChange={(e) => onUpdateActor({ emotion: e.target.value })}
            >
              {emotions.map((em) => (
                <option key={em} value={em}>{em}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Mouth Viseme (Lip-Sync Test)</Label>
            <select
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={viseme}
              onChange={(e) => onChangeViseme(e.target.value)}
            >
              {visemes.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1 pt-2 border-t border-border">
            <Label className="text-xs">Subtitle / Dialogue Line</Label>
            <Input
              className="text-xs h-8"
              value={scene.dialogue[0]?.text || ""}
              onChange={(e) => onUpdateScene({ dialogue: [{ char: actor.char, text: e.target.value, at: 0.25 }] })}
            />
          </div>

          {/* TikTok & What-If Retention Editing Controls */}
          <div className="space-y-2 pt-2 border-t border-border">
            <Label className="text-[11px] text-amber-400 font-bold">WHAT-IF & TIKTOK RETENTION</Label>
            <div>
              <Label className="text-[11px]">Shot Duration: {scene.dur.toFixed(1)}s</Label>
              <Slider value={[scene.dur]} min={1.0} max={8.0} step={0.1} onValueChange={([v]) => onUpdateScene({ dur: v })} />
            </div>
            <Input
              className="text-xs h-7"
              placeholder="Frame-1 Hook Banner..."
              value={scene.hook_banner || ""}
              onChange={(e) => onUpdateScene({ hook_banner: e.target.value })}
            />
            <Input
              className="text-xs h-7"
              placeholder="Lower-Third Science Badge..."
              value={scene.lower_third || ""}
              onChange={(e) => onUpdateScene({ lower_third: e.target.value })}
            />
            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(scene.punch_in)} onChange={(e) => onUpdateScene({ punch_in: e.target.checked })} />
                Punch-In Interrupt
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(scene.show_safe_zone)} onChange={(e) => onUpdateScene({ show_safe_zone: e.target.checked })} />
                9:16 Safe Box
              </label>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="dna" className="space-y-2.5 pt-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px]">Head Shape</Label>
              <select
                className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs"
                value={dna.head_shape}
                onChange={(e) => onUpdateDNA({ ...dna, head_shape: e.target.value as CharacterDNA["head_shape"] })}
              >
                <option value="rounded_square">Rounded Square</option>
                <option value="square">Square</option>
                <option value="rectangular">Rectangular</option>
                <option value="oversized">Oversized</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px]">Hairstyle</Label>
              <select
                className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs"
                value={dna.hair_style}
                onChange={(e) => onUpdateDNA({ ...dna, hair_style: e.target.value })}
              >
                {hairStyles.map((hs) => <option key={hs} value={hs}>{hs}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px]">Accessory</Label>
              <select
                className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs"
                value={dna.accessory || "none"}
                onChange={(e) => onUpdateDNA({ ...dna, accessory: e.target.value })}
              >
                {accessories.map((ac) => <option key={ac} value={ac}>{ac}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-[11px]">Shoes</Label>
              <select
                className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs"
                value={dna.shoe_style || "sneakers"}
                onChange={(e) => onUpdateDNA({ ...dna, shoe_style: e.target.value })}
              >
                {shoeStyles.map((sh) => <option key={sh} value={sh}>{sh}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px]">Eye Style</Label>
              <select
                className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs"
                value={dna.eye_style}
                onChange={(e) => onUpdateDNA({ ...dna, eye_style: e.target.value as CharacterDNA["eye_style"] })}
              >
                <option value="large">Large</option>
                <option value="wide">Wide</option>
                <option value="round">Round</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px]">Clothing</Label>
              <select
                className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs"
                value={dna.clothing}
                onChange={(e) => onUpdateDNA({ ...dna, clothing: e.target.value as CharacterDNA["clothing"] })}
              >
                <option value="hoodie">Hoodie</option>
                <option value="jacket">Jacket</option>
                <option value="shirt">Shirt</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {(["skin", "hair", "shirt", "pants"] as const).map((part) => (
              <label key={part} className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground">
                <input
                  type="color"
                  value={dna.palette[part]}
                  onChange={(e) => onUpdateDNA({ ...dna, palette: { ...dna.palette, [part]: e.target.value } })}
                  className="h-7 w-full cursor-pointer rounded border border-border bg-transparent"
                />
                {part}
              </label>
            ))}
          </div>

          <Button size="sm" className="w-full mt-2 bg-amber-500 text-black hover:bg-amber-400" onClick={onSaveDNA}>
            <UserCog className="mr-1.5 size-3.5" /> Lock & Save Character DNA
          </Button>
        </TabsContent>

        <TabsContent value="nodes" className="pt-2">
          <BlocktoonPBRNodes nodeMat={nodeMat} onChange={onChangeNodeMat} />
        </TabsContent>
      </Tabs>
    </aside>
  );
}
