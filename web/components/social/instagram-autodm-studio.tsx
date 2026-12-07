"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  Heart,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { HumanEmptyState } from "@/components/app/studio-primitives";
import {
  CollapsiblePanel,
  InteractiveReply,
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAsyncAction } from "@/hooks/use-async-action";
import { AutoDmPreviewPanel } from "./autodm-preview-panel";
import "@/styles/autodm.css";

interface IgMedia {
  id: string;
  caption: string;
  media_type: string;
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  insights: {
    views: number;
    reach: number;
    likes: number;
    comments: number;
    total_interactions: number;
  };
}

interface AutoDmRule {
  id: string;
  name: string;
  mediaId: string;
  mediaTitle: string;
  triggerType: string;
  requireFollow: number;
  dmText: string;
  isActive: number;
  triggeredCount: number;
}

interface AutoDmLog {
  id: string;
  senderUsername: string;
  triggerText: string;
  status: string;
  errorMessage: string;
}

export function InstagramAutoDmStudio() {
  const [connected, setConnected] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [account, setAccount] = useState<{
    username: string;
    followers: number;
    mediaCount: number;
  } | null>(null);
  const [media, setMedia] = useState<IgMedia[]>([]);
  const [rules, setRules] = useState<AutoDmRule[]>([]);
  const [logs, setLogs] = useState<AutoDmLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedMediaId, setSelectedMediaId] = useState<string>("ALL");
  const [selectedMediaTitle, setSelectedMediaTitle] = useState<string>("All Reels & Posts");
  const [selectedMediaThumb, setSelectedMediaThumb] = useState<string>("");
  const [ruleName, setRuleName] = useState("Reel Link AutoDM");
  const [triggerType, setTriggerType] = useState<"keyword_comment" | "any_comment" | "dm_keyword">(
    "keyword_comment",
  );
  const [keywords, setKeywords] = useState("LINK, GUIDE, FREE");
  const [matchMode, setMatchMode] = useState<"contains" | "exact">("contains");
  const [requireFollow, setRequireFollow] = useState(true);
  const [followPromptText, setFollowPromptText] = useState(
    "Hey! Follow our page first, then tap 'I'm Following' below to unlock your link.",
  );
  const [publicReplyEnabled, setPublicReplyEnabled] = useState(true);
  const [publicVariations, setPublicVariations] = useState(
    "Sent to your DM!\nCheck your inbox / message requests.",
  );
  const [dmText, setDmText] = useState("Here is the link you asked for!");
  const [dmButtonLabel, setDmButtonLabel] = useState("Open Link");
  const [dmButtonUrl, setDmButtonUrl] = useState("https://artemis.aerotech.workers.dev");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [insRes, dmRes] = await Promise.all([
        fetch("/api/instagram/insights", { cache: "no-store" }),
        fetch("/api/instagram/autodm", { cache: "no-store" }),
      ]);
      if (insRes.ok) {
        const ins = await insRes.json();
        setConnected(Boolean(ins.connected));
        setInsightsError(ins.error || null);
        setAccount(ins.account || null);
        setMedia(Array.isArray(ins.media) ? ins.media : []);
      }
      if (dmRes.ok) {
        const dm = await dmRes.json();
        setRules(Array.isArray(dm.rules) ? dm.rules : []);
        setLogs(Array.isArray(dm.logs) ? dm.logs : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(45);
      await loadAll();
      setProgress(95);
    },
    { successMessage: "Instagram insights and AutoDM rules refreshed.", autoClearMs: 3000 },
  );

  const saveAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!dmText.trim()) throw new Error("Enter a DM message before saving.");
      setProgress(40);
      const res = await fetch("/api/instagram/autodm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ruleName,
          mediaId: selectedMediaId,
          mediaTitle: selectedMediaTitle,
          mediaThumbnail: selectedMediaThumb,
          triggerType,
          keywords,
          matchMode,
          requireFollow,
          followPromptText,
          publicReplyEnabled,
          publicReplyVariations: publicVariations,
          dmText,
          dmButtonLabel,
          dmButtonUrl,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to save rule");
      }
      setProgress(85);
      await loadAll();
      return `Saved AutoDM workflow "${ruleName}".`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const toggleAction = useAsyncAction(
    async ({ setProgress }, rule: AutoDmRule) => {
      setProgress(50);
      const res = await fetch("/api/instagram/autodm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, isActive: rule.isActive !== 1 }),
      });
      if (!res.ok) throw new Error("Failed to update rule state.");
      await loadAll();
      return rule.isActive !== 1 ? `Enabled "${rule.name}".` : `Paused "${rule.name}".`;
    },
    { successMessage: (msg) => msg, autoClearMs: 3000 },
  );

  const deleteAction = useAsyncAction(
    async ({ setProgress }, id: string) => {
      setProgress(50);
      const res = await fetch(`/api/instagram/autodm?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete rule.");
      await loadAll();
    },
    { successMessage: "AutoDM rule deleted.", autoClearMs: 3500 },
  );

  const connectAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!tokenInput.trim()) throw new Error("Paste an Instagram access token first.");
      setProgress(45);
      const r = await fetch("/api/social-hub/connections/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "instagram-standalone", access_token: tokenInput.trim() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Failed to connect token");
      setTokenInput("");
      setProgress(90);
      await loadAll();
      return `Connected @${d.account?.username || "Instagram"}.`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const handleSelectMedia = (item: IgMedia | null) => {
    if (!item) {
      setSelectedMediaId("ALL");
      setSelectedMediaTitle("All Reels & Posts");
      setSelectedMediaThumb("");
      saveAction.setReply({ tone: "info", message: "Targeting all Reels & Posts." });
      return;
    }
    const label = item.caption ? item.caption.slice(0, 48) : `Reel ${item.id.slice(-6)}`;
    setSelectedMediaId(item.id);
    setSelectedMediaTitle(label);
    setSelectedMediaThumb(item.thumbnail_url || item.media_url || "");
    saveAction.setReply({ tone: "info", message: `Selected "${label}" for AutoDM.` });
  };

  const totalViews = media.reduce((sum, m) => sum + (m.insights?.views || 0), 0);
  const totalReach = media.reduce((sum, m) => sum + (m.insights?.reach || 0), 0);
  const totalInteractions = media.reduce((sum, m) => sum + (m.insights?.total_interactions || 0), 0);
  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/instagram`
      : "https://artemis.aerotech.workers.dev/api/webhooks/instagram";

  const busy =
    saveAction.running ||
    connectAction.running ||
    toggleAction.running ||
    deleteAction.running ||
    refreshAction.running;
  const activeReply =
    saveAction.reply ||
    connectAction.reply ||
    toggleAction.reply ||
    deleteAction.reply ||
    refreshAction.reply;
  const activeProgress = saveAction.running
    ? saveAction.progress
    : connectAction.running
      ? connectAction.progress
      : toggleAction.running
        ? toggleAction.progress
        : deleteAction.running
          ? deleteAction.progress
          : refreshAction.progress;

  if (loading && !account && media.length === 0 && rules.length === 0) {
    return <PageSkeleton variant="cards" cards={4} />;
  }

  return (
    <div className="page-autodm mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
      <StudioPageHeader
        title="Instagram Insights & AutoDM"
        subtitle="Track reel performance and auto-reply to comments or DMs with optional follow verification."
        icon={<MessageCircle className="size-5" />}
        actions={
          <>
            <Link href="/social">
              <Button variant="ghost" size="sm">
                <Link2 className="mr-1.5 size-3.5" /> Social Hub
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void refreshAction.run()}
              disabled={refreshAction.running}
            >
              <RefreshCw
                className={`mr-1.5 size-3.5 ${refreshAction.running ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </>
        }
      />

      <InteractiveReply
        running={busy}
        progress={activeProgress}
        loadingLabel={
          saveAction.running
            ? "Saving AutoDM workflow..."
            : connectAction.running
              ? "Connecting Instagram token..."
              : toggleAction.running
                ? "Updating workflow status..."
                : deleteAction.running
                  ? "Removing workflow..."
                  : "Refreshing Instagram insights..."
        }
        reply={activeReply}
        onDismiss={() => {
          saveAction.clearReply();
          connectAction.clearReply();
          toggleAction.clearReply();
          deleteAction.clearReply();
          refreshAction.clearReply();
        }}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StudioSurface className="p-4">
          <p className="text-xs text-muted-foreground">Account</p>
          <p className="mt-1 truncate text-base font-semibold">
            {connected && account ? `@${account.username}` : "Not connected"}
          </p>
        </StudioSurface>
        <StudioSurface className="p-4">
          <p className="text-xs text-muted-foreground">Followers</p>
          <p className="mt-1 text-base font-semibold tabular-nums">
            {account?.followers?.toLocaleString() ?? 0}
          </p>
        </StudioSurface>
        <StudioSurface className="p-4">
          <p className="text-xs text-muted-foreground">Recent Views</p>
          <p className="mt-1 text-base font-semibold tabular-nums">{totalViews.toLocaleString()}</p>
        </StudioSurface>
        <StudioSurface className="p-4">
          <p className="text-xs text-muted-foreground">Reach / Interactions</p>
          <p className="mt-1 text-base font-semibold tabular-nums">
            {totalReach.toLocaleString()} / {totalInteractions.toLocaleString()}
          </p>
        </StudioSurface>
      </div>

      <CollapsiblePanel
        title="1. Pick an Instagram Video or Post"
        subtitle="Click any uploaded Reel/Post below, or apply your automation to all posts"
        badge={selectedMediaId === "ALL" ? "All Posts" : "Selected"}
        icon={<Eye className="size-4" />}
        defaultOpen
      >
        <div className="space-y-4 pt-1">
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant={selectedMediaId === "ALL" ? "default" : "secondary"}
              onClick={() => handleSelectMedia(null)}
            >
              All Reels &amp; Posts
            </Button>
          </div>

          {!connected ? (
            <HumanEmptyState
              icon={<Link2 className="size-5" />}
              title="Instagram account asset not linked to token"
              hint={
                insightsError ||
                "Generate a token next to your account in Meta Dashboard → Instagram → API setup, and paste it below."
              }
              action={
                <div className="flex w-full max-w-md flex-col gap-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void connectAction.run();
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <Input
                      type="password"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Paste Meta Generated Access Token..."
                      className="h-9 border-0 bg-background/70 text-xs"
                    />
                    <Button type="submit" size="sm" disabled={connectAction.running}>
                      {connectAction.running ? "Connecting..." : "Connect"}
                    </Button>
                  </form>
                  <Link
                    href="/social"
                    className="text-xs text-muted-foreground underline underline-offset-2"
                  >
                    Or reconnect via OAuth on Social page
                  </Link>
                </div>
              }
            />
          ) : media.length === 0 ? (
            <HumanEmptyState
              icon={<Eye className="size-5" />}
              title="No media found yet"
              hint="Upload a Reel or post on Instagram, then click Refresh."
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {media.map((item) => {
                const selected = selectedMediaId === item.id;
                const thumb = item.thumbnail_url || item.media_url;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMedia(item)}
                    className={`group overflow-hidden rounded-2xl bg-background/60 text-left transition ${
                      selected ? "ring-2 ring-primary" : "hover:bg-background/85"
                    }`}
                  >
                    <div className="relative aspect-[9/16] w-full bg-muted">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.caption || "Instagram media"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                          {item.media_type}
                        </div>
                      )}
                      {selected && (
                        <span className="absolute right-1.5 top-1.5 rounded-full bg-primary p-1 text-primary-foreground">
                          <CheckCircle2 className="size-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 p-2.5 text-[11px]">
                      <p className="truncate font-medium text-foreground">
                        {item.caption || item.media_product_type || "Reel"}
                      </p>
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Eye className="size-3" /> {item.insights.views.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Heart className="size-3" /> {item.insights.likes.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="size-3" />{" "}
                          {item.insights.comments.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </CollapsiblePanel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <StudioSurface className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">2. Build AutoDM Workflow</h2>
            <p className="text-xs text-muted-foreground">Target: {selectedMediaTitle}</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveAction.run();
            }}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rule-name" className="text-xs">
                  Rule Name
                </Label>
                <Input
                  id="rule-name"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="e.g. Send Course Link"
                  className="border-0 bg-background/70"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="trigger-type" className="text-xs">
                  Trigger Event
                </Label>
                <select
                  id="trigger-type"
                  value={triggerType}
                  onChange={(e) =>
                    setTriggerType(
                      e.target.value as "keyword_comment" | "any_comment" | "dm_keyword",
                    )
                  }
                  className="h-9 w-full rounded-md bg-background/70 px-3 text-sm outline-none"
                >
                  <option value="keyword_comment">Specific Keyword in Comment</option>
                  <option value="any_comment">Any Comment on Post</option>
                  <option value="dm_keyword">Specific Keyword in DM</option>
                </select>
              </div>
            </div>

            {triggerType !== "any_comment" && (
              <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                <div className="space-y-1.5">
                  <Label htmlFor="keywords" className="text-xs">
                    Trigger Keywords (comma separated)
                  </Label>
                  <Input
                    id="keywords"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="LINK, GUIDE, FREE"
                    className="border-0 bg-background/70"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="match-mode" className="text-xs">
                    Match Mode
                  </Label>
                  <select
                    id="match-mode"
                    value={matchMode}
                    onChange={(e) => setMatchMode(e.target.value as "contains" | "exact")}
                    className="h-9 w-full rounded-md bg-background/70 px-3 text-sm outline-none"
                  >
                    <option value="contains">Contains Word</option>
                    <option value="exact">Exact Match</option>
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-2.5 rounded-2xl bg-background/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <UserCheck className="size-4 text-primary" /> Require Follow Before Sending Link
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Checks if the user follows you. If not, asks them to follow and tap &quot;I&apos;m
                    Following&quot;.
                  </p>
                </div>
                <Switch checked={requireFollow} onCheckedChange={setRequireFollow} />
              </div>
              {requireFollow && (
                <Textarea
                  value={followPromptText}
                  onChange={(e) => setFollowPromptText(e.target.value)}
                  rows={2}
                  placeholder="Message sent when user is not following yet..."
                  className="border-0 bg-muted/40"
                />
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl bg-background/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Auto-Reply Publicly to Comment</p>
                  <p className="text-xs text-muted-foreground">
                    Picks a random line below so replies feel natural.
                  </p>
                </div>
                <Switch checked={publicReplyEnabled} onCheckedChange={setPublicReplyEnabled} />
              </div>
              {publicReplyEnabled && (
                <Textarea
                  value={publicVariations}
                  onChange={(e) => setPublicVariations(e.target.value)}
                  rows={2}
                  placeholder="One reply variation per line..."
                  className="border-0 bg-muted/40"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dm-text" className="text-xs">
                Direct Message Text
              </Label>
              <Textarea
                id="dm-text"
                value={dmText}
                onChange={(e) => setDmText(e.target.value)}
                rows={3}
                placeholder="Write the DM you want to send..."
                className="border-0 bg-background/70"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="btn-label" className="text-xs">
                  CTA Button Label (Optional)
                </Label>
                <Input
                  id="btn-label"
                  value={dmButtonLabel}
                  onChange={(e) => setDmButtonLabel(e.target.value)}
                  placeholder="Open Link"
                  className="border-0 bg-background/70"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="btn-url" className="text-xs">
                  CTA Button URL (Optional)
                </Label>
                <Input
                  id="btn-url"
                  value={dmButtonUrl}
                  onChange={(e) => setDmButtonUrl(e.target.value)}
                  placeholder="https://..."
                  className="border-0 bg-background/70"
                />
              </div>
            </div>

            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              <Plus className="mr-1.5 size-4" />
              {saveAction.running ? "Saving..." : "Save AutoDM Workflow"}
            </Button>
          </form>
        </StudioSurface>

        <AutoDmPreviewPanel
          requireFollow={requireFollow}
          followPromptText={followPromptText}
          dmText={dmText}
          dmButtonLabel={dmButtonLabel}
          dmButtonUrl={dmButtonUrl}
          webhookUrl={webhookUrl}
          onCopyWebhook={() => {
            navigator.clipboard.writeText(webhookUrl);
            saveAction.setReply({ tone: "success", message: "Webhook URL copied to clipboard." });
          }}
        />
      </div>

      <CollapsiblePanel
        title={`Active Workflows (${rules.length})`}
        subtitle="Enable, pause, or remove comment-to-DM rules"
        icon={<Sparkles className="size-4" />}
        defaultOpen
      >
        {rules.length === 0 ? (
          <HumanEmptyState
            icon={<Sparkles className="size-5" />}
            title="No AutoDM rules yet"
            hint="Create your first workflow above to automatically reply to comments and DMs."
          />
        ) : (
          <div className="space-y-2.5 pt-1">
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background/60 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{r.name}</span>
                    <Badge variant="secondary" className="border-0">
                      {r.triggerType.replace("_", " ")}
                    </Badge>
                    {r.requireFollow === 1 && (
                      <Badge variant="secondary" className="border-0 bg-primary/10 text-primary">
                        <ShieldCheck className="mr-1 size-3" /> Follow Gate
                      </Badge>
                    )}
                    <span className="text-muted-foreground">{r.triggeredCount} sent</span>
                  </div>
                  <p className="mt-1 truncate text-muted-foreground">
                    Target: {r.mediaTitle || r.mediaId} • DM: {r.dmText}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={r.isActive === 1}
                    disabled={busy}
                    onCheckedChange={() => void toggleAction.run(r)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Delete rule"
                    disabled={busy}
                    onClick={() => void deleteAction.run(r.id)}
                  >
                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CollapsiblePanel>

      <CollapsiblePanel
        title={`Recent Activity (${logs.length})`}
        subtitle="Latest Instagram webhook events and DM deliveries"
        icon={<Send className="size-4" />}
      >
        {logs.length === 0 ? (
          <p className="pt-1 text-xs text-muted-foreground">No webhook events recorded yet.</p>
        ) : (
          <div className="space-y-2 pt-1 text-xs">
            {logs.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/60 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Send className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{l.senderUsername || "IG User"}</span>
                  <span className="truncate text-muted-foreground">&quot;{l.triggerText}&quot;</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={l.status === "sent" ? "default" : "secondary"} className="border-0">
                    {l.status}
                  </Badge>
                  {l.errorMessage && <span className="text-destructive">{l.errorMessage}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </CollapsiblePanel>
    </div>
  );
}
