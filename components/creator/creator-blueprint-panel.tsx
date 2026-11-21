"use client";

import React, { useState } from "react";
import { Bot, Check, Copy, FileText, Lightbulb, Loader2, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface AgenticResult {
  topic: string;
  video_type: string;
  research_facts: string[];
  script: {
    hook: string;
    body: string;
    cta: string;
    estimated_duration_sec: number;
    word_count: number;
  };
  title_variants: string[];
  tags: string[];
  thumbnail_concepts: Array<{
    headline: string;
    visual: string;
  }>;
}

export function CreatorBlueprintPanel() {
  const [topic, setTopic] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<AgenticResult | null>(null);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      toast.error("Please enter a video idea or topic.");
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch("/api/agentic/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          video_type: "short",
          provider: "gemini",
        }),
      });

      if (!res.ok) throw new Error("Failed to generate blueprint");
      const data = await res.json();
      setResult(data);
      toast.success("Autonomous content blueprint generated!");
    } catch {
      toast.error("Error generating AI script blueprint");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyText = (t: string, label: string) => {
    navigator.clipboard.writeText(t);
    toast.success(`Copied ${label} to clipboard!`);
  };

  return (
    <div className="rounded-2xl border bg-card/60 p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
            <Bot className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold">AI Script & Viral Blueprint Engine</h3>
            <p className="text-xs text-muted-foreground">
              Autonomous trend research, 60-second hooks, and thumbnail concepts powered by Gemini
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400 border border-emerald-500/20">
          Gemini 2.5 Flash
        </span>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Enter video concept (e.g. 5 GTA 6 secret features nobody noticed...)"
          disabled={isGenerating}
          className="h-10 text-xs flex-1"
        />
        <Button
          onClick={handleGenerate}
          disabled={isGenerating || !topic.trim()}
          className="h-10 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shrink-0"
        >
          {isGenerating ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Reasoning...
            </>
          ) : (
            <>
              <Wand2 className="size-3.5" /> Generate Blueprint
            </>
          )}
        </Button>
      </div>

      {result && (
        <div className="mt-4 rounded-xl border bg-background/50 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b pb-2">
            <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="size-3.5" /> Generated 60-Second Short Script
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyText(`${result.script.hook}\n\n${result.script.body}\n\n${result.script.cta}`, "Script")}
              className="h-7 text-[11px] gap-1 text-muted-foreground"
            >
              <Copy className="size-3" /> Copy Script
            </Button>
          </div>

          <div className="space-y-2">
            <p><strong className="text-foreground">Hook:</strong> <span className="text-muted-foreground">{result.script.hook}</span></p>
            <p><strong className="text-foreground">Body:</strong> <span className="text-muted-foreground">{result.script.body}</span></p>
            <p><strong className="text-foreground">CTA:</strong> <span className="text-muted-foreground">{result.script.cta}</span></p>
          </div>

          {result.title_variants?.length > 0 && (
            <div className="pt-2 border-t flex flex-wrap gap-1.5">
              {result.title_variants.map((v, i) => (
                <span
                  key={i}
                  onClick={() => copyText(v, "Title")}
                  className="cursor-pointer rounded-md bg-muted px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                >
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
