"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clock, Download, Film, Globe, History, Link2, Loader2, MessageSquarePlus, Paperclip, RefreshCw, Send, Settings2, Sparkles, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { ExportCenterDialog } from "@/components/video-studio/export-center-dialog";
import { ProductionPlanCard } from "@/components/video-studio/production-plan-card";
import { StudioSettingsPanel } from "@/components/video-studio/studio-settings-panel";
import { TemplateStyleShelf } from "@/components/video-studio/template-style-shelf";
import { getBackendRequestHeaders } from "@/lib/backend-url-client";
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
  const [brokenVideoVersionId, setBrokenVideoVersionId] = useState<string | null>(null);

  const safeJson = async (res: Response) => {
    const raw = await res.text();
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { error: raw.slice(0, 220) || `HTTP ${res.status}` };
    }
  };

  const clearActiveProject = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("artemis_active_studio_project");
      localStorage.removeItem("artemis_studio_snapshot");
    }
    setActiveProject(null);
    setMessages([]);
    setVersions([]);
    setChatError(null);
    setBrokenVideoVersionId(null);
  };

  const loadProject = useCallback(async (projectId: string) => {
    const res = await fetch(`/api/video-projects/${projectId}`, {
      headers: getBackendRequestHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404 || res.status === 410) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("artemis_active_studio_project");
        localStorage.removeItem("artemis_studio_snapshot");
      }
      setActiveProject(null);
      setMessages([]);
      setVersions([]);
      return;
    }
    if (!res.ok) return;
    const data = (await safeJson(res)) as {
      project?: VideoProjectItem;
      messages?: ChatMessageItem[];
      versions?: VideoVersionItem[];
    };
    if (data.project) {
      setActiveProject(data.project);
      setDraftConfig(data.project.config);
      setBrokenVideoVersionId(null);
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
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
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
    });
    return () => {
      active = false;
    };
  }, []);

  const loadRegistries = useCallback(async () => {
    const hdrs = getBackendRequestHeaders();
    try {
      const [vRes, sRes, cRes, pRes] = await Promise.all([
        fetch("/api/voices/registry", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(9000) }),
        fetch("/api/styles/registry", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(9000) }),
        fetch("/api/captions/registry", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(9000) }),
        fetch("/api/video-projects", { headers: hdrs, cache: "no-store", signal: AbortSignal.timeout(9000) }),
      ]);
      if (vRes.ok) {
        const list = ((await vRes.json()) as { voices?: VoiceOption[] }).voices ?? [];
        if (list.length > 0) setVoices(list);
      }
      if (sRes.ok) {
        const list = ((await sRes.json()) as { styles?: StyleTemplateItem[] }).styles ?? [];
        if (list.length > 0) {
          const merged = new Map(DEFAULT_STYLES.map((style) => [style.template_id, style]));
          for (const style of list) merged.set(style.template_id, { ...merged.get(style.template_id), ...style });
          setStyles(Array.from(merged.values()));
        }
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
      } else if (pRes.status === 503 || pRes.status === 504) {
        const errD = await safeJson(pRes);
        setChatError(String(errD.error || `Backend server offline (HTTP ${pRes.status}). Check Backend URL in Settings.`));
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Backend server unreachable. Verify Backend Connection in Settings.");
    }
  }, [loadProject]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await loadRegistries();
    })();
    return () => {
      active = false;
    };
  }, [loadRegistries]);

  const isGenerating =
    activeProject?.status === "generating" || versions.some((v) => v.status === "queued" || v.status === "running");
  const activeProjectId = activeProject?.id ?? null;

  useEffect(() => {
    if (!activeProjectId || !isGenerating) return;
    const id = setInterval(() => {
      void loadProject(activeProjectId);
    }, 3000);
    return () => clearInterval(id);
  }, [activeProjectId, isGenerating, loadProject]);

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
          headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ prompt, config: draftConfig }),
          signal: AbortSignal.timeout(300_000),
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
          headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ content: prompt, attachments: [] }),
          signal: AbortSignal.timeout(300_000),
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
    try {
      const res = await fetch(`/api/video-projects/${activeProject.id}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: next }),
      });
      const data = (await safeJson(res)) as { project?: VideoProjectItem; detail?: string; error?: string };
      if (!res.ok) {
        throw new Error(String(data.detail || data.error || `Settings update failed (${res.status})`));
      }
      if (data.project) setActiveProject(data.project);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings update.");
    }
  };

  const handleSavePlan = async (nextPlan: StoryPlanPreview) => {
    if (!activeProject) return;
    try {
      const res = await fetch(`/api/video-projects/${activeProject.id}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: draftConfig, preview_plan: nextPlan }),
      });
      const data = (await safeJson(res)) as { project?: VideoProjectItem; detail?: string; error?: string };
      if (!res.ok) {
        throw new Error(String(data.detail || data.error || `Plan save failed (${res.status})`));
      }
      if (data.project) setActiveProject(data.project);
      toast.success("Storyboard edit saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save storyboard edits.");
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/video-projects/${projectId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = (await safeJson(res)) as { detail?: string; error?: string };
        throw new Error(String(d.detail || d.error || "Could not delete project"));
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProject?.id === projectId) {
        clearActiveProject();
      }
      toast.success("Project deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete project.");
    }
  };

  const handleApproveGenerate = async (planOverride?: StoryPlanPreview, draftOnly = false) => {
    if (!activeProject) return;
    setBusy(true);
    setChatError(null);
    setBrokenVideoVersionId(null);
    try {
      const endpoint = draftOnly
        ? `/api/video-projects/${activeProject.id}/draft`
        : `/api/video-projects/${activeProject.id}/generate`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          revision_note: draftOnly
            ? "480p Draft checkpoint"
            : planOverride
              ? "Regenerated from saved storyboard"
              : "Approved storyboard generation",
          story_plan: planOverride ?? activeProject.preview_plan,
        }),
      });
      const data = (await safeJson(res)) as { error?: string; detail?: string };
      if (!res.ok) {
        throw new Error(String(data.detail || data.error || `Generation failed (${res.status})`));
      }
      await loadProject(activeProject.id);
      void loadRegistries();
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
    setChatError(null);
    try {
      const fd = new FormData();
      fd.append("url", refUrl.trim());
      fd.append("apply_mode", "full_profile");
      const res = await fetch(`/api/video-projects/${activeProject.id}/references`, { method: "POST", body: fd });
      const data = (await safeJson(res)) as { detail?: string; error?: string };
      if (!res.ok) throw new Error(String(data.detail || data.error || `Failed to attach reference (${res.status})`));
      setRefUrl("");
      setShowRefInput(false);
      await loadProject(activeProject.id);
      toast.success("Reference URL analyzed & attached.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not attach URL reference.";
      setChatError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleAttachFile = async (file: File | null) => {
    if (!activeProject || !file) return;
    setBusy(true);
    setChatError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("apply_mode", "full_profile");
      const res = await fetch(`/api/video-projects/${activeProject.id}/references`, { method: "POST", body: fd });
      const data = (await safeJson(res)) as { detail?: string; error?: string };
      if (!res.ok) throw new Error(String(data.detail || data.error || `Upload failed (${res.status})`));
      await loadProject(activeProject.id);
      toast.success(`Analyzed reference "${file.name}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not analyze attached file.";
      setChatError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!activeProject) return;
    try {
      const res = await fetch(`/api/video-projects/${activeProject.id}/versions/${versionId}/restore`, { method: "POST" });
      const data = (await safeJson(res)) as { detail?: string; error?: string };
      if (!res.ok) throw new Error(String(data.detail || data.error || `Restore failed (${res.status})`));
      setBrokenVideoVersionId(null);
      await loadProject(activeProject.id);
      toast.success("Restored version.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore version.");
    }
  };

  const activeVersion = versions.find((v) => v.id === activeProject?.active_version_id) ?? versions.find((v) => v.status === "completed");
  const latestFailedVersion = versions[0]?.status === "failed" ? versions[0] : null;
  const activeVersionDeleted = Boolean(
    activeVersion &&
      activeVersion.status === "completed" &&
      (activeVersion.asset_deleted || !activeVersion.preview_url || brokenVideoVersionId === activeVersion.id)
  );
  const activeHoursRemaining =
    !activeVersionDeleted && typeof activeVersion?.hours_remaining === "number"
      ? activeVersion.hours_remaining
      : null;

  return (
    <div className="flex h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] md:h-dvh w-full overflow-hidden bg-background text-foreground">
      {/* Left Desktop Project History Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-card/50 p-3 gap-2">
        <Button
          type="button"
          variant="outline"
          className="justify-start gap-2 bg-background border-border"
          onClick={clearActiveProject}
        >
          <MessageSquarePlus className="size-4" />
          New Video Project
        </Button>

        <div className="flex-1 overflow-y-auto space-y-1 pt-2">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Saved Projects
          </p>
          {projects.map((p) => (
            <div
              key={p.id}
              className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                activeProject?.id === p.id ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <button
                type="button"
                onClick={() => void loadProject(p.id)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="truncate">{p.title}</div>
                <div className="text-[10px] opacity-75 capitalize">{p.status.replace("_", " ")}</div>
              </button>
              <button
                type="button"
                aria-label={`Delete project ${p.title}`}
                onClick={() => void handleDeleteProject(p.id)}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded hover:bg-destructive/10 text-destructive transition-opacity shrink-0"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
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
            {activeVersion && activeProject && !activeVersionDeleted && (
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
          <TemplateStyleShelf
            styles={styles}
            selectedId={draftConfig.visual_style.template_id}
            selectedReferenceProfileId={draftConfig.visual_style.reference_profile_id}
            referenceProfiles={activeProject?.references ?? []}
            disabled={busy || isGenerating}
            onSelect={(templateId) => void handleConfigChange({
              ...draftConfig,
              visual_style: { ...draftConfig.visual_style, template_id: templateId, reference_profile_id: null },
            })}
            onSelectReference={(profileId) => void handleConfigChange({
              ...draftConfig,
              visual_style: { ...draftConfig.visual_style, reference_profile_id: profileId },
            })}
          />
          <details className="group rounded-xl border border-border bg-card/50">
            <summary className="cursor-pointer list-none px-4 py-3 text-xs font-semibold marker:hidden">
              <span className="flex items-center justify-between">Customize selected template <span className="text-[10px] font-medium text-muted-foreground group-open:hidden">Show</span><span className="hidden text-[10px] font-medium text-muted-foreground group-open:inline">Hide</span></span>
              <span className="mt-1 block text-[10px] font-normal text-muted-foreground">Voice, length, captions, camera and rendering options</span>
            </summary>
            <div className="border-t border-border p-4">
              <StudioSettingsPanel config={draftConfig} voices={voices} styles={styles} captionStyles={captionStyles} onChange={handleConfigChange} disabled={busy || isGenerating} />
            </div>
          </details>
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
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="size-2 rounded-full bg-primary" />
                Selected: <span className="font-semibold text-foreground">{styles.find((style) => style.template_id === draftConfig.visual_style.template_id)?.name ?? "Choose a style"}</span>
                <span>· Add your topic below, then click the arrow to build its story and preview.</span>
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

          {/* Active Video Player, 48h Expiry Notice & Version Switcher */}
          {activeVersion && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>Version {activeVersion.version_number}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {activeVersion.width}x{activeVersion.height} · {Math.round(activeVersion.duration_seconds)}s
                  </span>
                  {activeVersionDeleted ? (
                    <Badge variant="destructive" className="text-[10px]">
                      Video Auto-Deleted (&gt;48h)
                    </Badge>
                  ) : activeHoursRemaining !== null ? (
                    <Badge variant="outline" className="text-[10px]">
                      Auto-cleans in {activeHoursRemaining}h
                    </Badge>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  {activeVersionDeleted ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy || isGenerating}
                      className="h-7 text-xs gap-1.5"
                      onClick={() => void handleApproveGenerate(activeVersion.story_plan)}
                    >
                      <RefreshCw className="size-3" /> Regenerate Video
                    </Button>
                  ) : (
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => setExportOpen(true)}>
                      <Download className="size-3 mr-1" /> Export
                    </Button>
                  )}
                </div>
              </div>

              {activeVersionDeleted ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/40 p-4 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Film className="size-4 text-muted-foreground" />
                    <span>Video Deleted After 48-Hour Storage Cleanup</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {activeVersion.asset_deleted_reason ||
                      "This video file exceeded the 48-hour automatic bloat cleanup window or was removed from storage."}
                    {activeVersion.preview_url ? ` (Previous URL: ${activeVersion.preview_url})` : ""}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Your conversation, script, and storyboard remain saved — click Regenerate Video anytime to rebuild it.
                  </p>
                </div>
              ) : activeVersion.preview_url ? (
                <video
                  key={activeVersion.id}
                  src={activeVersion.preview_url}
                  controls
                  playsInline
                  onError={() => setBrokenVideoVersionId(activeVersion.id)}
                  className="w-full max-h-[420px] rounded-xl bg-black object-contain"
                />
              ) : null}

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
                      v{v.version_number} ({v.asset_deleted ? "expired" : v.status})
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
              key={activeProject.preview_plan.id}
              plan={activeProject.preview_plan}
              config={draftConfig}
              generating={busy || isGenerating}
              onSavePlan={(p) => void handleSavePlan(p)}
              onRegeneratePreview={async () => {
                setBusy(true);
                setChatError(null);
                try {
                  const res = await fetch(`/api/video-projects/${activeProject.id}/preview`, {
                    method: "POST",
                    signal: AbortSignal.timeout(300_000),
                  });
                  const data = (await safeJson(res)) as { project?: VideoProjectItem; detail?: string; error?: string };
                  if (!res.ok) throw new Error(String(data.detail || data.error || `Preview refresh failed (${res.status})`));
                  if (data.project) setActiveProject(data.project);
                } catch (err) {
                  const msg = err instanceof Error ? err.message : "Could not regenerate storyboard preview.";
                  setChatError(msg);
                  toast.error(msg);
                } finally {
                  setBusy(false);
                }
              }}
              onApproveGenerate={() => void handleApproveGenerate()}
              onDraftGenerate={() => void handleApproveGenerate(undefined, true)}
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
        <details className="group">
          <summary className="cursor-pointer list-none border-b border-border pb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground marker:hidden">
            <span className="flex items-center justify-between">Customize video <span className="text-[10px] font-medium normal-case tracking-normal group-open:hidden">Show</span><span className="hidden text-[10px] font-medium normal-case tracking-normal group-open:inline">Hide</span></span>
            <span className="mt-1 block text-[10px] font-normal normal-case tracking-normal">Voice, length, captions, camera and rendering options</span>
          </summary>
          <div className="pt-4">
            <StudioSettingsPanel
              config={draftConfig}
              voices={voices}
              styles={styles}
              captionStyles={captionStyles}
              onChange={handleConfigChange}
              disabled={busy || isGenerating}
            />
          </div>
        </details>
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
