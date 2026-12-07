"use client";

import { useState } from "react";
import { Globe, Mic, Sparkles, Sliders } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TTSPanel } from "./tts-panel";
import { DubbingPanel } from "./dubbing-panel";
import { VoiceCloningPanel } from "./voice-cloning-panel";
import { AudioMasteringPanel } from "./audio-mastering-panel";

export function VoicePageContent() {
  const [activeTab, setActiveTab] = useState<"tts" | "cloning" | "mastering" | "dubbing">("tts");

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Page Header */}
      <div>
        <h1 className="font-bold text-2xl tracking-tight text-foreground">Voice Studio & Audio Suite</h1>
        <p className="text-sm text-muted-foreground">
          Neural voice synthesis, VoiceStudio reference cloning, 80/20 warmth vocal mastering, and multilingual dubbing.
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as any)}
        className="w-full"
      >
        <TabsList className="grid w-full max-w-2xl grid-cols-4">
          <TabsTrigger value="tts" className="gap-1.5 text-xs">
            <Mic className="size-3.5" /> Synthesis (TTS)
          </TabsTrigger>
          <TabsTrigger value="cloning" className="gap-1.5 text-xs">
            <Sparkles className="size-3.5" /> Voice Cloning
          </TabsTrigger>
          <TabsTrigger value="mastering" className="gap-1.5 text-xs">
            <Sliders className="size-3.5" /> 80/20 Mastering
          </TabsTrigger>
          <TabsTrigger value="dubbing" className="gap-1.5 text-xs">
            <Globe className="size-3.5" /> Dubbing
          </TabsTrigger>
        </TabsList>

        <div className="pt-4">
          <TabsContent value="tts" className="mt-0">
            <TTSPanel />
          </TabsContent>

          <TabsContent value="cloning" className="mt-0">
            <VoiceCloningPanel />
          </TabsContent>

          <TabsContent value="mastering" className="mt-0">
            <AudioMasteringPanel />
          </TabsContent>

          <TabsContent value="dubbing" className="mt-0">
            <DubbingPanel />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
