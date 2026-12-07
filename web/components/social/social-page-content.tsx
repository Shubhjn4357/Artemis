"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Clock,
  List,
  Plus,
  Share2,
  Zap,
} from "lucide-react";
import {
  type ScheduledPostItem,
  type SocialPlatform,
  createScheduledPost,
  deleteScheduledPost,
  getScheduledPosts,
  publishPostNow,
  updateScheduledPost,
} from "@/lib/api-social";
import {
  CollapsiblePanel,
  InteractiveReply,
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { useAsyncAction } from "@/hooks/use-async-action";
import { usePollingResource } from "@/hooks/use-polling-resource";
import { CalendarView } from "./calendar-view";
import { PostCard } from "./post-card";
import { MetadataDialog } from "./metadata-dialog";
import { AutomationDialog } from "./automation-drawer";
import { SocialConnectHub } from "./social-connect-hub";
import "@/styles/social.css";

export function SocialPageContent() {
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [platformFilter, setPlatformFilter] = useState<"all" | SocialPlatform>("all");
  const [editingPost, setEditingPost] = useState<Partial<ScheduledPostItem> | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [automationOpen, setAutomationOpen] = useState(false);

  const fetchPosts = useCallback(async () => getScheduledPosts(), []);
  const { data: postsData, loading, refresh } = usePollingResource(fetchPosts);
  const posts = postsData ?? [];

  const publishAction = useAsyncAction(
    async ({ setProgress }, id: string) => {
      setProgress(35);
      await publishPostNow(id);
      setProgress(85);
      await refresh(true);
    },
    { successMessage: "Published video to connected platforms.", autoClearMs: 4000 },
  );

  const deleteAction = useAsyncAction(
    async ({ setProgress }, id: string) => {
      setProgress(50);
      await deleteScheduledPost(id);
      await refresh(true);
    },
    { successMessage: "Scheduled post removed.", autoClearMs: 3500 },
  );

  const saveAction = useAsyncAction(
    async ({ setProgress }, data: Partial<ScheduledPostItem>) => {
      setProgress(40);
      if (data.id) {
        await updateScheduledPost(data as ScheduledPostItem);
      } else {
        await createScheduledPost({
          title: data.title || "Untitled Viral Short",
          caption: data.caption || "",
          platforms: data.platforms || ["youtube"],
          scheduled_for: data.scheduled_for || new Date().toISOString(),
          status: "scheduled",
          clip_id: data.clip_id || "clip-custom",
          thumbnail: data.thumbnail || "/banner.png",
          virality_score: 85,
          youtube_meta: data.youtube_meta,
          tiktok_meta: data.tiktok_meta,
          instagram_meta: data.instagram_meta,
        });
      }
      setProgress(85);
      await refresh(true);
      return Boolean(data.id);
    },
    {
      successMessage: (updated) => (updated ? "Post metadata updated." : "Post scheduled."),
      autoClearMs: 4000,
    },
  );

  const handleEdit = (post: ScheduledPostItem) => {
    setEditingPost(post);
    setDialogOpen(true);
  };

  const handleSelectDate = (date: Date) => {
    setEditingPost({
      scheduled_for: date.toISOString(),
      platforms: ["youtube", "tiktok", "instagram"],
    });
    setDialogOpen(true);
  };

  const filteredPosts = posts.filter((p) => {
    if (platformFilter === "all") return true;
    return p.platforms.includes(platformFilter);
  });

  const activeRunning = publishAction.running || deleteAction.running || saveAction.running;
  const activeProgress = publishAction.running
    ? publishAction.progress
    : deleteAction.running
      ? deleteAction.progress
      : saveAction.progress;
  const activeReply = publishAction.reply || deleteAction.reply || saveAction.reply;

  if (loading) {
    return <PageSkeleton variant="cards" cards={4} />;
  }

  return (
    <div className="page-social mx-auto w-full max-w-6xl px-4 py-8 space-y-6">
      <StudioPageHeader
        title="Social & Publishing"
        subtitle="Connect accounts, schedule posts, and track automatic uploads."
        icon={<Share2 className="size-5" />}
        actions={
          <>
            <Link href="/social/autodm">
              <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
                <Zap className="size-3.5" /> AutoDM &amp; Insights
              </Button>
            </Link>
            <Link href="/schedule">
              <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
                <Clock className="size-3.5" /> Queue Automation
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAutomationOpen(true)}
              className="gap-1.5 text-xs"
            >
              <Zap className="size-3.5" /> Rules
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingPost(null);
                setDialogOpen(true);
              }}
              className="gap-1.5 text-xs"
            >
              <Plus className="size-3.5" /> Schedule Post
            </Button>
          </>
        }
      />

      <InteractiveReply
        running={activeRunning}
        progress={activeProgress}
        loadingLabel={
          publishAction.running
            ? "Publishing to connected platforms..."
            : saveAction.running
              ? "Saving schedule..."
              : "Updating queue..."
        }
        reply={activeReply}
        onDismiss={() => {
          publishAction.clearReply();
          deleteAction.clearReply();
          saveAction.clearReply();
        }}
      />

      <CollapsiblePanel
        title="Connected Accounts"
        subtitle="Manage YouTube, Instagram, and TikTok publishing tokens"
        icon={<Share2 className="size-4" />}
        defaultOpen
      >
        <SocialConnectHub />
      </CollapsiblePanel>

      <StudioSurface className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Button
              variant={viewMode === "calendar" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("calendar")}
              className="h-8 gap-1.5 text-xs"
            >
              <CalendarIcon className="size-3.5" /> Calendar
            </Button>
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("list")}
              className="h-8 gap-1.5 text-xs"
            >
              <List className="size-3.5" /> Queue ({filteredPosts.length})
            </Button>
          </div>

          <div className="flex items-center gap-1">
            {(["all", "youtube", "tiktok", "instagram"] as const).map((plat) => (
              <Button
                key={plat}
                variant={platformFilter === plat ? "default" : "ghost"}
                size="sm"
                onClick={() => setPlatformFilter(plat)}
                className="h-7 px-2.5 text-xs capitalize"
              >
                {plat}
              </Button>
            ))}
          </div>
        </div>

        {viewMode === "calendar" ? (
          <CalendarView
            posts={filteredPosts}
            onSelectDate={handleSelectDate}
            onPublishNow={(id) => void publishAction.run(id)}
            onDelete={(id) => void deleteAction.run(id)}
            onEdit={handleEdit}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onPublishNow={(id) => void publishAction.run(id)}
                onDelete={(id) => void deleteAction.run(id)}
                onEdit={handleEdit}
              />
            ))}
            {filteredPosts.length === 0 && (
              <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
                No scheduled posts found. Click &ldquo;Schedule Post&rdquo; or select a date on the calendar.
              </div>
            )}
          </div>
        )}
      </StudioSurface>

      <MetadataDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        post={editingPost}
        onSave={async (data) => {
          await saveAction.run(data);
        }}
      />

      <AutomationDialog
        open={automationOpen}
        onOpenChange={setAutomationOpen}
        onSettingsUpdated={() => void refresh(true)}
      />
    </div>
  );
}
