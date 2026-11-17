"use client";

import { useState } from "react";
import { Globe, Mic, Sparkles } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TTSPanel } from "./tts-panel";
import { DubbingPanel } from "./dubbing-panel";

export function VoicePageContent() {
  const [activeTab, setActiveTab] = useState<"tts" | "dubbing">("tts");

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Page Header */}
      <div>
        <h1 className="font-bold text-2xl tracking-tight text-foreground">Voice Studio & Dubbing</h1>
        <p className="text-sm text-muted-foreground">
          Local-first neural voice synthesis, viral hook narration, and automated multilingual dubbing.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as "tts" | "dubbing")} className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="tts" className="gap-2 text-xs">
            <Mic className="size-3.5" /> Voice Synthesis (TTS)
          </TabsTrigger>
          <TabsTrigger value="dubbing" className="gap-2 text-xs">
            <Globe className="size-3.5" /> Multilingual Dubbing
          </TabsTrigger>
        </TabsList>

        <div className="pt-4">
          <TabsContent value="tts" className="mt-0">
            <TTSPanel />
          </TabsContent>

          <TabsContent value="dubbing" className="mt-0">
            <DubbingPanel />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
