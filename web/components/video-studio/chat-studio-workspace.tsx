"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clock, Download, Globe, History, Link2, Loader2, MessageSquarePlus, Paperclip, Send, Settings2, Sparkles, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { ExportCenterDialog } from "@/components/video-studio/export-center-dialog";
import { ProductionPlanCard } from "@/components/video-studio/production-plan-card";
import { StudioSettingsPanel } from "@/components/video-studio/studio-settings-panel";
import { pickBestVoiceForLanguage } from "@/lib/voice-catalog-fallback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_CAPTION_STYLES, DEFAULT_STYLES, DEFAULT_VOICES } from "@/lib/studio-registries-fallback";
import type {
  CaptionStyleItem,
  ChatMessageItem,
  StoryPlanPreview,
  StyleTemplateItem,
  VideoProductionConfig,
  VideoProjectItem,
  VideoVersionItem,
  VoiceOption,
} from "@/lib/video-studio-types";

const DEFAULT_CONFIG: VideoProductionConfig = {
  duration: { mode: "auto", preset: null, seconds: null },
  aspect_ratio: "16:9",
  quality: "standard",
  voice: {
    voice_id: "en-US-GuyNeural",
    language: "English",
    speaking_rate: 1.0,
    delivery: "conversational",
    authorized_clone: false,
  },
  visual_style: { template_id: "paper_billions_comedy", pacing_mode: "snappy_1_5s" },
  subtitles: { enabled: true, language: "English", mode: "burned_in", caption_style_id: "kinetic_yellow_pop" },
  music_enabled: true,
  workflow_mode: "assisted",
};

const QUICK_PROMPTS = [
  "Create a 2-minute 16:9 comedic 2D cartoon explainer on why giant tech empires rise and fall.",
  "Make a 3-minute animated history map story on how the Maratha Empire expanded across India.",
  "Build a 5-minute 16:9 Hinglish misty mountain documentary on lost Himalayan kingdoms with calm dramatic narration.",
];

export function ChatStudioWorkspace({ initialStyle }: { initialStyle?: string }) {
  const [projects, setProjects] = useState<VideoProjectItem[]>([]);
  const [activeProject, setActiveProject] = useState<VideoProjectItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [versions, setVersions] = useState<VideoVersionItem[]>([]);
  const [voices, setVoices] = useState<VoiceOption[]>(DEFAULT_VOICES);
  const [styles, setStyles] = useState<StyleTemplateItem[]>(DEFAULT_STYLES);
  const [captionStyles, setCaptionStyles] = useState<CaptionStyleItem[]>(DEFAULT_CAPTION_STYLES);
  const [draftConfig, setDraftConfig] = useState<VideoProductionConfig>({
    ...DEFAULT_CONFIG,
    visual_style: { template_id: initialStyle || "paper_billions_comedy" },
  });
  const [composerText, setComposerText] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [showRefInput, setShowRefInput] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const safeJson = async (res: Response) => {
    const raw = await res.text();
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { error: raw.slice(0, 220) || `HTTP ${res.status}` };
    }
  };

  const loadProject = useCallback(async (projectId: string) => {
    const res = await fetch(`/api/video-projects/${projectId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      project?: VideoProjectItem;
      messages?: ChatMessageItem[];
      versions?: VideoVersionItem[];
    };
    if (data.project) {
      setActiveProject(data.project);
      setDraftConfig(data.project.config);
      if (typeof window !== "undefined") {
        localStorage.setItem("artemis_active_studio_project", data.project.id);
        try {
          localStorage.setItem(
            "artemis_studio_snapshot",
            JSON.stringify({
              project: data.project,
              messages: data.messages ?? [],
              versions: data.versions ?? [],
            })
          );
        } catch {
          // ignore storage quota errors
        }
      }
    }
    setMessages(data.messages ?? []);
    setVersions(data.versions ?? []);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const snapRaw = localStorage.getItem("artemis_studio_snapshot");
      if (snapRaw) {
        const snap = JSON.parse(snapRaw) as {
          project?: VideoProjectItem;
          messages?: ChatMessageItem[];
          versions?: VideoVersionItem[];
        };
        if (snap.project) {
          setActiveProject(snap.project);
          setDraftConfig(snap.project.config);
          setMessages(snap.messages ?? []);
          setVersions(snap.versions ?? []);
        }
      }
    } catch {
      // ignore invalid cache
    }
  }, []);

  const loadRegistries = useCallback(async () => {
    try {
      const [vRes, sRes, cRes, pRes] = await Promise.all([
        fetch("/api/voices/registry", { cache: "no-store" }),
        fetch("/api/styles/registry", { cache: "no-store" }),
        fetch("/api/captions/registry", { cache: "no-store" }),
        fetch("/api/video-projects", { cache: "no-store" }),
      ]);
      if (vRes.ok) {
        const list = ((await vRes.json()) as { voices?: VoiceOption[] }).voices ?? [];
        if (list.length > 0) setVoices(list);
      }
      if (sRes.ok) {
        const list = ((await sRes.json()) as { styles?: StyleTemplateItem[] }).styles ?? [];
        if (list.length > 0) setStyles(list);
      }
      if (cRes.ok) {
        const list = ((await cRes.json()) as { captions?: CaptionStyleItem[] }).captions ?? [];
        if (list.length > 0) setCaptionStyles(list);
      }
      if (pRes.ok) {
        const list = ((await pRes.json()) as { projects?: VideoProjectItem[] }).projects ?? [];
        setProjects(list);
        const savedId = typeof window !== "undefined" ? localStorage.getItem("artemis_active_studio_project") : null;
        const target = list.find((p) => p.id === savedId) ?? list[0];
        if (target) {
          void loadProject(target.id);
        }
      }
    } catch {
      // Retain built-in DEFAULT_VOICES, DEFAULT_STYLES, DEFAULT_CAPTION_STYLES when backend is warming up
    }
  }, [loadProject]);

  useEffect(() => {
    void loadRegistries();
  }, [loadRegistries]);

  const isGenerating =
    activeProject?.status === "generating" || versions.some((v) => v.status === "queued" || v.status === "running");

  useEffect(() => {
    if (!activeProject || !isGenerating) return;
    const id = setInterval(() => {
      void loadProject(activeProject.id);
    }, 3000);
    return () => clearInterval(id);
  }, [activeProject, isGenerating, loadProject]);

  const handleSend = async (textOverride?: string) => {
    const prompt = (textOverride ?? composerText).trim();
    if (!prompt || busy) return;
    setBusy(true);
    setChatError(null);
    if (!textOverride) setComposerText("");
    try {
      if (!activeProject) {
        const res = await fetch("/api/video-projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, config: draftConfig }),
        });
        const data = (await safeJson(res)) as {
          project?: VideoProjectItem;
          messages?: ChatMessageItem[];
          error?: string;
          detail?: string;
        };
        if (!res.ok || !data.project) {
          throw new Error(String(data.detail || data.error || `Request failed (${res.status})`));
        }
        setActiveProject(data.project);
        setDraftConfig(data.project.config);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setVersions([]);
        void loadRegistries();
      } else {
        const res = await fetch(`/api/video-projects/${activeProject.id}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: prompt, attachments: [] }),
        });
        const data = (await safeJson(res)) as {
          project?: VideoProjectItem;
          messages?: ChatMessageItem[];
          error?: string;
          detail?: string;
        };
        if (!res.ok) {
          throw new Error(String(data.detail || data.error || `Message failed (${res.status})`));
        }
        if (data.project && Array.isArray(data.messages)) {
          setActiveProject(data.project);
          setDraftConfig(data.project.config);
          setMessages(data.messages);
        }
        await loadProject(activeProject.id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not process your chat request.";
      setChatError(msg);
      if (!textOverride) setComposerText(prompt);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleConfigChange = async (next: VideoProductionConfig) => {
    setDraftConfig(next);
    if (!activeProject) return;
    const res = await fetch(`/api/video-projects/${activeProject.id}/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: next }),
    });
    if (res.ok) {
      const data = (await res.json()) as { project: VideoProjectItem };
      setActiveProject(data.project);
    }
  };

  const handleSavePlan = async (nextPlan: StoryPlanPreview) => {
    if (!activeProject) return;
    const res = await fetch(`/api/video-projects/${activeProject.id}/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: draftConfig, preview_plan: nextPlan }),
    });
    if (res.ok) {
      const data = (await res.json()) as { project: VideoProjectItem };
      setActiveProject(data.project);
    }
  };

  const handleApproveGenerate = async () => {
    if (!activeProject) return;
    setBusy(true);
    setChatError(null);
    try {
      const res = await fetch(`/api/video-projects/${activeProject.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision_note: "Approved storyboard generation", story_plan: activeProject.preview_plan }),
      });
      const data = (await safeJson(res)) as { error?: string; detail?: string };
      if (!res.ok) {
        throw new Error(String(data.detail || data.error || `Generation failed (${res.status})`));
      }
      await loadProject(activeProject.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start video generation.";
      setChatError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleAttachUrl = async () => {
    if (!activeProject || !refUrl.trim()) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("url", refUrl.trim());
      fd.append("apply_mode", "full_profile");
      const res = await fetch(`/api/video-projects/${activeProject.id}/references`, { method: "POST", body: fd });
      if (res.ok) {
        setRefUrl("");
        setShowRefInput(false);
        await loadProject(activeProject.id);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAttachFile = async (file: File | null) => {
    if (!activeProject || !file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("apply_mode", "full_profile");
      const res = await fetch(`/api/video-projects/${activeProject.id}/references`, { method: "POST", body: fd });
      if (res.ok) await loadProject(activeProject.id);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!activeProject) return;
    const res = await fetch(`/api/video-projects/${activeProject.id}/versions/${versionId}/restore`, { method: "POST" });
    if (res.ok) await loadProject(activeProject.id);
  };

  const activeVersion = versions.find((v) => v.id === activeProject?.active_version_id) ?? versions.find((v) => v.status === "completed");
  const latestFailedVersion = versions[0]?.status === "failed" ? versions[0] : null;

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] md:h-dvh w-full overflow-hidden bg-background text-foreground">
      {/* Left Desktop Project History Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-card/50 p-3 gap-2">
        <Button
          type="button"
          variant="outline"
          className="justify-start gap-2 bg-background border-border"
          onClick={() => {
            setActiveProject(null);
            setMessages([]);
            setVersions([]);
          }}
        >
          <MessageSquarePlus className="size-4" />
          New Video Project
        </Button>

        <div className="flex-1 overflow-y-auto space-y-1 pt-2">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Saved Projects
          </p>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => void loadProject(p.id)}
              className={`w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors ${
                activeProject?.id === p.id ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <div className="truncate">{p.title}</div>
              <div className="text-[10px] opacity-75 capitalize">{p.status.replace("_", " ")}</div>
            </button>
          ))}
        </div>
      </aside>

      {/* Center Conversational Workspace */}
      <div className="flex flex-1 flex-col min-w-0 min-h-0">
        {/* Compact Integrated Toolbar */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-border px-3 sm:px-5 py-2 bg-background">
          <div className="flex items-center gap-2 min-w-0">
            <Sheet>
              <SheetTrigger asChild>
                <Button type="button" size="icon" variant="ghost" className="lg:hidden size-8 shrink-0" aria-label="Projects">
                  <History className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-3 bg-card text-card-foreground border-border">
                <SheetHeader>
                  <SheetTitle>Saved Projects</SheetTitle>
                </SheetHeader>
                <div className="mt-3 space-y-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start gap-2"
                    onClick={() => {
                      localStorage.removeItem("artemis_active_studio_project");
                      setActiveProject(null);
                      setMessages([]);
                      setVersions([]);
                    }}
                  >
                    <MessageSquarePlus className="size-4" />
                    New Video Project
                  </Button>
                  {projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void loadProject(p.id)}
                      className={`w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors ${
                        activeProject?.id === p.id ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/60"
                      }`}
                    >
                      <div className="truncate">{p.title}</div>
                      <div className="text-[10px] opacity-75 capitalize">{p.status.replace("_", " ")}</div>
                    </button>
                  ))}
                </div>
              </SheetContent>
            </Sheet>
            <Sparkles className="size-4 text-primary shrink-0" />
            <h1 className="text-sm font-semibold truncate">
              {activeProject ? activeProject.title : "Chat-to-Video Studio"}
            </h1>
            {activeProject && (
              <Badge variant="outline" className="hidden sm:inline-flex text-[11px] capitalize">
                {activeProject.status.replace("_", " ")}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeVersion && activeProject && (
              <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => setExportOpen(true)}>
                <Download className="size-3.5" />
                Export
              </Button>
            )}
            <Sheet>
              <SheetTrigger asChild>
                <Button type="button" size="sm" variant="outline" className="xl:hidden h-8 gap-1.5">
                  <Settings2 className="size-3.5" />
                  Settings
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-80 overflow-y-auto bg-card text-card-foreground border-border">
                <SheetHeader>
                  <SheetTitle>Production Settings</SheetTitle>
                </SheetHeader>
                <div className="mt-4">
                  <StudioSettingsPanel config={draftConfig} voices={voices} styles={styles} captionStyles={captionStyles} onChange={handleConfigChange} disabled={busy || isGenerating} />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Scrollable Chat + Preview Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-4 max-w-4xl w-full mx-auto">
          {!activeProject && (
            <div className="py-10 space-y-6">
              <div className="space-y-2">
                <h2 className="text-2xl font-display font-bold tracking-tight text-foreground">
                  Describe the video you want to create
                </h2>
                <p className="text-sm text-muted-foreground max-w-xl">
                  Start with an idea, attach references if helpful, preview the script & storyboard, and iterate conversationally.
                </p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void handleSend(q)}
                    className="rounded-xl border border-border bg-card p-3.5 text-left text-xs text-foreground hover:bg-muted/50 transition-colors leading-relaxed"
                  >
                    &ldquo;{q}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Conversation Messages */}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-foreground text-background"
                    : "border border-border bg-card text-card-foreground"
                }`}
              >
                <p>{m.content}</p>
                {m.revision_scope && (
                  <Badge variant="secondary" className="mt-1.5 text-[10px]">
                    Scope: {m.revision_scope.replace("_", " ")}
                  </Badge>
                )}
              </div>
            </div>
          ))}

          {/* Active Video Player & Version Switcher */}
          {activeVersion && activeVersion.preview_url && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge>Version {activeVersion.version_number}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {activeVersion.width}x{activeVersion.height} · {Math.round(activeVersion.duration_seconds)}s
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => setExportOpen(true)}>
                    <Download className="size-3 mr-1" /> Export
                  </Button>
                </div>
              </div>

              <video
                src={activeVersion.preview_url}
                controls
                playsInline
                className="w-full max-h-[420px] rounded-xl bg-black object-contain"
              />

              {versions.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border">
                  <History className="size-3.5 text-muted-foreground mr-1" />
                  {versions.map((v) => (
                    <Button
                      key={v.id}
                      type="button"
                      size="sm"
                      variant={v.id === activeVersion.id ? "default" : "ghost"}
                      className="h-6 px-2 text-[11px]"
                      onClick={() => void handleRestoreVersion(v.id)}
                    >
                      v{v.version_number} ({v.status})
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}

          {isGenerating && (
            <div className="rounded-xl border border-border bg-muted/40 p-3 flex items-center gap-2.5 text-xs text-foreground">
              <Loader2 className="size-4 animate-spin text-primary shrink-0" />
              <span>Rendering scenes, voice narration, and studio composition on the server...</span>
            </div>
          )}

          {busy && !isGenerating && (
            <div className="rounded-xl border border-border bg-muted/40 p-3 flex items-center gap-2.5 text-xs text-foreground">
              <Loader2 className="size-4 animate-spin text-primary shrink-0" />
              <span>Researching topic and preparing your script &amp; storyboard...</span>
            </div>
          )}

          {latestFailedVersion?.error_detail && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 flex items-start gap-2 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span className="break-words">
                Render v{latestFailedVersion.version_number} failed: {latestFailedVersion.error_detail}
              </span>
            </div>
          )}

          {chatError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 flex items-start justify-between gap-2 text-xs text-destructive">
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span className="break-words">{chatError}</span>
              </div>
              <button type="button" aria-label="Dismiss error" onClick={() => setChatError(null)} className="shrink-0">
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {/* Pre-Generation Script & Storyboard Preview */}
          {activeProject && activeProject.preview_plan?.scenes?.length > 0 && (
            <ProductionPlanCard
              plan={activeProject.preview_plan}
              config={draftConfig}
              generating={busy || isGenerating}
              onSavePlan={(p) => void handleSavePlan(p)}
              onRegeneratePreview={async () => {
                setBusy(true);
                try {
                  const res = await fetch(`/api/video-projects/${activeProject.id}/preview`, { method: "POST" });
                  if (res.ok) {
                    const data = (await res.json()) as { project?: VideoProjectItem };
                    if (data.project) setActiveProject(data.project);
                  }
                } finally {
                  setBusy(false);
                }
              }}
              onApproveGenerate={() => void handleApproveGenerate()}
            />
          )}
        </div>

        {/* Always-Visible Bottom Chat Composer */}
        <div className="shrink-0 border-t border-border bg-background px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="max-w-4xl mx-auto space-y-2">
            {showRefInput && activeProject && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2">
                <Input
                  placeholder="Paste YouTube / article URL..."
                  value={refUrl}
                  onChange={(e) => setRefUrl(e.target.value)}
                  className="h-8 flex-1 text-xs bg-background border-border"
                />
                <Button type="button" size="sm" className="h-8 text-xs" onClick={() => void handleAttachUrl()}>
                  Add URL
                </Button>
                <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-border px-2.5 text-xs hover:bg-muted">
                  <Upload className="size-3.5" />
                  <span>File</span>
                  <input type="file" className="hidden" onChange={(e) => void handleAttachFile(e.target.files?.[0] ?? null)} />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1">
                <Globe className="size-3.5 text-muted-foreground shrink-0" />
                <span className="text-[11px] text-muted-foreground hidden sm:inline">Script:</span>
                <Select
                  disabled={busy || isGenerating}
                  value={draftConfig.voice.language}
                  onValueChange={(lang) => {
                    const matched = pickBestVoiceForLanguage(voices, lang, draftConfig.voice.voice_id);
                    void handleConfigChange({
                      ...draftConfig,
                      voice: {
                        ...draftConfig.voice,
                        language: lang,
                        voice_id: matched ? matched.voice_id : draftConfig.voice.voice_id,
                      },
                      subtitles: { ...draftConfig.subtitles, language: lang },
                    });
                  }}
                >
                  <SelectTrigger className="h-6 border-0 bg-transparent px-1 py-0 text-[11px] font-medium shadow-none focus:ring-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["English", "Hinglish", "Hindi", "Spanish", "French", "German", "Japanese"].map((lang) => (
                      <SelectItem key={lang} value={lang}>
                        {lang}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1">
                <Clock className="size-3.5 text-muted-foreground shrink-0" />
                <span className="text-[11px] text-muted-foreground hidden sm:inline">Length:</span>
                <Select
                  disabled={busy || isGenerating}
                  value={
                    draftConfig.duration.mode === "custom"
                      ? String(draftConfig.duration.seconds ?? 45)
                      : draftConfig.duration.mode === "auto"
                        ? "auto"
                        : draftConfig.duration.preset ?? "standard"
                  }
                  onValueChange={(val) => {
                    if (val === "auto") {
                      void handleConfigChange({ ...draftConfig, duration: { mode: "auto", seconds: null, preset: null } });
                    } else if (/^\d+$/.test(val)) {
                      const secs = Number(val);
                      void handleConfigChange({ ...draftConfig, duration: { mode: "custom", seconds: secs, preset: null } });
                    } else {
                      void handleConfigChange({
                        ...draftConfig,
                        duration: { mode: "preset", preset: val as "short" | "standard" | "extended_short" | "long_form", seconds: null },
                      });
                    }
                  }}
                >
                  <SelectTrigger className="h-6 border-0 bg-transparent px-1 py-0 text-[11px] font-medium shadow-none focus:ring-0">
                    <SelectValue placeholder="Length" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto</SelectItem>
                    <SelectItem value="15">15s Reel</SelectItem>
                    <SelectItem value="30">30s Short</SelectItem>
                    <SelectItem value="45">45s Standard</SelectItem>
                    <SelectItem value="60">60s Short</SelectItem>
                    <SelectItem value="120">2m Explainer</SelectItem>
                    <SelectItem value="300">5m Documentary</SelectItem>
                    <SelectItem value="long_form">Long-Form (5m+)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-end gap-2">
              {activeProject && (
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="size-10 shrink-0 border-border"
                  aria-label="Attach reference"
                  onClick={() => setShowRefInput((v) => !v)}
                >
                  {showRefInput ? <Link2 className="size-4" /> : <Paperclip className="size-4" />}
                </Button>
              )}
              <Textarea
                rows={1}
                placeholder={
                  activeProject
                    ? "Ask to edit script, change voice, fix scene 2, or change style..."
                    : "Describe the video you want (topic, length, voice, 3D/2D animation style)..."
                }
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                className="min-h-10 max-h-32 flex-1 resize-none bg-card border-border text-sm"
              />
              <Button
                type="button"
                size="icon"
                disabled={busy || !composerText.trim()}
                className="size-10 shrink-0"
                aria-label="Send message"
                onClick={() => void handleSend()}
              >
                <Send className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Desktop Contextual Settings Drawer */}
      <aside className="hidden xl:flex w-80 shrink-0 flex-col border-l border-border bg-card/40 p-5 overflow-y-auto">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-border">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Production Configuration
          </h2>
        </div>
        <StudioSettingsPanel
          config={draftConfig}
          voices={voices}
          styles={styles}
          captionStyles={captionStyles}
          onChange={handleConfigChange}
          disabled={busy || isGenerating}
        />
      </aside>

      {activeProject && activeVersion && (
        <ExportCenterDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          projectId={activeProject.id}
          versionId={activeVersion.id}
        />
      )}
    </div>
  );
}
