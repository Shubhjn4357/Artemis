"use client";

import { Car, CloudRain, Film, Ghost, Globe, GripVertical, Snowflake, Sun, Users, Waves } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CharacterDNA, ProceduralWorldConfig, WeatherConfig } from "./blocktoon-types";

interface AssetDrawerProps {
  cast: CharacterDNA[];
  environments: string[];
  biomes: string[];
  vehicles: string[];
  activeEnv: string;
  activeCharId: string;
  world: ProceduralWorldConfig;
  weather: WeatherConfig;
  episodes: { name: string; url: string; size_mb: number }[];
  onSelectEnv: (env: string) => void;
  onSelectChar: (id: string) => void;
  onSpawnVehicle: (vType: string) => void;
  onChangeWorld: (w: ProceduralWorldConfig) => void;
  onChangeWeather: (w: WeatherConfig) => void;
}

export function BlocktoonAssetDrawer({
  cast, environments, biomes, vehicles, activeEnv, activeCharId,
  world, weather, episodes, onSelectEnv, onSelectChar, onSpawnVehicle, onChangeWorld, onChangeWeather,
}: AssetDrawerProps) {
  const humans = cast.filter((c) => !c.entity_type || c.entity_type === "human");
  const monsters = cast.filter((c) => c.entity_type && c.entity_type !== "human");

  const startDrag = (e: React.DragEvent, kind: string, id: string) => {
    e.dataTransfer.setData("application/json", JSON.stringify({ kind, id }));
  };

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-border bg-card/70 overflow-hidden">
      <Tabs defaultValue="cast" className="flex flex-1 flex-col min-h-0">
        <TabsList className="grid grid-cols-3 m-2 h-8">
          <TabsTrigger value="cast" className="text-[11px]">Cast & Mobs</TabsTrigger>
          <TabsTrigger value="world" className="text-[11px]">World & FX</TabsTrigger>
          <TabsTrigger value="vehicles" className="text-[11px]">Vehicles</TabsTrigger>
        </TabsList>

        {/* Cast (28 Humans) + 6 Imaginary Monsters — Draggable */}
        <TabsContent value="cast" className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-3">
          <div>
            <div className="text-[10px] font-bold uppercase text-amber-400 mb-1 flex items-center gap-1">
              <Users className="size-3" /> Drag Characters ({humans.length})
            </div>
            <div className="grid grid-cols-2 gap-1">
              {humans.map((c) => (
                <button
                  key={c.id}
                  draggable
                  onDragStart={(e) => startDrag(e, "actor", c.id)}
                  onClick={() => onSelectChar(c.id)}
                  className={`flex items-center gap-1.5 rounded border px-1.5 py-1 text-left text-[11px] cursor-grab ${activeCharId === c.id ? "border-sky-400 bg-sky-500/20 text-sky-200" : "border-border/60 hover:bg-muted/40"}`}
                >
                  <GripVertical className="size-3 shrink-0 text-muted-foreground" />
                  <span className="size-2.5 rounded-sm shrink-0" style={{ backgroundColor: c.palette.shirt }} />
                  <span className="truncate">{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase text-purple-400 mb-1 flex items-center gap-1">
              <Ghost className="size-3" /> Monsters & Entities ({monsters.length})
            </div>
            <div className="grid grid-cols-2 gap-1">
              {monsters.map((m) => (
                <button
                  key={m.id}
                  draggable
                  onDragStart={(e) => startDrag(e, "actor", m.id)}
                  onClick={() => onSelectChar(m.id)}
                  className={`flex items-center gap-1.5 rounded border px-1.5 py-1 text-left text-[11px] cursor-grab ${activeCharId === m.id ? "border-purple-400 bg-purple-500/20 text-purple-200" : "border-border/60 hover:bg-muted/40"}`}
                >
                  <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: m.palette.shirt }} />
                  <span className="truncate">{m.name}</span>
                </button>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* Procedural World Map Generator + Weather Physics + 10 Environments */}
        <TabsContent value="world" className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-3">
          <div className="rounded-lg border border-border p-2 space-y-2 bg-background/60">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1"><Globe className="size-3.5" /> Procedural Map</span>
              <Switch checked={world.enabled} onCheckedChange={(v) => onChangeWorld({ ...world, enabled: v })} />
            </div>
            {world.enabled ? (
              <div className="space-y-2">
                <select className="w-full rounded border border-border bg-background px-1.5 py-1 text-xs" value={world.biome} onChange={(e) => onChangeWorld({ ...world, biome: e.target.value })}>
                  {biomes.map((b) => <option key={b} value={b}>{b.replaceAll("_", " ").toUpperCase()}</option>)}
                </select>
                <div><Label className="text-[10px]">Map Seed: {world.seed}</Label><Slider value={[world.seed]} min={1} max={999} step={1} onValueChange={([v]) => onChangeWorld({ ...world, seed: v })} /></div>
                <div><Label className="text-[10px]">Trees: {world.trees}</Label><Slider value={[world.trees]} min={0} max={40} step={2} onValueChange={([v]) => onChangeWorld({ ...world, trees: v })} /></div>
                <div><Label className="text-[10px]">Buildings: {world.buildings}</Label><Slider value={[world.buildings]} min={0} max={20} step={1} onValueChange={([v]) => onChangeWorld({ ...world, buildings: v })} /></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1">
                {environments.map((env) => (
                  <button key={env} type="button" onClick={() => onSelectEnv(env)} className={`rounded px-1.5 py-1 text-left text-[10px] capitalize ${activeEnv === env ? "bg-amber-500/20 text-amber-300 font-semibold" : "hover:bg-muted/40"}`}>
                    {env.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-border p-2 space-y-2 bg-background/60">
            <div className="text-[11px] font-bold text-sky-400">Visual Physics & Weather</div>
            <div><Label className="text-[10px] flex items-center gap-1"><CloudRain className="size-3" /> Rain: {weather.rain.toFixed(1)}</Label><Slider value={[weather.rain]} min={0} max={1.5} step={0.1} onValueChange={([v]) => onChangeWeather({ ...weather, rain: v })} /></div>
            <div><Label className="text-[10px] flex items-center gap-1"><Snowflake className="size-3" /> Snow: {weather.snow.toFixed(1)}</Label><Slider value={[weather.snow]} min={0} max={1.5} step={0.1} onValueChange={([v]) => onChangeWeather({ ...weather, snow: v })} /></div>
            <div><Label className="text-[10px] flex items-center gap-1"><Waves className="size-3" /> Water Level: {weather.waterLevel.toFixed(2)}</Label><Slider value={[weather.waterLevel]} min={0} max={1.5} step={0.05} onValueChange={([v]) => onChangeWeather({ ...weather, waterLevel: v })} /></div>
            <div><Label className="text-[10px] flex items-center gap-1"><Sun className="size-3" /> Sun Intensity: {weather.sunIntensity.toFixed(1)}</Label><Slider value={[weather.sunIntensity]} min={0.2} max={3.0} step={0.1} onValueChange={([v]) => onChangeWeather({ ...weather, sunIntensity: v })} /></div>
          </div>
        </TabsContent>

        {/* 6 Transport Vehicles + Rendered Clips */}
        <TabsContent value="vehicles" className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-3">
          <div className="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1"><Car className="size-3" /> Drag / Click Transport</div>
          <div className="grid grid-cols-2 gap-1.5">
            {vehicles.map((v) => (
              <button
                key={v}
                draggable
                onDragStart={(e) => startDrag(e, "vehicle", v)}
                onClick={() => onSpawnVehicle(v)}
                className="rounded border border-border bg-background/60 px-2 py-2 text-xs font-medium capitalize hover:border-amber-400 cursor-grab"
              >
                {v}
              </button>
            ))}
          </div>

          {episodes.length > 0 && (
            <div className="pt-2 border-t border-border space-y-1">
              <div className="text-[10px] font-bold uppercase text-emerald-400">Rendered 9:16 Films</div>
              {episodes.slice(0, 5).map((ep) => (
                <a key={ep.name} href={ep.url} target="_blank" className="block truncate rounded border border-border px-2 py-1 text-[11px] text-emerald-300 hover:bg-muted/40">
                  <Film className="inline size-3 mr-1" />{ep.name} ({ep.size_mb}MB)
                </a>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </aside>
  );
}
