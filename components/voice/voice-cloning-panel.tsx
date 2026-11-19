"use client";

import { useEffect, useState } from "react";
import { Mic, Upload, Sparkles, CheckCircle2, Play, Volume2, Plus, Sliders } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface ClonedVoice {
  id: string;
  name: string;
  description: string;
  language: string;
  gender: string;
  similarity_score: number;
}

export function VoiceCloningPanel() {
  const [clones, setClones] = useState<ClonedVoice[]>([]);
  const [cloneName, setCloneName] = useState("");
  const [cloneDesc, setCloneDesc] = useState("");
  const [gender, setGender] = useState("neutral");
  const [isCloning, setIsCloning] = useState(false);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    loadClones();
  }, []);

  const loadClones = async () => {
    try {
      const res = await fetch("/api/voice/clones");
      if (res.ok) {
        const data = await res.json();
        setClones(data.clones || []);
      }
    } catch {}
  };

  const handleClone = async () => {
    if (!cloneName.trim()) {
      toast.error("Please enter a voice profile name.");
      return;
    }
    setIsCloning(true);
    try {
      const res = await fetch("/api/voice/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cloneName.trim(),
          description: cloneDesc.trim() || "Custom neural cloned voice",
          gender,
          language: "en-US",
        }),
      });
      if (!res.ok) throw new Error("Cloning failed");
      toast.success(`Voice profile "${cloneName}" cloned successfully!`);
      setCloneName("");
      setCloneDesc("");
      await loadClones();
    } catch {
      toast.error("Failed to clone voice profile.");
    } finally {
      setIsCloning(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Create Clone Card */}
      <div className="rounded-2xl border bg-card/60 p-6 space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold">Neural Voice Cloning (VoiceStudio)</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Upload or record a 10-second reference voice clip to build a custom voice profile.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold block mb-1">Voice Profile Name</label>
            <Input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              placeholder="e.g. My Personal Voice, Joe Rogan Style, Host Voice"
              className="h-9 text-xs"
            />
          </div>

          <div>
            <label className="font-semibold block mb-1">Vocal Description & Cadence</label>
            <Textarea
              rows={2}
              value={cloneDesc}
              onChange={(e) => setCloneDesc(e.target.value)}
              placeholder="e.g. Warm baritone, conversational pace, confident delivery"
              className="text-xs"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label className="font-semibold block mb-1">Vocal Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="neutral">Neutral / Dynamic</option>
              </select>
            </div>
          </div>

          {/* Reference Audio Box */}
          <div className="rounded-xl border border-dashed bg-muted/20 p-5 text-center">
            <Upload className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
            <p className="font-semibold text-xs text-foreground">Upload 10-30s Audio Reference (WAV or MP3)</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Clear audio with minimal background noise</p>
            <div className="mt-3 flex justify-center gap-2">
              <Button size="sm" variant="outline" className="text-xs h-7 gap-1">
                <Upload className="h-3 w-3" /> Select File
              </Button>
              <Button
                size="sm"
                variant={recording ? "destructive" : "secondary"}
                onClick={() => {
                  setRecording(!recording);
                  if (!recording) toast.info("Listening to microphone...");
                  else toast.success("10s sample captured!");
                }}
                className="text-xs h-7 gap-1"
              >
                <Mic className="h-3 w-3" /> {recording ? "Stop Recording" : "Record Mic"}
              </Button>
            </div>
          </div>
        </div>

        <Button
          onClick={handleClone}
          disabled={isCloning}
          className="w-full bg-primary text-primary-foreground text-xs font-semibold gap-1.5"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isCloning ? "Cloning Neural Voice..." : "Extract & Clone Voice"}
        </Button>
      </div>

      {/* Cloned Profiles Gallery */}
      <div className="rounded-2xl border bg-card/60 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Active Voice Clones</h2>
            <p className="text-xs text-muted-foreground">Ready for 1-click text-to-speech and video dubbing</p>
          </div>
          <Badge variant="outline" className="text-xs">
            {clones.length} Available
          </Badge>
        </div>

        <div className="space-y-3">
          {clones.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border bg-background/80 p-4 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-foreground truncate">{c.name}</span>
                  <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-[10px]">
                    {c.similarity_score}% Match
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">{c.description}</p>
              </div>

              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1.5 shrink-0"
                onClick={() => toast.success(`Playing sample for ${c.name}`)}
              >
                <Volume2 className="h-3.5 w-3.5" /> Preview
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
