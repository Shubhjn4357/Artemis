"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Bot,
  Video,
  FileText,
  Lightbulb,
  Image as ImageIcon,
  CheckCircle2,
  Copy,
  ArrowRight,
  TrendingUp,
  Cpu,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppShell } from "@/components/app/app-shell";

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
    color_scheme: string;
    prompt: string;
  }>;
  seo_score: number;
}

export default function AiCreatorPage() {
  const [topic, setTopic] = useState("");
  const [videoType, setVideoType] = useState<"short" | "long">("short");
  const [provider, setProvider] = useState<"gemini" | "deepseek" | "claude" | "ollama">("gemini");
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [result, setResult] = useState<AgenticResult | null>(null);

  const steps = [
    "1. Fact & Trend Research",
    "2. Hook & Script Generation",
    "3. Title & Tag Optimization",
    "4. Thumbnail Ideation",
  ];

  const handleGenerate = async () => {
    if (!topic.trim()) {
      toast.error("Please enter a topic or video idea.");
      return;
    }
    setIsGenerating(true);
    setActiveStep(1);

    try {
      const stepTimer = setInterval(() => {
        setActiveStep((s) => (s < 4 ? s + 1 : s));
      }, 700);

      const res = await fetch("/api/agentic/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          video_type: videoType,
          provider: provider,
        }),
      });

      clearInterval(stepTimer);
      if (!res.ok) throw new Error("Failed to generate content plan");
      const data = await res.json();
      setResult(data);
      setActiveStep(4);
      toast.success("Autonomous content blueprint generated!");
    } catch {
      toast.error("Error executing agentic studio workflow.");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  return (
    <AppShell>
      <main className="mx-auto max-w-5xl px-6 py-10 w-full">
        {/* Header */}
        <div className="mb-8 border-b pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-3xl font-extrabold tracking-tight">AI Agent Studio (YAAS)</h1>
                <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                  7 Autonomous Agents
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Type an idea. Get research facts, viral hook script, 6 CTR titles, tags, and thumbnail prompts.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">LLM Engine:</span>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as any)}
                className="rounded-lg border bg-background px-2.5 py-1 text-xs font-semibold"
              >
                <option value="gemini">Google Gemini 2.5</option>
                <option value="deepseek">DeepSeek V3 (AutoShorts)</option>
                <option value="claude">Anthropic Claude</option>
                <option value="ollama">Local Ollama</option>
              </select>
            </div>
          </div>
        </div>

        {/* Input Card */}
        <div className="rounded-2xl border bg-card/60 p-6 shadow-sm mb-8">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2">
            What video do you want to create?
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. 2-Minute Habit That Beats Procrastination or Why AI Changes Video Editing"
              className="text-sm h-11 flex-1"
              onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
            />
            <div className="flex gap-2">
              <div className="inline-flex rounded-xl border bg-muted/40 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setVideoType("short")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    videoType === "short" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Short 9:16
                </button>
                <button
                  type="button"
                  onClick={() => setVideoType("long")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    videoType === "long" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Long 16:9
                </button>
              </div>
              <Button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="h-11 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Create Video Plan
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Stepper indicator during generation */}
          {isGenerating && (
            <div className="mt-6 border-t pt-4">
              <p className="text-xs font-semibold text-primary mb-2 flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 animate-pulse" />
                Agents Active in Pipeline...
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {steps.map((st, i) => (
                  <div
                    key={i}
                    className={`rounded-lg border px-3 py-2 text-[11px] flex items-center gap-2 ${
                      activeStep > i ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-muted/20 text-muted-foreground"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{st}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Results Workspace */}
        {result && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Autonomous Production Blueprint</h2>
              <Badge variant="outline" className="text-xs text-emerald-400 border-emerald-500/30">
                SEO Score: {result.seo_score}/100
              </Badge>
            </div>

            <Tabs defaultValue="script" className="w-full">
              <TabsList className="grid w-full grid-cols-4 max-w-lg">
                <TabsTrigger value="script" className="text-xs gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Script
                </TabsTrigger>
                <TabsTrigger value="titles" className="text-xs gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5" /> 6 Titles
                </TabsTrigger>
                <TabsTrigger value="thumbnails" className="text-xs gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5" /> Thumbnails
                </TabsTrigger>
                <TabsTrigger value="research" className="text-xs gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5" /> Facts
                </TabsTrigger>
              </TabsList>

              {/* Script Tab */}
              <TabsContent value="script" className="mt-4">
                <div className="rounded-2xl border bg-card/60 p-6 space-y-5">
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                    <span className="text-xs font-bold text-primary uppercase tracking-wider block mb-1">
                      Viral Hook (0:00 - 0:05)
                    </span>
                    <p className="text-sm font-semibold text-foreground leading-relaxed">
                      &quot;{result.script.hook}&quot;
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
                      Narrative Body ({result.script.estimated_duration_sec}s · {result.script.word_count} words)
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line bg-muted/20 p-4 rounded-xl border">
                      {result.script.body}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-muted/30 p-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                      Call to Action (CTA)
                    </span>
                    <p className="text-sm text-foreground">{result.script.cta}</p>
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        copyToClipboard(
                          `${result.script.hook}\n\n${result.script.body}\n\n${result.script.cta}`,
                          "Full Script"
                        )
                      }
                      className="gap-1.5 text-xs"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Script
                    </Button>
                    <Link href={`/voice?script=${encodeURIComponent(result.script.body)}`}>
                      <Button size="sm" className="gap-1.5 text-xs bg-primary text-primary-foreground">
                        Synthesize in Voice Studio <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </TabsContent>

              {/* 6 Titles Tab */}
              <TabsContent value="titles" className="mt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.title_variants.map((t, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border bg-card/60 p-4 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                    >
                      <div>
                        <span className="text-[10px] font-semibold text-primary uppercase">
                          Variant #{idx + 1}
                        </span>
                        <p className="text-xs font-semibold text-foreground mt-1">{t}</p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => copyToClipboard(t, "Title")}
                        className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </TabsContent>

              {/* Thumbnails Tab */}
              <TabsContent value="thumbnails" className="mt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {result.thumbnail_concepts.map((th, idx) => (
                    <div key={idx} className="rounded-2xl border bg-card/60 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary">Concept #{idx + 1}</span>
                        <Badge variant="outline" className="text-[10px]">{th.color_scheme}</Badge>
                      </div>
                      <div className="aspect-video rounded-xl bg-muted/40 border border-dashed flex flex-col items-center justify-center p-4 text-center">
                        <span className="text-base font-extrabold text-foreground">{th.headline}</span>
                        <p className="text-xs text-muted-foreground mt-1 max-w-xs">{th.visual}</p>
                      </div>
                      <div className="rounded-lg bg-muted/20 p-2.5 text-[11px] font-mono text-muted-foreground">
                        <p className="line-clamp-2">{th.prompt}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-xs gap-1.5"
                        onClick={() => copyToClipboard(th.prompt, "Image Generation Prompt")}
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy Image Prompt
                      </Button>
                    </div>
                  ))}
                </div>
              </TabsContent>

              {/* Research Facts Tab */}
              <TabsContent value="research" className="mt-4">
                <div className="rounded-2xl border bg-card/60 p-6 space-y-3">
                  <h3 className="text-sm font-bold text-foreground">Verified Empirical Facts</h3>
                  <ul className="space-y-2.5">
                    {result.research_facts.map((fact, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-foreground/90">{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>
    </AppShell>
  );
}
