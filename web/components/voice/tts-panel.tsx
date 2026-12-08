"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Mic, Play, Pause, RotateCcw, Volume2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  type VoiceProfile,
  getVoiceProfiles,
  synthesizeVoice,
} from "@/lib/api-voice";

export function TTSPanel() {
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>("en-US-ChristopherNeural");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [text, setText] = useState<string>(
    "Welcome to SupoClip! This is a state-of-the-art neural voice synthesis engine running locally on your machine with zero cloud latency."
  );
  const [rate, setRate] = useState<number>(0);
  const [pitch, setPitch] = useState<number>(0);
  const [volume, setVolume] = useState<number>(100);
  const [style, setStyle] = useState<string>("conversational");
  const [synthesizing, setSynthesizing] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [duration, setDuration] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    getVoiceProfiles().then((list) => {
      setVoices(list);
      if (list.length > 0 && !selectedVoiceId) {
        setSelectedVoiceId(list[0].id);
      }
    });
  }, [selectedVoiceId]);

  const matchesLang = (v: VoiceProfile, langCode: string) => {
    if (langCode === "all") return true;
    const low = v.language.toLowerCase();
    const idLow = (v.id || "").toLowerCase();
    return low.startsWith(langCode.toLowerCase()) || idLow.startsWith(`${langCode.toLowerCase()}-`);
  };

  useEffect(() => {
    if (selectedLanguage !== "all" && voices.length > 0) {
      const match = voices.find((v) => matchesLang(v, selectedLanguage));
      if (match) {
        setSelectedVoiceId(match.id);
      }
    }
  }, [selectedLanguage, voices]);

  const filteredVoices = voices.filter((v) => matchesLang(v, selectedLanguage));

  const selectedVoice = voices.find((v) => v.id === selectedVoiceId) || voices[0];

  const handleSynthesize = async () => {
    if (!text.trim()) {
      toast.error("Please enter some text to synthesize");
      return;
    }
    setSynthesizing(true);
    try {
      const res = await synthesizeVoice({
        text,
        voice_id: selectedVoiceId,
        rate,
        pitch,
        volume,
        style,
      });
      if (res.audio_url) {
        setAudioUrl(res.audio_url);
      }
      setDuration(res.duration);
      toast.success(`Voice synthesized successfully (${res.duration.toFixed(1)}s)`);
    } catch {
      toast.error("Failed to synthesize voice");
    } finally {
      setSynthesizing(false);
    }
  };

  const togglePlayback = () => {
    if (audioRef.current && audioUrl) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    } else {
      // Browser speech synthesis test
      handleSynthesize();
    }
  };

  const handlePromptInspiration = () => {
    const hooks = [
      "Wait! Did you know that 99% of people have no idea this simple trick exists?",
      "Here is the secret algorithm strategy that top creators use to get millions of views.",
      "Stop scrolling! This 10-second habit will literally change how your brain processes focus.",
    ];
    setText(hooks[Math.floor(Math.random() * hooks.length)]);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Script & Synthesis Controls */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Mic className="size-4 text-emerald-500" /> Script Editor
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePromptInspiration}
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Wand2 className="size-3" /> Viral Hooks
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Enter script text or dialogue..."
                rows={5}
                className="resize-none text-sm"
              />
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>{text.split(/\s+/).filter(Boolean).length} words</span>
                <span>~{(text.split(/\s+/).filter(Boolean).length / 2.5).toFixed(1)}s estimated duration</span>
              </div>
            </div>

            {/* Voice & Language Selectors */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Language Filter</Label>
                <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="All Languages" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Languages</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="hi">Hindi (हिंदी)</SelectItem>
                    <SelectItem value="es">Spanish (Español)</SelectItem>
                    <SelectItem value="fr">French (Français)</SelectItem>
                    <SelectItem value="de">German (Deutsch)</SelectItem>
                    <SelectItem value="ja">Japanese (日本語)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Voice Profile</Label>
                <Select value={selectedVoiceId} onValueChange={setSelectedVoiceId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Select Voice" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredVoices.map((v) => (
                      <SelectItem key={v.id} value={v.id} className="text-xs">
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Pitch & Speed Knobs */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span>Speed ({rate > 0 ? `+${rate}` : rate}%)</span>
                </div>
                <Slider min={-40} max={40} step={5} value={[rate]} onValueChange={([v]) => setRate(v)} />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span>Pitch ({pitch > 0 ? `+${pitch}` : pitch}%)</span>
                </div>
                <Slider min={-30} max={30} step={5} value={[pitch]} onValueChange={([v]) => setPitch(v)} />
              </div>
            </div>

            <Button onClick={handleSynthesize} disabled={synthesizing} className="w-full gap-2">
              {synthesizing ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {synthesizing ? "Synthesizing Speech..." : "Generate Voice Preview"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Right Column: Audio Preview & Waveform */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <Card className="h-full flex flex-col justify-between">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Volume2 className="size-4 text-emerald-500" /> Audio Waveform Preview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{selectedVoice?.name}</span>
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                  {selectedVoice?.language}
                </span>
              </div>

              {/* Animated / Simulated Audio Waveform */}
              <div className="flex h-28 items-center justify-center gap-1 rounded-xl border bg-muted/30 p-4">
                {Array.from({ length: 32 }).map((_, i) => {
                  const height = isPlaying
                    ? Math.max(12, Math.sin(i * 0.4 + Date.now() * 0.005) * 80 + 20)
                    : 14 + ((i * 17) % 36);
                  return (
                    <div
                      key={i}
                      className="w-1.5 rounded-full bg-emerald-500/80 transition-all duration-150"
                      style={{ height: `${height}%` }}
                    />
                  );
                })}
              </div>

              {audioUrl && (
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onEnded={() => setIsPlaying(false)}
                  className="hidden"
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t pt-3">
              <Button variant="outline" size="sm" onClick={togglePlayback} className="gap-1.5 text-xs">
                {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {isPlaying ? "Pause" : "Play Speech"}
              </Button>

              {audioUrl && (
                <Button variant="ghost" size="sm" asChild className="gap-1 text-xs">
                  <a href={audioUrl} download="voice_preview.mp3">
                    <Download className="size-3.5" /> Download Audio
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
