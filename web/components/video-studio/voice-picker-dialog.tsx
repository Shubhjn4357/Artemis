"use client";

import { useRef, useState } from "react";
import { Check, Play, Search, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { VoiceOption } from "@/lib/video-studio-types";

interface VoicePickerDialogProps {
  voices: VoiceOption[];
  selectedVoiceId: string;
  onSelect: (voice: VoiceOption) => void;
  disabled?: boolean;
}

export function VoicePickerDialog({
  voices,
  selectedVoiceId,
  onSelect,
  disabled = false,
}: VoicePickerDialogProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState<string>("All");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selected = voices.find((v) => v.voice_id === selectedVoiceId) ?? voices[0];
  const filtered = voices.filter((v) => {
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.language.toLowerCase().includes(q) ||
      v.accent.toLowerCase().includes(q) ||
      v.style.toLowerCase().includes(q);
    if (!matchQ) return false;
    if (langFilter === "All") return true;
    if (langFilter === "English") return v.language.toLowerCase().includes("english");
    if (langFilter === "Hinglish") return v.language.toLowerCase().includes("hinglish") || v.voice_id.startsWith("hi-");
    return !v.language.toLowerCase().includes("english") && !v.language.toLowerCase().includes("hinglish");
  });

  const togglePlay = async (v: VoiceOption) => {
    if (playingId === v.voice_id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) audioRef.current.pause();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    const sampleText =
      v.language.toLowerCase().includes("hinglish")
        ? "Namaste creator, dekho kaise yeh story natural aur fast lagti hai."
        : `Hi, I am ${v.name}. Here is how your story will sound.`;
    try {
      setPlayingId(v.voice_id);
      const res = await fetch("/api/voice/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sampleText,
          voice: v.voice_id,
          voice_id: v.voice_id,
        }),
      });
      const data = (await res.json()) as { audio_url?: string };
      if (!res.ok || !data.audio_url) throw new Error("No preview");
      const el = new Audio(data.audio_url);
      audioRef.current = el;
      el.onended = () => setPlayingId(null);
      await el.play();
    } catch {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(sampleText);
        utter.onend = () => setPlayingId(null);
        utter.onerror = () => setPlayingId(null);
        window.speechSynthesis.speak(utter);
      } else {
        setPlayingId(null);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className="w-full justify-between bg-background border-border h-10 px-2.5"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ backgroundColor: selected?.avatar_color ?? "#2563EB" }}
            >
              {selected?.initials ?? selected?.name.slice(0, 2).toUpperCase() ?? "AI"}
            </span>
            <span className="truncate text-xs font-medium">
              {selected ? `${selected.name} (${selected.language})` : "Select Voice"}
            </span>
          </span>
          <Badge variant="secondary" className="text-[10px] shrink-0">
            {voices.length} Voices
          </Badge>
        </Button>
      </DialogTrigger>

      <DialogContent className="bg-card text-card-foreground border-border max-w-xl">
        <DialogHeader>
          <DialogTitle>Narration Voice Library ({voices.length} Voices)</DialogTitle>
        </DialogHeader>

        <div className="space-y-2.5">
          <div className="relative">
            <Search className="size-4 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              placeholder="Search by name, language, accent, or style..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 bg-background border-border text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["All", "English", "Hinglish", "Global"].map((tab) => (
              <Button
                key={tab}
                type="button"
                size="sm"
                variant={langFilter === tab ? "default" : "outline"}
                className="h-7 px-2.5 text-[11px]"
                onClick={() => setLangFilter(tab)}
              >
                {tab}
              </Button>
            ))}
          </div>
        </div>

        <div className="max-h-[55vh] overflow-y-auto space-y-2 pr-1">
          {filtered.map((v) => {
            const isSelected = v.voice_id === selectedVoiceId;
            const isPlaying = playingId === v.voice_id;
            return (
              <div
                key={v.voice_id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors ${
                  isSelected ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(v);
                    setOpen(false);
                  }}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <span
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                    style={{ backgroundColor: v.avatar_color ?? "#2563EB" }}
                  >
                    {v.initials ?? v.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground truncate">{v.name}</span>
                      <Badge variant="outline" className="text-[10px]">{v.language}</Badge>
                      <Badge variant="secondary" className="text-[10px] capitalize">{v.style}</Badge>
                      {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">{v.description}</p>
                  </div>
                </button>

                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-8 shrink-0"
                  aria-label={`Preview ${v.name}`}
                  onClick={() => void togglePlay(v)}
                >
                  {isPlaying ? <Square className="size-3.5" /> : <Play className="size-3.5" />}
                </Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
