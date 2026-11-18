"use client";

import { useState } from "react";
import {
  Sparkles,
  Zap,
  Layers,
  MoveRight,
  RotateCw,
  Film,
  Check,
  Clock,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface TransitionItem {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: typeof Film;
  defaultDuration: number;
}

export const TRANSITION_LIBRARY: TransitionItem[] = [
  { id: "cut", name: "Hard Cut", description: "Instantaneous razor cut with zero delay", category: "Basic", icon: Zap, defaultDuration: 0.0 },
  { id: "crossfade", name: "Crossfade", description: "Smooth dissolve blending outgoing and incoming scenes", category: "Dissolve", icon: Layers, defaultDuration: 0.35 },
  { id: "dip_black", name: "Dip to Black", description: "Cinematic chapter fade to solid darkness then fade in", category: "Fade", icon: Film, defaultDuration: 0.40 },
  { id: "dip_white", name: "Dip to White (Flash)", description: "High-energy white burst transition between viral moments", category: "Fade", icon: Sparkles, defaultDuration: 0.25 },
  { id: "zoom_in", name: "Zoom Punch In", description: "Dynamic camera punch-in to emphasize critical statements", category: "Motion", icon: Sparkles, defaultDuration: 0.30 },
  { id: "zoom_out", name: "Zoom Pullback", description: "Rapid camera pullback revealing full scene context", category: "Motion", icon: Sparkles, defaultDuration: 0.30 },
  { id: "glitch", name: "Digital Glitch", description: "Chromatic RGB split and pixel displacement burst", category: "Stylized", icon: Zap, defaultDuration: 0.25 },
  { id: "whip_left", name: "Whip Pan Left", description: "High-speed directional whip motion blur sliding left", category: "Whip", icon: MoveRight, defaultDuration: 0.28 },
  { id: "whip_right", name: "Whip Pan Right", description: "High-speed directional whip motion blur sliding right", category: "Whip", icon: MoveRight, defaultDuration: 0.28 },
  { id: "slide_up", name: "Slide Push Up", description: "Smooth vertical push transition moving upward", category: "Slide", icon: Layers, defaultDuration: 0.30 },
  { id: "wipe_left", name: "Horizontal Wipe", description: "Crisp directional line wipe sweeping across frame", category: "Wipe", icon: Layers, defaultDuration: 0.32 },
  { id: "spin", name: "Clock Spin", description: "Radial rotating sweep transition for fast time progression", category: "Motion", icon: RotateCw, defaultDuration: 0.35 },
];

interface TransitionLibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedTransition: string;
  duration: number;
  onSelect: (transitionId: string, durationSec: number) => void;
}

export function TransitionLibraryDialog({
  open,
  onOpenChange,
  selectedTransition,
  duration,
  onSelect,
}: TransitionLibraryDialogProps) {
  const [currentId, setCurrentId] = useState(selectedTransition || "crossfade");
  const [currentDur, setCurrentDur] = useState(duration || 0.35);
  const [activeCategory, setActiveCategory] = useState("All");

  const categories = ["All", "Basic", "Dissolve", "Fade", "Motion", "Whip", "Slide", "Stylized"];
  const filtered = activeCategory === "All"
    ? TRANSITION_LIBRARY
    : TRANSITION_LIBRARY.filter((item) => item.category === activeCategory);

  const handleApply = () => {
    onSelect(currentId, currentDur);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl rounded-2xl border-border bg-card p-6 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold">
                <Sparkles className="size-5 text-amber-500" />
                Transition Library
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                Apply hardware-accelerated transitions and cinematic cut transitions between clips.
              </DialogDescription>
            </div>
            <Badge variant="outline" className="border-amber-500/40 text-amber-500">
              12 Cinematic Presets
            </Badge>
          </div>
        </DialogHeader>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5 border-b border-border/60 pb-3">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-all",
                activeCategory === cat
                  ? "bg-foreground text-background shadow"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Transition Grid */}
        <div className="grid max-h-[340px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
          {filtered.map((item) => {
            const isSelected = item.id === currentId;
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => {
                  setCurrentId(item.id);
                  if (item.defaultDuration > 0) {
                    setCurrentDur(item.defaultDuration);
                  }
                }}
                className={cn(
                  "relative flex cursor-pointer flex-col justify-between rounded-xl border p-3 transition-all",
                  isSelected
                    ? "border-amber-500 bg-amber-500/10 shadow-md ring-1 ring-amber-500"
                    : "border-border/70 bg-muted/20 hover:border-border hover:bg-muted/40"
                )}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className={cn("flex size-7 items-center justify-center rounded-lg", isSelected ? "bg-amber-500 text-white" : "bg-muted text-foreground")}>
                      <Icon className="size-4" />
                    </div>
                    {isSelected && (
                      <div className="flex size-5 items-center justify-center rounded-full bg-amber-500 text-white">
                        <Check className="size-3" />
                      </div>
                    )}
                  </div>
                  <h4 className="mt-2 text-xs font-bold">{item.name}</h4>
                  <p className="mt-1 line-clamp-2 text-[10px] text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="rounded bg-muted/60 px-1.5 py-0.5">{item.category}</span>
                  <span>{item.defaultDuration > 0 ? `${item.defaultDuration}s` : "Instant"}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Transition Duration Scrubber */}
        <div className="mt-2 rounded-xl border border-border/70 bg-muted/30 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="size-3.5 text-muted-foreground" />
              Transition Duration
            </span>
            <span className="font-mono text-xs font-bold text-amber-500">
              {currentId === "cut" ? "Instant (0.00s)" : `${currentDur.toFixed(2)}s`}
            </span>
          </div>
          <Slider
            disabled={currentId === "cut"}
            min={0.15}
            max={1.0}
            step={0.05}
            value={[currentDur]}
            onValueChange={(val) => setCurrentDur(val[0])}
            className="mt-2"
          />
        </div>

        {/* Modal Action Footer */}
        <div className="mt-2 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleApply} className="bg-amber-500 text-black hover:bg-amber-400 font-semibold">
            Apply Transition
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
