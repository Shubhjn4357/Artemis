"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Globe, Languages, Loader2, Play, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  type DubbingJob,
  type VoiceProfile,
  createDubbingJob,
  getDubbingJobs,
  getVoiceProfiles,
  SUPPORTED_LANGUAGES,
} from "@/lib/api-voice";

export function DubbingPanel() {
  const [jobs, setJobs] = useState<DubbingJob[]>([]);
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [title, setTitle] = useState("Viral Short Dub");
  const [mediaUrl, setMediaUrl] = useState("");
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("es");
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const [keepBgMusic, setKeepBgMusic] = useState(true);
  const [duckingLevel, setDuckingLevel] = useState(20);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    getVoiceProfiles().then((list) => {
      setVoices(list);
      const matching = list.find((v) => v.language.toLowerCase().startsWith(targetLang.toLowerCase()));
      if (matching) setSelectedVoiceId(matching.id);
    });
    getDubbingJobs().then(setJobs);
  }, [targetLang]);

  const targetVoices = voices.filter((v) =>
    v.language.toLowerCase().startsWith(targetLang.toLowerCase())
  );

  const handleStartDubbing = async () => {
    if (!selectedVoiceId && targetVoices.length > 0) {
      setSelectedVoiceId(targetVoices[0].id);
    }
    setIsSubmitting(true);
    try {
      const job = await createDubbingJob({
        title: title || "Multilingual Dub",
        source_media_url: mediaUrl || "sample.mp4",
        source_lang: sourceLang,
        target_lang: targetLang,
        voice_id: selectedVoiceId || targetVoices[0]?.id || "en-US-ChristopherNeural",
        keep_bg_music: keepBgMusic,
        ducking_level: duckingLevel,
      });
      setJobs((prev) => [job, ...prev]);
      toast.success("Multilingual dubbing job dispatched!");
    } catch {
      toast.error("Failed to start dubbing job");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Dubbing Setup Card */}
      <div className="flex flex-col gap-4 lg:col-span-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Languages className="size-4 text-emerald-500" /> New Dubbing Job
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Job Title / Project Reference</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Hindi Dub - Ep 1"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Original Language</Label>
                <Select value={sourceLang} onValueChange={setSourceLang}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <SelectItem key={lang.code} value={lang.code} className="text-xs">
                        {lang.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Target Dub Language</Label>
                <Select value={targetLang} onValueChange={setTargetLang}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <SelectItem key={lang.code} value={lang.code} className="text-xs">
                        {lang.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Target Voice Actor</Label>
              <Select value={selectedVoiceId} onValueChange={setSelectedVoiceId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select target voice" />
                </SelectTrigger>
                <SelectContent>
                  {targetVoices.map((v) => (
                    <SelectItem key={v.id} value={v.id} className="text-xs">
                      {v.name}
                    </SelectItem>
                  ))}
                  {targetVoices.length === 0 && (
                    <SelectItem value="default" disabled className="text-xs">
                      No specific voice, using system fallback
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3 rounded-lg border p-3 bg-muted/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-xs">Retain Background Music & SFX</p>
                  <p className="text-[11px] text-muted-foreground">Keep original audio bed under voice</p>
                </div>
                <Switch checked={keepBgMusic} onCheckedChange={setKeepBgMusic} />
              </div>

              {keepBgMusic && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs">
                    <span>Music Ducking Volume</span>
                    <span className="font-mono text-emerald-500">{duckingLevel}%</span>
                  </div>
                  <Slider
                    min={5}
                    max={50}
                    step={5}
                    value={[duckingLevel]}
                    onValueChange={([val]) => setDuckingLevel(val)}
                  />
                </div>
              )}
            </div>

            <Button onClick={handleStartDubbing} disabled={isSubmitting} className="w-full gap-2">
              {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : <Globe className="size-4" />}
              {isSubmitting ? "Starting Dubbing..." : "Start Multilingual Dub"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Dubbing Jobs Queue */}
      <div className="flex flex-col gap-4 lg:col-span-6">
        <Card className="h-full">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Active Dubbing Queue</span>
              <Badge variant="outline" className="font-mono text-xs">
                {jobs.length} jobs
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-2 rounded-xl border border-border p-3 bg-card shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-xs text-foreground">{job.title}</h4>
                    <p className="text-[11px] text-muted-foreground capitalize">
                      {job.source_lang} &rarr; {job.target_lang}
                    </p>
                  </div>
                  <Badge variant={job.status === "completed" ? "default" : "secondary"} className="text-[10px]">
                    {job.status}
                  </Badge>
                </div>

                <div className="space-y-1">
                  <Progress value={job.status === "completed" ? 100 : job.progress} className="h-1.5" />
                  <span className="text-[10px] text-muted-foreground flex justify-between">
                    <span>{job.status === "completed" ? "Ready to preview" : "Translating & synthesizing"}</span>
                    <span>{job.status === "completed" ? "100%" : `${job.progress}%`}</span>
                  </span>
                </div>
              </div>
            ))}

            {jobs.length === 0 && (
              <div className="py-12 text-center text-xs text-muted-foreground">
                No dubbing jobs yet. Select languages and click &quot;Start Multilingual Dub&quot;.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
