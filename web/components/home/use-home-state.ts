"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/auth-client";
import { useBillingSummary } from "@/hooks/use-billing-summary";
import { type UpgradeReason, getUpgradeState, upgradeReasonForError } from "@/components/billing/upgrade-prompt";
import { type FontOption } from "@/components/font-select-option";
import { type CaptionTemplate } from "./caption-settings-tab";
import { type ReferenceMedia } from "@/components/app/ref-media-picker";
import { type OutputFormat, type LengthWorkflow, parseCreateSettings } from "@/lib/create-settings";
import { type ClipLength, isClipLength } from "@/lib/clip-duration";
import {
  WORKFLOW_STORAGE_KEY, isWorkflow, type Workflow, type WorkflowOptions,
  normalizeTopic, topicIssue, INSTRUCTIONS_MAX_CHARS,
} from "@/lib/workflows";
import { availableWorkflows, useWorkflowsInfo } from "@/components/workflow-picker";
import { changedSettings, type AdvancedValues } from "@/components/workflow-advanced";
import { fetchGenerations, type GenerationSummary } from "@/lib/generations";
import { formatSupportMessage, parseApiError } from "@/lib/api-error";
import { buildFontOptionsPayload, savedCaptionDefaults, STOCK_FONT_DEFAULTS } from "@/lib/font-options";
import { maxVideoUploadBytes, readVideoDuration, uploadVideoFile, validateVideoSourceUrl } from "@/lib/video-upload";
import { detectWorkflowIntent, looksLikeInstruction, splitSourceAndInstructions, type WorkflowIntent } from "@/lib/workflow-intent";
import { taskPathFromCreate } from "@/lib/task-create";
import { trackEvent } from "@/lib/analytics";
import { track } from "@/lib/datafast";

export type UrlRescue =
  | { kind: "moved"; text: string; undo: { url: string | null; instructions: string; open: boolean } }
  | { kind: "notALink"; text: string };

function storedWorkflow(): Workflow {
  try {
    const s = window.localStorage.getItem(WORKFLOW_STORAGE_KEY);
    return isWorkflow(s) ? s : "highlights";
  } catch {
    return "highlights";
  }
}

/**
 * Encapsulates the form state, upload, settings persistence,
 * and task submission for the creator home page.
 */
export function useHomeState() {
  const t = useTranslations("home");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, isPending } = useSession();

  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [reelCount, setReelCount] = useState<number>(3);
  const [useMemes, setUseMemes] = useState<boolean>(false);
  const [refMedia, setRefMedia] = useState<ReferenceMedia | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Collapsible toggle states
  const [promptOpen, setPromptOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Caption & Font states
  const [fontFamily, setFontFamily] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number | null>(null);
  const [fontColor, setFontColor] = useState<string | null>(null);
  const [availableFonts, setAvailableFonts] = useState<FontOption[]>([]);
  const [fontSearch, setFontSearch] = useState("");
  const [isUploadingFont, setIsUploadingFont] = useState(false);
  const [captionTemplate, setCaptionTemplate] = useState("default");
  const [availableTemplates, setAvailableTemplates] = useState<CaptionTemplate[]>([]);

  // Studio Settings
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("vertical");
  const [clipLength, setClipLength] = useState<ClipLength>("auto");
  const [addSubtitles, setAddSubtitles] = useState(true);
  const [hookMode, setHookMode] = useState(true);
  const [brollAvailable, setBrollAvailable] = useState(true);
  const [includeBroll, setIncludeBroll] = useState(true);
  const [cutLongPauses, setCutLongPauses] = useState(true);
  const [pauseThresholdMs, setPauseThresholdMs] = useState("1200");
  const [removeFillerWords, setRemoveFillerWords] = useState(true);
  const [filteredWords, setFilteredWords] = useState("");

  // Framing Layout & Viral Hooks
  const [videoTopY, setVideoTopY] = useState(920);
  const [badgeColor, setBadgeColor] = useState("#00FF66");
  const [hookText, setHookText] = useState("WAIT FOR THE END 😭");
  const [badgeText, setBadgeText] = useState("🔴 VIRAL MOMENT");
  const [fitMode, setFitMode] = useState<"cupoftrending" | "fill" | "fit">("cupoftrending");
  const [warmthBlend, setWarmthBlend] = useState(true);

  // Workflows & Instructions
  const workflowsInfo = useWorkflowsInfo(Boolean(session?.user?.id));
  const offeredWorkflows = useMemo(() => availableWorkflows(workflowsInfo), [workflowsInfo]);
  const workflowsEnabled = workflowsInfo?.enabled === true;
  const [workflow, setWorkflow] = useState<Workflow>(storedWorkflow);
  const [topic, setTopic] = useState("");
  const [showTopicIssue, setShowTopicIssue] = useState(false);
  const [partCount, setPartCount] = useState<"auto" | number>("auto");
  const [workflowLengths, setWorkflowLengths] = useState<Partial<Record<LengthWorkflow, ClipLength>>>({});
  const [instructions, setInstructions] = useState("");
  const [advancedByWorkflow, setAdvancedByWorkflow] = useState<Partial<Record<Workflow, AdvancedValues>>>({});
  const [rescue, setRescue] = useState<UrlRescue | null>(null);
  const [suggestion, setSuggestion] = useState<WorkflowIntent | null>(null);

  const [recent, setRecent] = useState<GenerationSummary[] | null>(null);
  const [billingSummary, updateBillingSummary] = useBillingSummary(Boolean(session?.user?.id));
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason | null>(null);
  const [lastUpgradeReason, setLastUpgradeReason] = useState<UpgradeReason>({ kind: "start" });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const topicInputRef = useRef<HTMLInputElement | null>(null);
  const pastedIntoUrl = useRef(false);

  const openUpgrade = useCallback((reason: UpgradeReason) => {
    setLastUpgradeReason(reason);
    setUpgradeReason(reason);
  }, []);

  const activeWorkflow: Workflow = workflowsEnabled && offeredWorkflows.has(workflow) ? workflow : "highlights";
  const uploadLimitBytes = billingSummary?.max_upload_bytes && billingSummary.max_upload_bytes > 0
    ? billingSummary.max_upload_bytes
    : maxVideoUploadBytes();

  // Load preferences and recent creations
  useEffect(() => {
    fetchGenerations()
      .then((tasks) => setRecent(tasks.slice(0, 8)))
      .catch(() => setRecent([]));

    fetch("/api/caption-templates")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const list = Array.isArray(data.templates || data) ? (data.templates || data) : [];
        setAvailableTemplates(list);
      })
      .catch(() => {});

    fetch("/api/broll/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setBrollAvailable(data?.configured === true))
      .catch(() => setBrollAvailable(false));

    const handleGenDeleted = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail?.id) {
        setRecent((prev) => (prev ? prev.filter((item) => item.id !== customEvent.detail.id) : null));
      }
    };
    window.addEventListener("generation-deleted", handleGenDeleted);
    return () => window.removeEventListener("generation-deleted", handleGenDeleted);
  }, [session?.user?.id]);

  const attachFile = (next: File | null) => {
    if (next && !next.type.startsWith("video/") && !/\.(mp4|mov|avi|mkv|webm|m4v)$/i.test(next.name)) {
      setError(t("errors.notVideo"));
      return;
    }
    setError(null);
    setFile(next);
  };

  const changeUrl = (val: string) => {
    setUrl(val);
    if (pastedIntoUrl.current) {
      pastedIntoUrl.current = false;
      const { url: link, rest } = splitSourceAndInstructions(val);
      if (link && rest) {
        setUrl(link);
        setInstructions((prev) => (prev ? `${prev}\n${rest}` : rest));
        setPromptOpen(true);
      }
    }
  };

  const resetSettings = () => {
    setClipLength("auto");
    setReelCount(3);
    setOutputFormat("vertical");
    setAddSubtitles(true);
    setCutLongPauses(true);
    setRemoveFillerWords(true);
    setFontFamily(null);
    setFontSize(null);
    setFontColor(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const hasSource = file !== null || Boolean(url.trim());
    if (!hasSource || isLoading) return;

    setIsLoading(true);
    setError(null);
    setStatusMessage("Preparing video pipeline...");

    try {
      let sourceUrl = url.trim();
      if (file) {
        setStatusMessage("Uploading local file...");
        sourceUrl = await uploadVideoFile(file, uploadLimitBytes, (pct) => {
          setStatusMessage(`Uploading video (${pct}%)...`);
        });
      }

      const fontOptions = buildFontOptionsPayload(fontFamily, fontSize, fontColor);
      const payload: Record<string, unknown> = {
        source_url: sourceUrl,
        file_path: sourceUrl,
        workflow: activeWorkflow,
        reel_count: reelCount,
        top_k: reelCount,
        hook_mode: hookMode,
        use_memes: useMemes,
        output_format: outputFormat,
        clip_length: clipLength,
        add_subtitles: addSubtitles,
        caption_template: captionTemplate,
        font_options: fontOptions,
        include_broll: brollAvailable && includeBroll,
        cut_long_pauses: cutLongPauses,
        remove_filler_words: removeFillerWords,
        reframe_mode: fitMode === "cupoftrending" ? "split_gameplay" : fitMode,
        fit_mode: fitMode,
        video_top_y: videoTopY,
        badge_color: badgeColor,
        hook_text: hookText,
        badge_text: badgeText,
        warmth_blend: warmthBlend,
        reference_media: refMedia ? { type: refMedia.type, name: refMedia.name, url: refMedia.url } : null,
      };

      if (instructions.trim()) {
        payload.instructions = instructions.trim();
        payload.user_prompt = instructions.trim();
      }

      const res = await fetch("/api/tasks/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const info = await parseApiError(res, "Task creation failed");
        throw new Error(info.message);
      }

      const task = await res.json();
      window.location.href = taskPathFromCreate(task);
    } catch (err: any) {
      setError(err?.message || "Failed to process video");
      setIsLoading(false);
      setStatusMessage("");
    }
  };

  return {
    t, session, isPending, url, setUrl, changeUrl, file, attachFile, reelCount, setReelCount,
    useMemes, setUseMemes, refMedia, setRefMedia, isLoading, statusMessage, error, setError,
    promptOpen, setPromptOpen, settingsOpen, setSettingsOpen, fontFamily, setFontFamily,
    fontSize, setFontSize, fontColor, setFontColor, availableFonts, fontSearch, setFontSearch,
    isUploadingFont, captionTemplate, setCaptionTemplate, availableTemplates, outputFormat,
    setOutputFormat, clipLength, setClipLength, addSubtitles, setAddSubtitles, hookMode, setHookMode, brollAvailable,
    includeBroll, setIncludeBroll, cutLongPauses, setCutLongPauses, pauseThresholdMs,
    setPauseThresholdMs, removeFillerWords, setRemoveFillerWords, activeWorkflow, setWorkflow,
    workflowsEnabled, offeredWorkflows, topic, setTopic, showTopicIssue, instructions,
    setInstructions, rescue, setRescue, suggestion, setSuggestion, recent, billingSummary,
    updateBillingSummary, upgradeReason, lastUpgradeReason, openUpgrade, setUpgradeReason,
    videoTopY, setVideoTopY, badgeColor, setBadgeColor, hookText, setHookText, badgeText, setBadgeText,
    fitMode, setFitMode, warmthBlend, setWarmthBlend,
    fileInputRef, urlInputRef, topicInputRef, pastedIntoUrl, resetSettings, handleSubmit,
    setRecent, handleDeleteRecent: (id: string) => setRecent((prev) => (prev ? prev.filter((i) => i.id !== id) : null)),
  };
}
