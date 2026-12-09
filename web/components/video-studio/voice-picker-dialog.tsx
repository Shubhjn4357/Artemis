"use client";

import { useRef, useState } from "react";
import { Check, Loader2, Play, Search, Sparkles, Square, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { VoiceOption } from "@/lib/video-studio-types";
import { voiceMatchesLanguage, voiceSampleForLanguage } from "@/lib/voice-catalog-fallback";

interface VoicePickerDialogProps {
  voices: VoiceOption[];
  selectedVoiceId: string;
  selectedLanguage?: string;
  includeAutoOption?: boolean;
  onSelect: (voice: VoiceOption) => void;
  disabled?: boolean;
}

export function VoicePickerDialog({
  voices,
  selectedVoiceId,
  selectedLanguage,
  includeAutoOption = false,
  onSelect,
  disabled = false,
}: VoicePickerDialogProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const languageScopedVoices = selectedLanguage
    ? voices.filter((v) => voiceMatchesLanguage(v, selectedLanguage))
    : voices;
  const activePool = languageScopedVoices.length > 0 ? languageScopedVoices : voices;

  const isAuto = includeAutoOption && selectedVoiceId === "auto";
  const selected = activePool.find((v) => v.voice_id === selectedVoiceId) ?? activePool[0];

  const filtered = activePool.filter((v) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      v.accent.toLowerCase().includes(q) ||
      v.style.toLowerCase().includes(q) ||
      v.gender.toLowerCase().includes(q)
    );
  });

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingId(null);
    setLoadingId(null);
  };

  const togglePlay = async (v: VoiceOption) => {
    if (playingId === v.voice_id || loadingId === v.voice_id) {
      stopAudio();
      return;
    }
    stopAudio();
    const sampleText = voiceSampleForLanguage(selectedLanguage || v.language, v.name);
    setLoadingId(v.voice_id);
    try {
      const res = await fetch("/api/voice/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: sampleText, voice: v.voice_id, voice_id: v.voice_id }),
      });
      const data = (await res.json()) as { audio_url?: string };
      if (!res.ok || !data.audio_url) throw new Error("No audio returned");
      const el = new Audio(data.audio_url);
      audioRef.current = el;
      setLoadingId(null);
      setPlayingId(v.voice_id);
      el.onended = () => setPlayingId(null);
      await el.play();
    } catch {
      setLoadingId(null);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(sampleText);
        setPlayingId(v.voice_id);
        utter.onend = () => setPlayingId(null);
        utter.onerror = () => setPlayingId(null);
        window.speechSynthesis.speak(utter);
      } else {
        setPlayingId(null);
      }
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) stopAudio(); }}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="flex-1 min-w-0 justify-between bg-background border-border h-10 px-2.5"
          >
            <span className="flex items-center gap-2 min-w-0">
              {isAuto ? (
                <Sparkles className="size-4 text-primary shrink-0" />
              ) : (
                <span
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: selected?.avatar_color ?? "#2563EB" }}
                >
                  {selected?.initials ?? "AI"}
                </span>
              )}
              <span className="truncate text-xs font-medium">
                {isAuto ? `Auto-Match (${selectedLanguage ?? "Language"})` : selected ? `${selected.name} · ${selected.accent}` : "Select Voice"}
              </span>
            </span>
            <Badge variant="secondary" className="text-[10px] shrink-0">
              {activePool.length} {selectedLanguage || "Voices"}
            </Badge>
          </Button>
        </DialogTrigger>

        <DialogContent className="bg-card text-card-foreground border-border max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Volume2 className="size-4 text-primary" />
              <span>
                {selectedLanguage
                  ? `${selectedLanguage} Voices (${activePool.length} Available)`
                  : `Narration Voice Library (${activePool.length} Voices)`}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="relative">
            <Search className="size-4 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              placeholder={`Search ${selectedLanguage || "language"} voices by name, gender, accent, or tone...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 bg-background border-border text-sm"
            />
          </div>

          <div className="max-h-[55vh] overflow-y-auto space-y-2 pr-1">
            {includeAutoOption && (
              <button
                type="button"
                onClick={() => {
                  onSelect({ ...(selected ?? activePool[0]), voice_id: "auto", name: "Auto-Match" });
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                  isAuto ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="size-4 text-primary" />
                  <div>
                    <p className="text-xs font-semibold">Auto-Match Selected Language</p>
                    <p className="text-[11px] text-muted-foreground">Automatically picks top neural voice for {selectedLanguage || "script"}.</p>
                  </div>
                </div>
                {isAuto && <Check className="size-3.5 text-primary shrink-0" />}
              </button>
            )}

            {filtered.map((v) => {
              const isSelected = !isAuto && v.voice_id === selectedVoiceId;
              const isPlaying = playingId === v.voice_id;
              const isLoading = loadingId === v.voice_id;
              return (
                <div
                  key={v.voice_id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                    isSelected ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-foreground truncate">{v.name}</span>
                        <Badge variant="outline" className="text-[10px]">{v.accent}</Badge>
                        <Badge variant="secondary" className="text-[10px] capitalize">{v.style}</Badge>
                        {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">{v.description}</p>
                    </div>
                  </button>

                  <Button
                    type="button"
                    size="sm"
                    variant={isPlaying ? "default" : "outline"}
                    className="h-8 shrink-0 px-2.5 text-[11px] gap-1"
                    aria-label={`Play preview of ${v.name}`}
                    onClick={() => void togglePlay(v)}
                  >
                    {isLoading ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : isPlaying ? (
                      <Square className="size-3" />
                    ) : (
                      <Play className="size-3" />
                    )}
                    <span>{isPlaying ? "Stop" : "Play"}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {selected && (
        <Button
          type="button"
          size="icon"
          variant={playingId === selected.voice_id ? "default" : "outline"}
          disabled={disabled}
          className="size-10 shrink-0 border-border"
          title={`Play preview of ${selected.name}`}
          aria-label={`Play selected voice ${selected.name}`}
          onClick={() => void togglePlay(selected)}
        >
          {loadingId === selected.voice_id ? (
            <Loader2 className="size-4 animate-spin" />
          ) : playingId === selected.voice_id ? (
            <Square className="size-3.5" />
          ) : (
            <Play className="size-3.5" />
          )}
        </Button>
      )}
    </div>
  );
}
