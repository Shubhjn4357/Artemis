"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export interface StreamTarget {
  name: string;
  url: string;
  enabled: boolean;
}

export interface ReadyClip {
  filename: string;
  path: string;
  video_url: string;
  thumbnail_url: string | null;
  size_mb: number;
  created_at: string;
  type: "short" | "long_episode" | "clip";
  streamer: string;
  title: string;
  description: string;
  tags: string[];
}

export interface SniperState {
  targets: StreamTarget[];
  spikeSensitivity: number;
  clipDuration: number;
  leadTime: number;
  readyClips: ReadyClip[];
  isLoadingTargets: boolean;
  isLoadingClips: boolean;
  activeJobId: string | null;
  jobStatus: string | null;
  videoTopY: number;
  badgeColor: string;
  hookText: string;
  badgeText: string;
  fitMode: "cupoftrending" | "fill" | "fit";
  facecamCorner: string;
  setFacecamCorner: (corner: string) => void;
  warmthBlend: boolean;
  selectedClipForUpload: ReadyClip | null;
  isUploadDialogOpen: boolean;
  isUploadingStudio: boolean;
}

export function useSniperState() {
  const [targets, setTargets] = useState<StreamTarget[]>([]);
  const [spikeSensitivity, setSpikeSensitivity] = useState(2.2);
  const [clipDuration, setClipDuration] = useState(30);
  const [leadTime, setLeadTime] = useState(20);
  const [readyClips, setReadyClips] = useState<ReadyClip[]>([]);
  const [isLoadingTargets, setIsLoadingTargets] = useState(true);
  const [isLoadingClips, setIsLoadingClips] = useState(true);

  // Active Job & Layout state
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [videoTopY, setVideoTopY] = useState(920);
  const [badgeColor, setBadgeColor] = useState("#00FF66");
  const [hookText, setHookText] = useState("WAIT FOR THE END 😭");
  const [badgeText, setBadgeText] = useState("🔴 KAI CENAT GTA 6");
  const [fitMode, setFitMode] = useState<"cupoftrending" | "fill" | "fit">("cupoftrending");
  const [facecamCorner, setFacecamCorner] = useState("auto");
  const [warmthBlend, setWarmthBlend] = useState(true);

  // Upload dialog state
  const [selectedClipForUpload, setSelectedClipForUpload] = useState<ReadyClip | null>(null);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isUploadingStudio, setIsUploadingStudio] = useState(false);

  const fetchTargets = useCallback(async () => {
    try {
      setIsLoadingTargets(true);
      const res = await fetch("/api/sniper/targets");
      if (res.ok) {
        const data = await res.json();
        setTargets(data.streams || []);
        if (data.spike_sensitivity) setSpikeSensitivity(data.spike_sensitivity);
        if (data.clip_duration_seconds) setClipDuration(data.clip_duration_seconds);
        if (data.lead_time_seconds) setLeadTime(data.lead_time_seconds);
      }
    } catch {
      toast.error("Failed to load stream targets.");
    } finally {
      setIsLoadingTargets(false);
    }
  }, []);

  const fetchReadyClips = useCallback(async () => {
    try {
      setIsLoadingClips(true);
      const res = await fetch("/api/sniper/ready-clips");
      if (res.ok) {
        const data = await res.json();
        setReadyClips(data.clips || []);
      }
    } catch {
      toast.error("Failed to load ready clips.");
    } finally {
      setIsLoadingClips(false);
    }
  }, []);

  useEffect(() => {
    fetchTargets();
    fetchReadyClips();
  }, [fetchTargets, fetchReadyClips]);

  // Polling for active background jobs
  useEffect(() => {
    if (!activeJobId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sniper/jobs/${activeJobId}`);
        if (res.ok) {
          const data = await res.json();
          setJobStatus(data.status);
          if (data.status === "completed") {
            toast.success("Job completed successfully!");
            setActiveJobId(null);
            fetchReadyClips();
          } else if (data.status === "failed") {
            const err = data.error || "Unknown error";
            if (err.includes("Daily upload limit reached")) {
              toast.warning("YouTube Channel Daily Limit Reached. Complete 1-time phone verification in YouTube Studio to unlock unlimited uploads, or wait 24h.", { duration: 10000 });
            } else {
              toast.error(`Job failed: ${err}`);
            }
            setActiveJobId(null);
          }
        }
      } catch {
        // network retry
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [activeJobId, fetchReadyClips]);

  const saveTargets = async (updatedStreams: StreamTarget[]) => {
    try {
      const res = await fetch("/api/sniper/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          streams: updatedStreams,
          spike_sensitivity: spikeSensitivity,
          clip_duration_seconds: clipDuration,
          lead_time_seconds: leadTime,
        }),
      });
      if (res.ok) {
        setTargets(updatedStreams);
        toast.success("Stream targets saved.");
      }
    } catch {
      toast.error("Failed to save stream targets.");
    }
  };

  const triggerSnipe = async (target: StreamTarget) => {
    try {
      toast.info(`Sniping ${target.name} with dual HLS audio sync...`);
      const res = await fetch("/api/sniper/snipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stream_url: target.url,
          streamer_name: target.name,
          duration_seconds: clipDuration,
          lead_time_seconds: leadTime,
          video_top_y: videoTopY,
          badge_color: badgeColor.replace("#", "0x"),
          hook_text: hookText,
          badge_text: badgeText,
          fit_mode: fitMode,
          facecam_corner: facecamCorner,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveJobId(data.job_id);
        setJobStatus("queued");
        toast.success(`Sniper started for ${target.name}`);
      }
    } catch {
      toast.error("Failed to trigger sniper job.");
    }
  };

  const triggerLongEpisode = async (target: StreamTarget) => {
    try {
      toast.info(`Extracting marathon episode for ${target.name}...`);
      const res = await fetch("/api/sniper/long-episode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stream_url: target.url,
          streamer_name: target.name,
          duration_seconds: 240,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveJobId(data.job_id);
        setJobStatus("queued");
        toast.success(`Episode builder started for ${target.name}`);
      }
    } catch {
      toast.error("Failed to trigger marathon episode builder.");
    }
  };

  const uploadToYouTubeStudio = async (clip: ReadyClip, customTitle?: string, headless: boolean = true) => {
    try {
      setIsUploadingStudio(true);
      toast.info(`Starting Zero-Quota Studio upload for "${clip.title}"...`);
      const res = await fetch("/api/sniper/upload-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          video_path: clip.path,
          title: customTitle || clip.title,
          description: clip.description,
          tags: clip.tags,
          headless,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveJobId(data.job_id);
        setJobStatus("uploading_via_studio");
        setIsUploadDialogOpen(false);
        toast.success("Studio upload automation dispatched.");
      }
    } catch {
      toast.error("Failed to initiate YouTube Studio upload.");
    } finally {
      setIsUploadingStudio(false);
    }
  };

  return {
    targets,
    setTargets,
    spikeSensitivity,
    setSpikeSensitivity,
    clipDuration,
    setClipDuration,
    leadTime,
    setLeadTime,
    readyClips,
    isLoadingTargets,
    isLoadingClips,
    activeJobId,
    jobStatus,
    videoTopY,
    setVideoTopY,
    badgeColor,
    setBadgeColor,
    hookText,
    setHookText,
    badgeText,
    setBadgeText,
    fitMode,
    setFitMode,
    facecamCorner,
    setFacecamCorner,
    warmthBlend,
    setWarmthBlend,
    selectedClipForUpload,
    setSelectedClipForUpload,
    isUploadDialogOpen,
    setIsUploadDialogOpen,
    isUploadingStudio,
    saveTargets,
    fetchReadyClips,
    triggerSnipe,
    triggerLongEpisode,
    uploadToYouTubeStudio,
  };
}
