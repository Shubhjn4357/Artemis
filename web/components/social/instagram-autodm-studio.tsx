"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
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
import { toast } from "sonner";
import { StudioPageFrame, SectionPanel, HumanEmptyState } from "@/components/app/studio-primitives";
import { InteractiveReply, PageSkeleton, StudioPageHeader } from "@/components/studio/studio-surface";
import type { ActionReply } from "@/hooks/use-async-action";
import "@/styles/autodm.css";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface IgMedia {
  id: string;
  caption: string;
  media_type: string;
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  insights: {
    views: number;
    reach: number;
    likes: number;
    comments: number;
    shares: number;
    saved: number;
    total_interactions: number;
  };
}

interface AutoDmRule {
  id: string;
  name: string;
  mediaId: string;
  mediaTitle: string;
  mediaThumbnail: string;
  triggerType: string;
  keywordsJson: string;
  matchMode: string;
  requireFollow: number;
  followPromptText: string;
  publicReplyEnabled: number;
  publicReplyVariationsJson: string;
  dmText: string;
  dmButtonLabel: string;
  dmButtonUrl: string;
  isActive: number;
  triggeredCount: number;
}

interface AutoDmLog {
  id: string;
  ruleId: string;
  senderUsername: string;
  triggerText: string;
  followChecked: number;
  isFollower: number;
  status: string;
  errorMessage: string;
  createdAt: string;
}

export function InstagramAutoDmStudio() {
  const [connected, setConnected] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [connectingToken, setConnectingToken] = useState(false);
  const [account, setAccount] = useState<{ username: string; followers: number; mediaCount: number } | null>(null);
  const [media, setMedia] = useState<IgMedia[]>([]);
  const [rules, setRules] = useState<AutoDmRule[]>([]);
  const [logs, setLogs] = useState<AutoDmLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionReply, setActionReply] = useState<ActionReply | null>(null);

  // Builder state
  const [selectedMediaId, setSelectedMediaId] = useState<string>("ALL");
  const [selectedMediaTitle, setSelectedMediaTitle] = useState<string>("All Reels & Posts");
  const [selectedMediaThumb, setSelectedMediaThumb] = useState<string>("");
  const [ruleName, setRuleName] = useState("Reel Link AutoDM");
  const [triggerType, setTriggerType] = useState<"keyword_comment" | "any_comment" | "dm_keyword">("keyword_comment");
  const [keywords, setKeywords] = useState("LINK, GUIDE, FREE");
  const [matchMode, setMatchMode] = useState<"contains" | "exact">("contains");
  const [requireFollow, setRequireFollow] = useState(true);
  const [followPromptText, setFollowPromptText] = useState(
    "Hey! Follow our page first, then tap 'I'm Following' below to unlock your link."
  );
  const [publicReplyEnabled, setPublicReplyEnabled] = useState(true);
  const [publicVariations, setPublicVariations] = useState("Sent to your DM!\nCheck your inbox / message requests.");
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

  const handleSelectMedia = (item: IgMedia | null) => {
    if (!item) {
      setSelectedMediaId("ALL");
      setSelectedMediaTitle("All Reels & Posts");
      setSelectedMediaThumb("");
      return;
    }
    setSelectedMediaId(item.id);
    setSelectedMediaTitle(item.caption ? item.caption.slice(0, 48) : `Reel ${item.id.slice(-6)}`);
    setSelectedMediaThumb(item.thumbnail_url || item.media_url || "");
    toast.success("Selected media for AutoDM rule");
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dmText.trim()) {
      toast.error("Enter a DM message");
      return;
    }
    setSaving(true);
    try {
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
      toast.success("AutoDM workflow saved");
      setActionReply({ tone: "success", message: `Saved AutoDM workflow "${ruleName}"` });
      await loadAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save rule";
      toast.error(msg);
      setActionReply({ tone: "error", message: msg });
    } finally {
      setSaving(false);
    }
  };

  const toggleRule = async (rule: AutoDmRule) => {
    await fetch("/api/instagram/autodm", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rule.id, isActive: rule.isActive !== 1 }),
    });
    await loadAll();
  };

  const deleteRule = async (id: string) => {
    await fetch(`/api/instagram/autodm?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast.success("Rule deleted");
    await loadAll();
  };

  const handleConnectToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setConnectingToken(true);
    try {
      const r = await fetch("/api/social-hub/connections/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "instagram-standalone", access_token: tokenInput.trim() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Failed to connect token");
      toast.success(`Connected @${d.account?.username || "Instagram"}`);
      setTokenInput("");
      await loadAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Invalid token");
    } finally {
      setConnectingToken(false);
    }
  };

  const totalViews = media.reduce((sum, m) => sum + (m.insights?.views || 0), 0);
  const totalReach = media.reduce((sum, m) => sum + (m.insights?.reach || 0), 0);
  const totalInteractions = media.reduce((sum, m) => sum + (m.insights?.total_interactions || 0), 0);
  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/instagram`
      : "https://artemis.aerotech.workers.dev/api/webhooks/instagram";

  if (loading && !account && media.length === 0 && rules.length === 0) {
    return <PageSkeleton variant="cards" cards={4} />;
  }

  return (
    <div className="page-autodm mx-auto w-full max-w-6xl px-4 py-8 space-y-6">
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
            <Button variant="ghost" size="sm" onClick={loadAll} disabled={loading}>
              <RefreshCw className={`mr-1.5 size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </>
        }
      />

      <InteractiveReply
        running={saving || connectingToken}
        progress={saving ? 65 : connectingToken ? 55 : 0}
        loadingLabel={saving ? "Saving AutoDM workflow..." : "Connecting Instagram token..."}
        reply={actionReply}
        onDismiss={() => setActionReply(null)}
      />

      <div className="space-y-6">
        {/* Account Performance Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SectionPanel className="p-3.5">
            <p className="text-xs text-muted-foreground">Account</p>
            <p className="mt-1 truncate text-base font-semibold">
              {connected && account ? `@${account.username}` : "Not connected"}
            </p>
          </SectionPanel>
          <SectionPanel className="p-3.5">
            <p className="text-xs text-muted-foreground">Followers</p>
            <p className="mt-1 text-base font-semibold">{account?.followers?.toLocaleString() ?? 0}</p>
          </SectionPanel>
          <SectionPanel className="p-3.5">
            <p className="text-xs text-muted-foreground">Recent Views</p>
            <p className="mt-1 text-base font-semibold">{totalViews.toLocaleString()}</p>
          </SectionPanel>
          <SectionPanel className="p-3.5">
            <p className="text-xs text-muted-foreground">Reach / Interactions</p>
            <p className="mt-1 text-base font-semibold">
              {totalReach.toLocaleString()} / {totalInteractions.toLocaleString()}
            </p>
          </SectionPanel>
        </div>

        {/* Media Picker with Live Insights */}
        <SectionPanel
          title="1. Pick an Instagram Video or Post"
          hint="Click any uploaded Reel/Post below, or apply your automation to all posts."
          action={
            <Button
              type="button"
              size="sm"
              variant={selectedMediaId === "ALL" ? "default" : "outline"}
              onClick={() => handleSelectMedia(null)}
            >
              All Reels &amp; Posts
            </Button>
          }
        >
          {!connected ? (
            <HumanEmptyState
              icon={<Link2 className="size-5" />}
              title="Instagram account asset not linked to token"
              hint={insightsError || "Your current token has no Instagram account assigned. Click 'Generate token' next to your account in Meta Dashboard → Instagram → API setup with Unified login, and paste it below."}
              action={
                <div className="flex w-full max-w-md flex-col gap-2">
                  <form onSubmit={handleConnectToken} className="flex gap-2">
                    <Input
                      type="password"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Paste Meta Generated Access Token..."
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm" disabled={connectingToken}>
                      {connectingToken ? "Connecting..." : "Connect"}
                    </Button>
                  </form>
                  <Link href="/social" className="text-xs text-muted-foreground underline underline-offset-2">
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
                    className={`group overflow-hidden rounded-xl border text-left transition ${
                      selected ? "border-primary ring-2 ring-primary/30" : "border-border/70 hover:border-primary/50"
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
                    <div className="space-y-1 p-2 text-[11px]">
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
                          <MessageCircle className="size-3" /> {item.insights.comments.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </SectionPanel>

        {/* AutoDM Workflow Builder + Live DM Preview */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <SectionPanel
            title="2. Build AutoDM Workflow"
            hint={`Target: ${selectedMediaTitle}`}
          >
            <form onSubmit={handleCreateRule} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rule-name">Rule Name</Label>
                  <Input
                    id="rule-name"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="e.g. Send Course Link"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="trigger-type">Trigger Event</Label>
                  <select
                    id="trigger-type"
                    value={triggerType}
                    onChange={(e) =>
                      setTriggerType(e.target.value as "keyword_comment" | "any_comment" | "dm_keyword")
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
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
                    <Label htmlFor="keywords">Trigger Keywords (comma separated)</Label>
                    <Input
                      id="keywords"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      placeholder="LINK, GUIDE, FREE"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="match-mode">Match Mode</Label>
                    <select
                      id="match-mode"
                      value={matchMode}
                      onChange={(e) => setMatchMode(e.target.value as "contains" | "exact")}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="contains">Contains Word</option>
                      <option value="exact">Exact Match</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Follow Gate */}
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      <UserCheck className="size-4 text-primary" /> Require Follow Before Sending Link
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Checks if the user follows you. If not, asks them to follow and tap &quot;I&apos;m Following&quot;.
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
                  />
                )}
              </div>

              {/* Public Comment Reply */}
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-2.5">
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
                  />
                )}
              </div>

              {/* Reward DM */}
              <div className="space-y-1.5">
                <Label htmlFor="dm-text">Direct Message Text</Label>
                <Textarea
                  id="dm-text"
                  value={dmText}
                  onChange={(e) => setDmText(e.target.value)}
                  rows={3}
                  placeholder="Write the DM you want to send..."
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="btn-label">CTA Button Label (Optional)</Label>
                  <Input
                    id="btn-label"
                    value={dmButtonLabel}
                    onChange={(e) => setDmButtonLabel(e.target.value)}
                    placeholder="Open Link"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="btn-url">CTA Button URL (Optional)</Label>
                  <Input
                    id="btn-url"
                    value={dmButtonUrl}
                    onChange={(e) => setDmButtonUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                <Plus className="mr-1.5 size-4" />
                {saving ? "Saving..." : "Save AutoDM Workflow"}
              </Button>
            </form>
          </SectionPanel>

          {/* Live DM Preview */}
          <div className="space-y-4">
            <SectionPanel title="Live DM Preview" hint="What the user sees in Instagram DM">
              <div className="space-y-3 rounded-xl border border-border bg-background p-3.5 text-xs">
                {requireFollow && (
                  <div className="space-y-1.5 rounded-lg border border-dashed border-border p-2.5">
                    <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                      If Not Following Yet
                    </p>
                    <p className="text-foreground">{followPromptText}</p>
                    <span className="inline-block rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                      I&apos;m Following ✅
                    </span>
                  </div>
                )}

                <div className="space-y-2 rounded-lg bg-muted/60 p-3">
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                    {requireFollow ? "After Follow Verified" : "Instant DM"}
                  </p>
                  <p className="whitespace-pre-wrap text-foreground">{dmText || "Your message..."}</p>
                  {dmButtonLabel.trim() && dmButtonUrl.trim() && (
                    <div className="rounded-md border border-border bg-card py-1.5 text-center font-medium text-primary">
                      {dmButtonLabel}
                    </div>
                  )}
                </div>
              </div>
            </SectionPanel>

            <SectionPanel title="Meta Webhook Setup" hint="Runs on Cloudflare Free Worker">
              <div className="space-y-2 text-xs">
                <div>
                  <p className="font-medium text-muted-foreground">Callback URL</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <code className="flex-1 truncate rounded bg-muted px-2 py-1">{webhookUrl}</code>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="Copy webhook URL"
                      onClick={() => {
                        navigator.clipboard.writeText(webhookUrl);
                        toast.success("Webhook URL copied");
                      }}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <div>
                  <p className="font-medium text-muted-foreground">Verify Token</p>
                  <code className="mt-1 block rounded bg-muted px-2 py-1 text-[11px]">
                    Set via INSTAGRAM_WEBHOOK_VERIFY_TOKEN secret
                  </code>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Subscribe to <strong>comments</strong> and <strong>messages</strong> in Meta Developer Console → Webhooks.
                </p>
              </div>
            </SectionPanel>
          </div>
        </div>

        {/* Active Rules */}
        <SectionPanel title={`Active Workflows (${rules.length})`}>
          {rules.length === 0 ? (
            <HumanEmptyState
              icon={<Sparkles className="size-5" />}
              title="No AutoDM rules yet"
              hint="Create your first workflow above to automatically reply to comments and DMs."
            />
          ) : (
            <div className="space-y-2">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 p-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{r.name}</span>
                      <Badge variant="outline">{r.triggerType.replace("_", " ")}</Badge>
                      {r.requireFollow === 1 && (
                        <Badge variant="secondary">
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
                    <Switch checked={r.isActive === 1} onCheckedChange={() => toggleRule(r)} />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Delete rule"
                      onClick={() => deleteRule(r.id)}
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>

        {/* Recent Executions */}
        <SectionPanel title={`Recent Activity (${logs.length})`}>
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No webhook events recorded yet.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/35 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Send className="size-3.5 text-muted-foreground" />
                    <span className="font-medium">{l.senderUsername || "IG User"}</span>
                    <span className="truncate text-muted-foreground">&quot;{l.triggerText}&quot;</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={l.status === "sent" ? "default" : "outline"}>{l.status}</Badge>
                    {l.errorMessage && <span className="text-destructive">{l.errorMessage}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>
      </div>
    </div>
  );
}
