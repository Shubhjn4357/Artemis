"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, BarChart3, TrendingUp, Sparkles, Video, Eye, ThumbsUp, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SocialProviderIcon } from "@/components/social-provider-icon";
import { ViewsChart, type DailyViews } from "@/components/views-chart";
import { useSession } from "@/lib/auth-client";
import {
  PROVIDER_LABELS,
  formatDateTime,
  formatMetric,
  type PerformanceSummary,
} from "@/lib/social";

const RANGES = [7, 30, 90] as const;

interface ViewsTimeseries {
  days: DailyViews[];
  measured_days: number;
  min_days: number;
}

function StatTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-xl border bg-card/60 p-4 shadow-sm">
      <div className="flex items-center justify-between text-muted-foreground">
        <p className="text-xs font-medium">{label}</p>
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

function ViewsSection() {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const [series, setSeries] = useState<ViewsTimeseries | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/social/performance/timeseries?days=${range}`, { cache: "no-store" })
      .then(async (res) => (res.ok ? ((await res.json()) as ViewsTimeseries) : null))
      .then((data) => {
        if (!cancelled && data) setSeries(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [range]);

  return (
    <section className="rounded-2xl border bg-card/40 p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-wide">Daily Cross-Platform Views</h2>
          <p className="text-xs text-muted-foreground">Track organic engagement trajectory across channels</p>
        </div>
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          value={String(range)}
          onValueChange={(val) => val && setRange(Number(val) as (typeof RANGES)[number])}
        >
          {RANGES.map((option) => (
            <ToggleGroupItem key={option} value={String(option)} className="px-2.5 text-xs">
              {option}d
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="h-[240px] w-full pt-2">
        {!series ? (
          <Skeleton className="h-[220px] w-full rounded-xl" />
        ) : series.measured_days < series.min_days ? (
          <p className="py-16 text-center text-xs text-muted-foreground">
            Waiting for minimum data ({series.measured_days}/{series.min_days} days)
          </p>
        ) : (
          <ViewsChart days={series.days} />
        )}
      </div>
    </section>
  );
}

export default function AnalyticsPage() {
  const { data: session, isPending } = useSession();
  const [performance, setPerformance] = useState<PerformanceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/social/performance", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load performance metrics");
        return (await res.json()) as PerformanceSummary;
      })
      .then((data) => {
        if (!cancelled) setPerformance(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (isPending || isLoading) {
    return (
      <main className="mx-auto w-full max-w-5xl px-6 py-12">
        <Skeleton className="h-48 w-full rounded-2xl" />
      </main>
    );
  }

  const totalViews = performance?.by_provider.reduce((acc, row) => acc + (row.total_views || 0), 0) || 0;
  const totalLikes = performance?.by_provider.reduce((acc, row) => acc + (row.total_likes || 0), 0) || 0;
  const totalComments = performance?.by_provider.reduce((acc, row) => acc + (row.total_comments || 0), 0) || 0;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight">Channel Analytics</h1>
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
              Live Telemetry
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Multi-platform performance analysis for Shorts, Reels, and TikTok clips.
          </p>
        </div>
        <Link href="/social">
          <Button size="sm" variant="outline" className="gap-2 text-xs">
            <TrendingUp className="h-3.5 w-3.5" />
            Social Automation
          </Button>
        </Link>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
        <StatTile
          label="Published Clips"
          value={formatMetric(performance?.total_published || 0)}
          icon={Video}
        />
        <StatTile
          label="Total Views"
          value={formatMetric(totalViews)}
          icon={Eye}
        />
        <StatTile
          label="Likes & Hearts"
          value={formatMetric(totalLikes)}
          icon={ThumbsUp}
        />
        <StatTile
          label="User Comments"
          value={formatMetric(totalComments)}
          icon={MessageSquare}
        />
      </div>

      {/* Timeseries Graph */}
      <ViewsSection />

      {/* Platform Breakdown Table */}
      <div className="mt-10">
        <h2 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground mb-3">
          Performance By Platform
        </h2>
        <div className="overflow-x-auto rounded-xl border bg-card/40">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left font-medium text-muted-foreground border-b">
              <tr>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3 text-right">Published</th>
                <th className="px-4 py-3 text-right">Total Views</th>
                <th className="px-4 py-3 text-right">Avg Views</th>
                <th className="px-4 py-3 text-right">Likes</th>
                <th className="px-4 py-3 text-right">Comments</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {performance?.by_provider.map((row) => (
                <tr key={row.provider} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-semibold flex items-center gap-2">
                    <SocialProviderIcon provider={row.provider} className="h-4 w-4" />
                    <span>{PROVIDER_LABELS[row.provider] || row.provider}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.posts}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">{formatMetric(row.total_views)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMetric(row.avg_views)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMetric(row.total_likes)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMetric(row.total_comments)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Performing Clips */}
      {performance?.top_posts && performance.top_posts.length > 0 && (
        <div className="mt-10 mb-8">
          <h2 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground mb-3">
            Top Performing Clips
          </h2>
          <div className="divide-y rounded-xl border bg-card/40">
            {performance.top_posts.map((post) => (
              <div key={post.id} className="flex items-center justify-between gap-4 p-4 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <SocialProviderIcon provider={post.provider} className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{post.hook_title || post.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Published {formatDateTime(post.published_at)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold tabular-nums text-foreground">
                    {formatMetric(post.metrics?.views)} views
                  </span>
                  {post.external_url && (
                    <a
                      href={post.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground p-1"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
