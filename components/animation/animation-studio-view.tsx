"use client";

import { useEffect, useState } from "react";
import { Clapperboard, Film, Lock, Play, RefreshCw, Sparkles, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface BibleData {
  film_title: string;
  tagline: string;
  lock_sha256?: string;
  characters: Record<string, { name: string; age: number; garment: string; palette: Record<string, string>; voice: { id: string } }>;
}

interface ShotDef {
  id: string;
  dur: number;
  env: string;
  mood: string;
  shadows?: { ari?: { mode?: string; pose?: string } };
  dialogue?: { char: string; text: string }[];
}

interface SceneDef {
  scene_id: string;
  title: string;
  location: string;
  start_sec: number;
  duration_sec: number;
  shots: ShotDef[];
}

export function AnimationStudioView() {
  const [bible, setBible] = useState<BibleData | null>(null);
  const [scenes, setScenes] = useState<SceneDef[]>([]);
  const [totalSec, setTotalSec] = useState(0);
  const [status, setStatus] = useState<{
    render?: { status?: string; completed?: number; total_scenes?: number; last_scene?: string };
    animatic_ready?: boolean;
    animatic_url?: string | null;
    film_ready?: boolean;
    film_url?: string | null;
  }>({});
  const [selectedScene, setSelectedScene] = useState<string>("scene_01");

  const loadAll = async () => {
    try {
      const [bRes, sRes, stRes] = await Promise.all([
        fetch("/api/animation/bible"),
        fetch("/api/animation/screenplay"),
        fetch("/api/animation/status"),
      ]);
      if (bRes.ok) setBible(await bRes.json());
      if (sRes.ok) {
        const sp = await sRes.json();
        setScenes(sp.scenes || []);
        setTotalSec(sp.total_duration_sec || 0);
      }
      if (stRes.ok) setStatus(await stRes.json());
    } catch {}
  };

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => {
      fetch("/api/animation/status").then((r) => (r.ok ? r.json() : null)).then((d) => d && setStatus(d)).catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const triggerRender = async (mode: "animatic" | "final") => {
    try {
      const r = await fetch("/api/animation/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, workers: 4 }),
      });
      if (!r.ok) throw new Error("Failed to launch render");
      toast.success(mode === "animatic" ? "Started Locked Animatic Render" : "Started Full 20m+ 3D/2D Hybrid Film Render");
      loadAll();
    } catch {
      toast.error("Could not start animation render.");
    }
  };

  const activeSceneObj = scenes.find((s) => s.scene_id === selectedScene) || scenes[0];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Clapperboard className="size-6 text-amber-500" />
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {bible?.film_title || "3D/2D Hybrid Animation Studio"}
            </h1>
            <Badge variant="outline" className="border-amber-500/40 text-amber-400">
              <Lock className="mr-1 size-3" /> Design Locked
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {bible?.tagline || "Stylized 3D/2D hybrid film pipeline with locked character turnaround sheets and animated shadows."} ({Math.round(totalSec / 60)}m {Math.round(totalSec % 60)}s across {scenes.length} sequences)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => triggerRender("animatic")}>
            <Play className="mr-1.5 size-4" /> Render Locked Animatic
          </Button>
          <Button onClick={() => triggerRender("final")} className="bg-amber-500 text-black hover:bg-amber-400 font-semibold">
            <Sparkles className="mr-1.5 size-4" /> Render Full 20m+ HD Film
          </Button>
          <Button variant="ghost" size="icon" onClick={loadAll}>
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </div>

      {/* Render Progress / Master Output Player */}
      {(status.render?.status === "rendering" || status.film_ready || status.animatic_ready) && (
        <Card className="border-amber-500/20 bg-card/70">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <Film className="size-4 text-amber-500" /> Master Studio Output
              </span>
              {status.render?.status === "rendering" && (
                <Badge className="bg-amber-500/20 text-amber-300">
                  Rendering {status.render.completed}/{status.render.total_scenes} ({status.render.last_scene || "starting"})
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {status.film_ready && status.film_url && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400">FULL 20M+ MASTER FILM (1080p 16:9)</span>
                  <a href="/api/animation/download/film" download className="text-xs font-medium text-amber-400 hover:underline">Download MP4</a>
                </div>
                <video src={status.film_url} controls className="w-full rounded-lg border border-border bg-black aspect-video" />
              </div>
            )}
            {status.animatic_ready && status.animatic_url && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-400">LOCKED ANIMATIC PRE-VIZ (720p)</span>
                  <a href="/api/animation/download/animatic" download className="text-xs font-medium text-sky-400 hover:underline">Download MP4</a>
                </div>
                <video src={status.animatic_url} controls className="w-full rounded-lg border border-border bg-black aspect-video" />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Locked Character Turnarounds & Continuity Lock */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Locked Character Turnaround Sheets & Continuity Bible</CardTitle>
          <CardDescription>SHA-256 Lock: {bible?.lock_sha256?.slice(0, 16) || "initializing..."} — guarantees zero costume/hair drift.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {[
            { key: "ari_turnaround.jpg", name: "ARI (12yo)", desc: "Mustard raincoat, dark hoodie trim, messy black hair" },
            { key: "mira_turnaround.jpg", name: "MIRA (15yo)", desc: "Sea-green raincoat, silver shell pendant necklace" },
            { key: "leena_turnaround.jpg", name: "LEENA (39yo)", desc: "Indigo knit cardigan, cream blouse, loose low bun" },
          ].map((c) => (
            <div key={c.key} className="overflow-hidden rounded-xl border border-border bg-background/60">
              <img src={`/api/animation/ref/${c.key}`} alt={c.name} className="aspect-video w-full object-cover bg-white" />
              <div className="p-3">
                <div className="font-semibold text-sm">{c.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{c.desc}</div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Locked Screenplay & Shot Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Locked 12-Sequence Animatic Timeline ({scenes.length} Scenes)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {scenes.map((sc) => (
              <Button
                key={sc.scene_id}
                size="sm"
                variant={sc.scene_id === selectedScene ? "default" : "outline"}
                onClick={() => setSelectedScene(sc.scene_id)}
              >
                {sc.scene_id.replace("scene_", "Sc ")} ({Math.round(sc.duration_sec)}s)
              </Button>
            ))}
          </div>

          {activeSceneObj && (
            <div className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{activeSceneObj.title}</h3>
                  <p className="text-xs text-muted-foreground">{activeSceneObj.location} • Starts at {Math.floor(activeSceneObj.start_sec / 60)}m{Math.round(activeSceneObj.start_sec % 60)}s</p>
                </div>
                <Badge variant="secondary">{activeSceneObj.shots.length} Locked Shots</Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {activeSceneObj.shots.map((sh) => (
                  <div key={sh.id} className="rounded-lg border border-border/60 bg-muted/20 p-2.5 text-xs space-y-1">
                    <div className="flex justify-between font-mono font-semibold text-amber-400">
                      <span>{sh.id}</span>
                      <span>{sh.dur}s</span>
                    </div>
                    <div className="text-muted-foreground">Env: {sh.env} • Shadow: {sh.shadows?.ari?.pose || sh.shadows?.ari?.mode || "follow"}</div>
                    {sh.dialogue && sh.dialogue.length > 0 && (
                      <div className="flex items-start gap-1 text-emerald-300">
                        <Volume2 className="size-3 mt-0.5 shrink-0" />
                        <span>{sh.dialogue.map((d) => `${d.char}: "${d.text}"`).join(" / ")}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
