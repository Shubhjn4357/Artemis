"use client";

import { useEffect, useRef, useState } from "react";
import { Clapperboard, Loader2, PlayCircle, Plus, RefreshCw, Sparkles, UploadCloud, Zap } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BlocktoonAssetDrawer } from "./blocktoon-asset-drawer";
import { BlocktoonInspector } from "./blocktoon-inspector";
import { BlocktoonPublishedPanel } from "./blocktoon-published-panel";
import { BlocktoonTimeline } from "./blocktoon-timeline";
import type { CharacterDNA, InterpMode, KeyframeItem, NodeMaterialSpec, ProceduralWorldConfig, PublishedRecord, StudioEpisode, WeatherConfig, YouTubeQuotaStatus } from "./blocktoon-types";

export function BlocktoonStudio() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [cast, setCast] = useState<CharacterDNA[]>([]);
  const [catalog, setCatalog] = useState<{
    environments: string[]; biomes: string[]; vehicles: string[]; hair_styles: string[];
    accessories: string[]; shoe_styles: string[]; clips: string[]; camera_presets: string[];
    visemes: string[]; emotions: string[]; categories: string[];
  }>({
    environments: [], biomes: ["suburbs"], vehicles: ["car"], hair_styles: ["short"],
    accessories: ["none"], shoe_styles: ["sneakers"], clips: ["idle"],
    camera_presets: ["medium"], visemes: ["Neutral"], emotions: ["neutral"], categories: ["Mystery"],
  });

  const [episode, setEpisode] = useState<StudioEpisode | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [localTime, setLocalTime] = useState(0.5);
  const [playing, setPlaying] = useState(false);
  const [viseme, setViseme] = useState("Neutral");
  const [command, setCommand] = useState("");
  const [category, setCategory] = useState("Mystery");
  const [weather, setWeather] = useState<WeatherConfig>({ rain: 0, snow: 0, waterLevel: 0, sunIntensity: 1.85, sunElevation: 14 });
  const [world, setWorld] = useState<ProceduralWorldConfig>({ enabled: false, seed: 42, biome: "suburbs", trees: 14, buildings: 6 });
  const [nodeMat, setNodeMat] = useState<NodeMaterialSpec>({ baseColor: "#F59E0B", secondaryColor: "#1E293B", pattern: "solid", roughness: 0.55, metalness: 0.1, emissive: 0.06 });
  const [renderStatus, setRenderStatus] = useState<{ render?: { status?: string }; episodes?: { name: string; url: string; size_mb: number }[] }>({});
  const [publishedRecords, setPublishedRecords] = useState<PublishedRecord[]>([]);
  const [ytQuota, setYtQuota] = useState<YouTubeQuotaStatus | null>(null);
  const [showPublished, setShowPublished] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({ active: false, lastX: 0, lastY: 0 });

  const refreshData = () => {
    fetch("/api/blocktoon/status").then((r) => (r.ok ? r.json() : null)).then((d) => d && setRenderStatus(d)).catch(() => {});
    fetch("/api/blocktoon/published").then((r) => (r.ok ? r.json() : null)).then((d) => d && setPublishedRecords(d.records || [])).catch(() => {});
    fetch("/api/blocktoon/youtube-quota").then((r) => (r.ok ? r.json() : null)).then((d) => d && setYtQuota(d)).catch(() => {});
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/blocktoon/dna").then((r) => r.json()),
      fetch("/api/blocktoon/catalog").then((r) => r.json()),
      fetch("/api/blocktoon/what-if", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic: "rewind_10s" }) }).then((r) => r.json()),
      fetch("/api/blocktoon/status").then((r) => r.json()),
      fetch("/api/blocktoon/published").then((r) => r.json()),
      fetch("/api/blocktoon/youtube-quota").then((r) => r.json()),
    ]).then(([dnaRes, catRes, epRes, stRes, pubRes, qRes]) => {
      setCast(dnaRes.cast || []);
      setCatalog(catRes);
      setEpisode(epRes);
      setRenderStatus(stRes);
      setPublishedRecords(pubRes.records || []);
      setYtQuota(qRes);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setInterval(refreshData, 4500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!viewerReady || !iframeRef.current?.contentWindow || cast.length === 0) return;
    iframeRef.current.contentWindow.postMessage({ type: "blocktoon_init", cast, width: 540, height: 960 }, "*");
  }, [viewerReady, cast]);

  useEffect(() => {
    if (!playing || !episode) return;
    const dur = episode.scenes[activeIdx]?.dur || 4.0;
    const id = setInterval(() => setLocalTime((prev) => (prev + 1 / 30 >= dur ? 0 : prev + 1 / 30)), 33);
    return () => clearInterval(id);
  }, [playing, episode, activeIdx]);

  useEffect(() => {
    if (!viewerReady || !iframeRef.current?.contentWindow || !episode) return;
    const sc = episode.scenes[activeIdx];
    if (!sc) return;
    const dlg = sc.dialogue[0];
    const isTalk = Boolean(dlg && localTime >= dlg.at && localTime <= dlg.at + 3.0);
    iframeRef.current.contentWindow.postMessage({
      type: "blocktoon_frame",
      shot: { ...sc, weather, world, pbr_node: nodeMat },
      localTime,
      dialogueLine: dlg ? { char: dlg.char, text: dlg.text, start_in_shot: dlg.at, end_in_shot: dlg.at + 3.2 } : null,
      speechEnergy: isTalk ? Math.abs(Math.sin(localTime * 14)) * 0.85 : 0,
      viseme: isTalk ? ["A", "O", "E", "MBP", "L"][Math.floor(localTime * 8) % 5] : viseme,
    }, "*");
  }, [viewerReady, episode, activeIdx, localTime, viseme, weather, world, nodeMat]);

  const activeScene = episode?.scenes[activeIdx];
  const activeActor = activeScene?.actors[0];
  const activeDNA = cast.find((c) => c.id === activeActor?.char) || cast[0];

  const updateActiveScene = (patch: Partial<NonNullable<typeof activeScene>>) => {
    if (!episode) return;
    setEpisode({ ...episode, scenes: episode.scenes.map((s, i) => (i === activeIdx ? { ...s, ...patch } : s)) });
  };

  const updateActiveActor = (patch: Partial<NonNullable<typeof activeActor>>) => {
    if (!activeScene || !activeActor) return;
    updateActiveScene({ actors: activeScene.actors.map((a, i) => (i === 0 ? { ...a, ...patch } : a)) });
  };

  const spawnVehicle = (vType: string, pos: [number, number, number] = [1.4, 0, -1.2]) => {
    if (!activeScene) return;
    const next = [...(activeScene.vehicles || []), { id: `veh_${Date.now()}`, type: vType as "car", color: "#EF4444", pos, rot_y: 0.4 }];
    updateActiveScene({ vehicles: next });
    toast.success(`Spawned ${vType} in 3D Scene`);
  };

  const handleViewportDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!activeScene) return;
    try {
      const data = JSON.parse(e.dataTransfer.getData("application/json"));
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = Number((((e.clientX - rect.left) / rect.width - 0.5) * 3.0).toFixed(2));
      const nz = Number((((e.clientY - rect.top) / rect.height - 0.5) * 2.5).toFixed(2));
      if (data.kind === "vehicle") {
        spawnVehicle(data.id, [nx, 0, nz]);
      } else if (data.kind === "actor") {
        const exists = activeScene.actors.some((a) => a.char === data.id);
        const actors = exists
          ? activeScene.actors.map((a) => (a.char === data.id ? { ...a, pos: [nx, 0, nz] as [number, number, number] } : a))
          : [...activeScene.actors, { char: data.id, pos: [nx, 0, nz] as [number, number, number], rot_y: 0, clip: "idle", emotion: "happy" }];
        updateActiveScene({ actors });
        toast.success(`Placed ${data.id} at (${nx}, ${nz})`);
      }
    } catch {}
  };

  const addKeyframe = (prop: "posX" | "posY" | "posZ" | "rotY") => {
    if (!activeScene || !activeActor) return;
    const val = prop === "posX" ? activeActor.pos[0] : prop === "posY" ? activeActor.pos[1] : prop === "posZ" ? activeActor.pos[2] : activeActor.rot_y;
    const kf: KeyframeItem = { id: `kf_${Date.now()}`, t: localTime, prop, val, interp: "ease_in_out" };
    updateActiveScene({ keyframes: [...(activeScene.keyframes || []), kf] });
    toast.success(`Added ${prop} keyframe @ ${localTime.toFixed(2)}s`);
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden bg-background">
      {/* Top AI Command & Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2">
        <div className="flex items-center gap-2">
          <Clapperboard className="size-5 text-amber-400" />
          <span className="font-display font-bold text-sm">BLOCKTOON 3D STUDIO</span>
          <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-400">{cast.length} Variants • 9:16</Badge>
        </div>
        <div className="flex flex-1 max-w-xl items-center gap-1.5">
          <select className="h-8 rounded-md border border-border bg-background px-2 text-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="What-If">What-If (7-Beat)</option>
            <option value="Tech-Hinglish">Tech Hinglish (3D + Dark Grid)</option>
            {catalog.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <Input className="h-8 text-xs" placeholder='Topic / Command: e.g. "sos_112" or "What if gravity flipped?"' value={command} onChange={(e) => setCommand(e.target.value)} />
          <Button size="sm" variant="secondary" className="h-8 active:scale-[0.97] transition-transform" onClick={async () => {
            const isTech = category === "Tech-Hinglish";
            const isWhatIf = isTech || category === "What-If" || command.toLowerCase().includes("what if");
            const endpoint = isWhatIf ? "/api/blocktoon/what-if" : "/api/blocktoon/generate-story";
            const body = isWhatIf ? { topic: command || (isTech ? "sos_112" : "rewind_10s"), mode: isTech ? "tech_hinglish" : "what_if" } : { category, command };
            const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            if (r.ok) { setEpisode(await r.json()); setActiveIdx(0); setLocalTime(0.2); toast.success(isWhatIf ? "Generated 7-Beat What-If Episode" : "Generated 3D Storytime Episode"); }
          }}>
            <Zap className="mr-1 size-3.5 text-amber-400" /> Generate
          </Button>
          <Button size="sm" variant="outline" className="h-8 active:scale-[0.97]" title="Add Shot" onClick={() => {
            if (!episode || !activeScene) return;
            const clone = { ...activeScene, id: `${episode.episode_id}_s${episode.scenes.length + 1}` };
            setEpisode({ ...episode, scenes: [...episode.scenes, clone] });
            toast.success("Added Shot");
          }}>
            <Plus className="size-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-1.5">
          {ytQuota && (
            <button
              type="button"
              onClick={async () => {
                const r = await fetch("/api/blocktoon/youtube-quota?live=true");
                if (r.ok) {
                  const q = await r.json();
                  setYtQuota(q);
                  toast.info(`Live YT Check (${q.channel}): ${q.percent_remaining}% left • ${q.uploads_remaining}/${q.max_daily_uploads} uploads left`);
                }
              }}
              title={`Channel ${ytQuota.channel} • Token: ${ytQuota.token_status} • ${ytQuota.units_remaining}/${ytQuota.daily_limit_units} units left • Resets ${ytQuota.next_reset_at}`}
              className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                ytQuota.uploads_remaining === 0 || ytQuota.token_status !== "valid"
                  ? "border-red-500/40 bg-red-500/10 text-red-400"
                  : ytQuota.uploads_remaining <= 2
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                    : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              }`}
            >
              <span>YT: {ytQuota.percent_remaining}% left</span>
              <span className="opacity-75">({ytQuota.uploads_remaining}/{ytQuota.max_daily_uploads})</span>
              {(ytQuota.cooldown_remaining_sec ?? 0) > 0 && <span className="text-amber-300">⏳{ytQuota.cooldown_remaining_sec}s</span>}
              <RefreshCw className="size-3 opacity-70" />
            </button>
          )}
          <Button size="sm" variant="outline" className="h-8 active:scale-[0.97]" onClick={() => setShowPublished((v) => !v)}>
            <PlayCircle className="mr-1 size-3.5 text-red-500" /> Published ({publishedRecords.length})
          </Button>
          <Button size="sm" className="h-8 bg-amber-500 text-black hover:bg-amber-400 font-semibold active:scale-[0.97]" onClick={async () => {
            if (!episode) return;
            const synced = { ...episode, scenes: episode.scenes.map((s) => ({ ...s, weather, world, pbr_node: nodeMat })) };
            const r = await fetch("/api/blocktoon/render", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ episode: synced, width: 1080, height: 1920, fps: 30 }) });
            if (r.ok) toast.success("Started 9:16 MP4 Render");
          }}>
            {renderStatus.render?.status === "rendering" ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Sparkles className="mr-1.5 size-3.5" />}
            Render 9:16
          </Button>
          {(renderStatus.episodes?.length ?? 0) > 0 && (
            <Button size="sm" variant="secondary" className="h-8 active:scale-[0.97]" onClick={async () => {
              const latest = renderStatus.episodes?.[0];
              if (!latest || !episode) return;
              toast.info(`Publishing ${latest.name} & auto-cleaning...`);
              const r = await fetch("/api/blocktoon/publish", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ filename: latest.name, title: episode.title, is_short: true }),
              });
              if (r.ok) { toast.success("Published to YouTube & Cleaned Storage!"); refreshData(); setShowPublished(true); }
              else toast.error("Publish failed");
            }}>
              <UploadCloud className="mr-1 size-3.5 text-emerald-400" /> Publish & Clean
            </Button>
          )}
        </div>
      </div>

      {showPublished && (
        <div className="border-b border-border bg-card/95">
          <BlocktoonPublishedPanel records={publishedRecords} />
        </div>
      )}

      {/* Main 3-Column Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <BlocktoonAssetDrawer
          cast={cast} environments={catalog.environments} biomes={catalog.biomes} vehicles={catalog.vehicles}
          activeEnv={activeScene?.env || "suburban_street"} activeCharId={activeActor?.char || "leo"}
          world={world} weather={weather} episodes={renderStatus.episodes || []}
          onSelectEnv={(env) => updateActiveScene({ env })}
          onSelectChar={(id) => updateActiveActor({ char: id })}
          onSpawnVehicle={(v) => spawnVehicle(v)}
          onChangeWorld={setWorld} onChangeWeather={setWeather}
        />

        {/* Center Live 3D Viewport (Supports Drag & Drop from Palette + Drag-to-Move) */}
        <main className="flex-1 flex items-center justify-center bg-zinc-950 p-3 relative overflow-hidden">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleViewportDrop}
            onMouseDown={(e) => { dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY }; }}
            onMouseUp={() => { dragRef.current.active = false; }}
            onMouseLeave={() => { dragRef.current.active = false; }}
            onMouseMove={(e) => {
              if (!dragRef.current.active || !activeActor) return;
              const dx = (e.clientX - dragRef.current.lastX) * 0.015;
              const dy = (e.clientY - dragRef.current.lastY) * 0.015;
              dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
              updateActiveActor({ pos: [Number((activeActor.pos[0] + dx).toFixed(2)), activeActor.pos[1], Number((activeActor.pos[2] + dy).toFixed(2))] });
            }}
            className="relative h-full max-h-[680px] aspect-[9/16] rounded-xl border-2 border-amber-500/30 overflow-hidden shadow-2xl bg-black cursor-grab active:cursor-grabbing"
          >
            <iframe ref={iframeRef} src="/api/animation/viewer/viewer.html" onLoad={() => setViewerReady(true)} className="h-full w-full pointer-events-none border-0" title="Blocktoon 3D Viewport" />
            <div className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[10px] font-mono text-amber-300">
              DROP CHARACTERS / VEHICLES HERE • {world.enabled ? `BIOME: ${world.biome.toUpperCase()}` : activeScene?.env?.toUpperCase()}
            </div>
          </div>
        </main>

        {activeScene && activeActor && activeDNA && (
          <BlocktoonInspector
            scene={activeScene} actor={activeActor} dna={activeDNA}
            clips={catalog.clips} emotions={catalog.emotions} visemes={catalog.visemes} cameraPresets={catalog.camera_presets}
            accessories={catalog.accessories} hairStyles={catalog.hair_styles} shoeStyles={catalog.shoe_styles}
            viseme={viseme} nodeMat={nodeMat} onChangeNodeMat={setNodeMat} onChangeViseme={setViseme}
            onUpdateActor={updateActiveActor} onUpdateScene={updateActiveScene}
            onUpdateDNA={(nextDna) => setCast((prev) => prev.map((c) => (c.id === nextDna.id ? nextDna : c)))}
            onSaveDNA={async () => {
              const r = await fetch("/api/blocktoon/dna", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(activeDNA) });
              if (r.ok) toast.success(`Saved Character DNA: ${activeDNA.name}`);
            }}
            onAddKeyframe={addKeyframe}
          />
        )}
      </div>

      {episode && (
        <BlocktoonTimeline
          scenes={episode.scenes} activeSceneIdx={activeIdx} localTime={localTime} playing={playing} fps={episode.fps || 30}
          onSelectScene={(idx) => { setActiveIdx(idx); setLocalTime(0); }} onSeek={setLocalTime} onTogglePlay={() => setPlaying((p) => !p)}
          onChangeInterp={(kfId, interp: InterpMode) => activeScene && updateActiveScene({ keyframes: (activeScene.keyframes || []).map((k) => (k.id === kfId ? { ...k, interp } : k)) })}
          onDeleteKeyframe={(kfId) => activeScene && updateActiveScene({ keyframes: (activeScene.keyframes || []).filter((k) => k.id !== kfId) })}
        />
      )}
    </div>
  );
}
