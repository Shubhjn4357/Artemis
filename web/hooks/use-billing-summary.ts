"use client";

import { useCallback, useEffect, useState } from "react";

export interface BillingSummary {
  monetization_enabled: boolean;
  plan: string;
  subscription_status: string;
  subscription_provider?: string | null;
  cancel_at?: string | null;
  period_end?: string | null;
  usage_count: number;
  usage_limit: number | null;
  remaining: number | null;
  usage_minutes?: number;
  minute_limit?: number | null;
  remaining_minutes?: number | null;
  output_short_side?: number | null;
  legacy_hd?: boolean;
  billing_interval?: "month" | "year";
  can_schedule_posts?: boolean;
  can_create_task: boolean;
  upgrade_required: boolean;
  reason: string | null;
  max_youtube_duration_seconds?: number;
  max_upload_duration_seconds?: number;
  max_upload_bytes?: number;
}

const LOCAL_SUMMARY: BillingSummary = {
  monetization_enabled: false,
  plan: "pro",
  subscription_status: "active",
  subscription_provider: "local",
  usage_count: 0,
  usage_limit: null,
  remaining: 999999,
  usage_minutes: 0,
  minute_limit: 999999,
  remaining_minutes: 999999,
  output_short_side: 1080,
  legacy_hd: true,
  can_schedule_posts: true,
  can_create_task: true,
  upgrade_required: false,
  reason: null,
  max_youtube_duration_seconds: 14400,
  max_upload_duration_seconds: 14400,
  max_upload_bytes: 3 * 1024 * 1024 * 1024, // 3 GB upload capacity
};

export function useBillingSummary(_enabled: boolean = true) {
  const [summary, setSummary] = useState<BillingSummary | null>(LOCAL_SUMMARY);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks/billing-summary");
      if (res.ok) {
        const data = await res.json();
        setSummary({ ...LOCAL_SUMMARY, ...data });
      }
    } catch {
      // Local fallback
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const update = useCallback((patch: Partial<BillingSummary>) => {
    setSummary((current) => (current ? { ...current, ...patch } : current));
  }, []);

  return [summary, update] as const;
}
