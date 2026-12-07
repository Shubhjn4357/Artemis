"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar as CalendarIcon, Clock, List, Plus, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  type ScheduledPostItem,
  type SocialPlatform,
  createScheduledPost,
  deleteScheduledPost,
  getScheduledPosts,
  publishPostNow,
  updateScheduledPost,
} from "@/lib/api-social";
import { StudioPageFrame } from "@/components/app/studio-primitives";
import { CalendarView } from "./calendar-view";
import { PostCard } from "./post-card";
import { MetadataDialog } from "./metadata-dialog";
import { AutomationDialog } from "./automation-drawer";
import { SocialConnectHub } from "./social-connect-hub";

export function SocialPageContent() {
  const [posts, setPosts] = useState<ScheduledPostItem[]>([]);
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [platformFilter, setPlatformFilter] = useState<"all" | SocialPlatform>("all");
  const [editingPost, setEditingPost] = useState<Partial<ScheduledPostItem> | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [automationOpen, setAutomationOpen] = useState(false);

  const loadPosts = async () => {
    const list = await getScheduledPosts();
    setPosts(list);
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handlePublishNow = async (id: string) => {
    toast.promise(publishPostNow(id), {
      loading: "Publishing short to connected platforms...",
      success: "Successfully published video!",
      error: "Failed to publish post",
    });
    await loadPosts();
  };

  const handleDelete = async (id: string) => {
    await deleteScheduledPost(id);
    toast.success("Scheduled post removed");
    await loadPosts();
  };

  const handleEdit = (post: ScheduledPostItem) => {
    setEditingPost(post);
    setDialogOpen(true);
  };

  const handleSaveMetadata = async (data: Partial<ScheduledPostItem>) => {
    if (data.id) {
      await updateScheduledPost(data as ScheduledPostItem);
      toast.success("Post metadata updated!");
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
      toast.success("Post scheduled successfully!");
    }
    await loadPosts();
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

  return (
    <StudioPageFrame
      title="Social & Publishing"
      subtitle="Connect accounts, schedule posts, and track automatic uploads."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/social/autodm">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Zap className="size-3.5" /> AutoDM &amp; Insights
            </Button>
          </Link>
          <Link href="/schedule">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Clock className="size-3.5" /> Auto-Retry Queue
            </Button>
          </Link>
          <Button
            variant="outline"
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
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <SocialConnectHub />

      {/* Control bar: Views & Platform filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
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
              variant={platformFilter === plat ? "default" : "outline"}
              size="sm"
              onClick={() => setPlatformFilter(plat)}
              className="h-7 px-2.5 text-xs capitalize"
            >
              {plat}
            </Button>
          ))}
        </div>
      </div>

      {/* Content View */}
      {viewMode === "calendar" ? (
        <CalendarView
          posts={filteredPosts}
          onSelectDate={handleSelectDate}
          onPublishNow={handlePublishNow}
          onDelete={handleDelete}
          onEdit={handleEdit}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onPublishNow={handlePublishNow}
              onDelete={handleDelete}
              onEdit={handleEdit}
            />
          ))}
          {filteredPosts.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
              No scheduled posts found. Click &quot;Schedule Post&quot; or select a date on the calendar.
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <MetadataDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        post={editingPost}
        onSave={handleSaveMetadata}
      />

      <AutomationDialog
        open={automationOpen}
        onOpenChange={setAutomationOpen}
        onSettingsUpdated={loadPosts}
      />
      </div>
    </StudioPageFrame>
  );
}
