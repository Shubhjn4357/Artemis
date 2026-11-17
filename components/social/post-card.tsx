"use client";

import Image from "next/image";
import { CheckCircle2, Clock, MoreHorizontal, Send, Trash2 } from "lucide-react";
import { Youtube } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ScheduledPostItem, SocialPlatform } from "@/lib/api-social";

interface PostCardProps {
  post: ScheduledPostItem;
  onPublishNow: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (post: ScheduledPostItem) => void;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function PlatformBadge({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "youtube":
      return (
        <Badge variant="outline" className="gap-1 border-red-500/30 bg-red-500/10 text-red-500 text-[10px] px-1.5 py-0.5">
          <Youtube className="size-3" /> Shorts
        </Badge>
      );
    case "tiktok":
      return (
        <Badge variant="outline" className="gap-1 border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-[10px] px-1.5 py-0.5">
          TikTok
        </Badge>
      );
    case "instagram":
      return (
        <Badge variant="outline" className="gap-1 border-pink-500/30 bg-pink-500/10 text-pink-400 text-[10px] px-1.5 py-0.5">
          Reels
        </Badge>
      );
    default:
      return null;
  }
}

export function PostCard({ post, onPublishNow, onDelete, onEdit }: PostCardProps) {
  const scheduledDate = new Date(post.scheduled_for);
  const isPublished = post.status === "published";

  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-card p-3 shadow-sm transition-all hover:border-border hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2 pb-2">
          <div className="flex flex-wrap items-center gap-1">
            {post.platforms.map((p) => (
              <PlatformBadge key={p} platform={p} />
            ))}
          </div>

          <div className="flex items-center gap-1">
            {isPublished ? (
              <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                <CheckCircle2 className="size-3" /> Published
              </span>
            ) : (
              <span className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Clock className="size-3" />
                {formatTime(scheduledDate)}
              </span>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7 opacity-70 group-hover:opacity-100">
                  <MoreHorizontal className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(post)}>Edit Metadata</DropdownMenuItem>
                {!isPublished && (
                  <DropdownMenuItem onClick={() => onPublishNow(post.id)}>
                    <Send className="mr-2 size-3.5" /> Publish Now
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => onDelete(post.id)} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 size-3.5" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="relative my-1.5 h-24 w-full overflow-hidden rounded-lg bg-muted">
          {post.thumbnail ? (
            <Image
              src={post.thumbnail}
              alt={post.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 300px"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No Preview
            </div>
          )}
          {post.virality_score && (
            <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400 backdrop-blur-sm">
              🔥 {post.virality_score}
            </span>
          )}
        </div>

        <h4 className="line-clamp-1 font-medium text-sm text-foreground">{post.title}</h4>
        <p className="line-clamp-2 mt-0.5 text-xs text-muted-foreground">{post.caption}</p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-2 text-[11px] text-muted-foreground">
        <span>{formatDate(scheduledDate)}</span>
        {!isPublished && (
          <Button
            size="sm"
            variant="outline"
            className="h-6 gap-1 px-2 text-[11px] hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-500"
            onClick={() => onPublishNow(post.id)}
          >
            <Send className="size-2.5" /> Post
          </Button>
        )}
      </div>
    </div>
  );
}
