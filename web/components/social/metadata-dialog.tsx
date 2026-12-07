"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Youtube } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { ScheduledPostItem, SocialPlatform } from "@/lib/api-social";

interface MetadataDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: Partial<ScheduledPostItem> | null;
  onSave: (postData: Partial<ScheduledPostItem>) => void;
}

export function MetadataDialog({ open, onOpenChange, post, onSave }: MetadataDialogProps) {
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(["youtube", "tiktok", "instagram"]);
  const [dateTime, setDateTime] = useState("");

  // YouTube meta
  const [ytDescription, setYtDescription] = useState("");
  const [ytTags, setYtTags] = useState("");
  const [ytPrivacy, setYtPrivacy] = useState<"public" | "unlisted" | "private">("public");

  // TikTok meta
  const [ttHashtags, setTtHashtags] = useState("");
  const [ttDuet, setTtDuet] = useState(true);
  const [ttStitch, setTtStitch] = useState(true);

  // Instagram meta
  const [igHashtags, setIgHashtags] = useState("");
  const [igShareFeed, setIgShareFeed] = useState(true);

  useEffect(() => {
    if (post) {
      setTitle(post.title || "");
      setCaption(post.caption || "");
      setPlatforms(post.platforms || ["youtube", "tiktok", "instagram"]);
      if (post.scheduled_for) {
        const d = new Date(post.scheduled_for);
        const iso = d.toISOString().slice(0, 16);
        setDateTime(iso);
      } else {
        const nextHour = new Date(Date.now() + 3600 * 1000);
        setDateTime(nextHour.toISOString().slice(0, 16));
      }
      setYtDescription(post.youtube_meta?.description || "");
      setYtTags(post.youtube_meta?.tags?.join(", ") || "viral, shorts, trending");
      setYtPrivacy(post.youtube_meta?.privacy || "public");
      setTtHashtags(post.tiktok_meta?.hashtags?.join(" #") || "fyp #viral #trending");
      setTtDuet(post.tiktok_meta?.allow_duet ?? true);
      setTtStitch(post.tiktok_meta?.allow_stitch ?? true);
      setIgHashtags(post.instagram_meta?.hashtags?.join(" #") || "reels #viral #explore");
      setIgShareFeed(post.instagram_meta?.share_to_feed ?? true);
    }
  }, [post]);

  const togglePlatform = (p: SocialPlatform) => {
    if (platforms.includes(p)) {
      if (platforms.length > 1) {
        setPlatforms(platforms.filter((x) => x !== p));
      }
    } else {
      setPlatforms([...platforms, p]);
    }
  };

  const handleAiAutoFill = () => {
    const topic = title || "High-Impact Video Story";
    setTitle(`🔥 Why This Changes Everything: ${topic}`);
    setCaption(`You won't believe how this actually works. Watch until the end! What do you think about this? Let us know below 👇`);
    setYtDescription(`In this short, we break down ${topic}.\n\nSubscribe for daily deep-dives and viral clips! #Shorts`);
    setYtTags("viral, shorts, facts, mindblown, trending, ai");
    setTtHashtags("fyp #viral #mindblown #storytime #tech");
    setIgHashtags("viral #reels #explore #trending #creator");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: Partial<ScheduledPostItem> = {
      ...post,
      title: title || "Untitled Clip",
      caption,
      platforms,
      scheduled_for: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
      youtube_meta: {
        title: title || "Untitled Clip",
        description: ytDescription,
        tags: ytTags.split(",").map((t) => t.trim()).filter(Boolean),
        category: "Entertainment",
        privacy: ytPrivacy,
      },
      tiktok_meta: {
        caption,
        hashtags: ttHashtags.split(/[#\s,]+/).filter(Boolean),
        allow_duet: ttDuet,
        allow_stitch: ttStitch,
        commercial_content: false,
      },
      instagram_meta: {
        caption,
        hashtags: igHashtags.split(/[#\s,]+/).filter(Boolean),
        share_to_feed: igShareFeed,
        recommend_on_fb: true,
      },
    };
    onSave(updated);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="flex flex-row items-center justify-between pr-4">
          <DialogTitle>Schedule & Publish Metadata</DialogTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAiAutoFill}
            className="gap-1.5 text-xs text-amber-500 border-amber-500/30 hover:bg-amber-500/10"
          >
            <Sparkles className="size-3.5" /> AI Auto-Fill
          </Button>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Target Platforms */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Target Platforms</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={platforms.includes("youtube") ? "default" : "outline"}
                size="sm"
                onClick={() => togglePlatform("youtube")}
                className="gap-1.5 text-xs"
              >
                <Youtube className="size-3.5" /> YouTube Shorts
              </Button>
              <Button
                type="button"
                variant={platforms.includes("tiktok") ? "default" : "outline"}
                size="sm"
                onClick={() => togglePlatform("tiktok")}
                className="gap-1.5 text-xs"
              >
                TikTok
              </Button>
              <Button
                type="button"
                variant={platforms.includes("instagram") ? "default" : "outline"}
                size="sm"
                onClick={() => togglePlatform("instagram")}
                className="gap-1.5 text-xs"
              >
                Instagram Reels
              </Button>
            </div>
          </div>

          {/* Schedule Date & Time */}
          <div className="space-y-1.5">
            <Label htmlFor="post-schedule-time" className="text-xs font-semibold">Scheduled Date & Time</Label>
            <Input
              id="post-schedule-time"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="text-xs"
              required
            />
          </div>

          {/* General Metadata */}
          <div className="space-y-1.5">
            <Label htmlFor="post-title" className="text-xs font-semibold">Hook Title</Label>
            <Input
              id="post-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 5 Mindblowing Facts You Never Knew"
              maxLength={100}
              className="text-xs"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="post-caption" className="text-xs font-semibold">Default Caption / Copy</Label>
            <Textarea
              id="post-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write engaging caption with call-to-action..."
              rows={3}
              className="text-xs resize-none"
            />
          </div>

          {/* Platform Specific Settings */}
          <Tabs defaultValue="youtube" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="youtube" className="text-xs">YouTube</TabsTrigger>
              <TabsTrigger value="tiktok" className="text-xs">TikTok</TabsTrigger>
              <TabsTrigger value="instagram" className="text-xs">Instagram</TabsTrigger>
            </TabsList>

            <TabsContent value="youtube" className="space-y-3 pt-2">
              <div className="space-y-1">
                <Label className="text-xs">Shorts Description</Label>
                <Textarea
                  value={ytDescription}
                  onChange={(e) => setYtDescription(e.target.value)}
                  placeholder="Additional video description & channel links..."
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tags (comma separated)</Label>
                <Input
                  value={ytTags}
                  onChange={(e) => setYtTags(e.target.value)}
                  placeholder="shorts, viral, facts"
                  className="text-xs"
                />
              </div>
            </TabsContent>

            <TabsContent value="tiktok" className="space-y-3 pt-2">
              <div className="space-y-1">
                <Label className="text-xs">TikTok Hashtags</Label>
                <Input
                  value={ttHashtags}
                  onChange={(e) => setTtHashtags(e.target.value)}
                  placeholder="#fyp #viral #trending"
                  className="text-xs"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs">Allow Duet & Stitch</span>
                <Switch checked={ttDuet} onCheckedChange={(val) => { setTtDuet(val); setTtStitch(val); }} />
              </div>
            </TabsContent>

            <TabsContent value="instagram" className="space-y-3 pt-2">
              <div className="space-y-1">
                <Label className="text-xs">Instagram Hashtags</Label>
                <Input
                  value={igHashtags}
                  onChange={(e) => setIgHashtags(e.target.value)}
                  placeholder="#reels #explore #viral"
                  className="text-xs"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs">Share to Main Profile Feed</span>
                <Switch checked={igShareFeed} onCheckedChange={setIgShareFeed} />
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="pt-3">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save & Schedule</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
