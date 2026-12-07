"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, BarChart3, CheckCircle2, RefreshCw, Send, Unplug } from "lucide-react";
import { InteractiveReply } from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsyncAction } from "@/hooks/use-async-action";

interface PostizProviderItem {
  id: string;
  name: string;
  env_id?: string;
  env_secret?: string;
  configured: boolean;
  connected: boolean;
  account?: { username?: string; name?: string } | null;
  postiz_file?: string | null;
}

interface AnalyticsMetric {
  provider: string;
  connected: boolean;
  handle?: string;
  followers?: number;
  views?: number;
  impressions?: number;
  posts?: number;
  quota_remaining_pct?: number;
  uploads_remaining?: number;
  error?: string;
}

export function SocialConnectHub() {
  const [providers, setProviders] = useState<PostizProviderItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [backendOffline, setBackendOffline] = useState(false);
  const [metrics, setMetrics] = useState<AnalyticsMetric[]>([]);
  const [setupTarget, setSetupTarget] = useState<PostizProviderItem | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [directToken, setDirectToken] = useState("");
  const [selectedTargets, setSelectedTargets] = useState<string[]>([
    "youtube",
    "twitch",
    "instagram-standalone",
  ]);
  const [pubTitle, setPubTitle] = useState("");
  const [pubMessage, setPubMessage] = useState("");
  const [pubVideoUrl, setPubVideoUrl] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      const [pRes, aRes] = await Promise.all([
        fetch("/api/social-hub/providers"),
        fetch("/api/social-hub/analytics"),
      ]);
      if (pRes.ok) {
        const list = (await pRes.json()).providers;
        setProviders(Array.isArray(list) ? list : []);
        setBackendOffline(false);
      } else {
        setBackendOffline(true);
      }
      if (aRes.ok) setMetrics((await aRes.json()).metrics || []);
    } catch {
      setBackendOffline(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const refreshAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(50);
      await fetchAll();
      setProgress(95);
    },
    { successMessage: "Connected accounts refreshed.", autoClearMs: 3000 },
  );

  const oauthAction = useAsyncAction(
    async ({ setProgress }, p: PostizProviderItem) => {
      if (!p.configured) {
        setSetupTarget(p);
        return "Configure credentials or paste an access token below.";
      }
      setProgress(45);
      const r = await fetch(`/api/social-hub/oauth/${p.id}/authorize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          redirect_uri: `${window.location.origin}/api/social-hub/oauth/${p.id}/callback`,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        throw new Error(data.detail || `Failed to start ${p.name} OAuth`);
      }
      setProgress(95);
      window.location.href = data.url;
      return `Redirecting to ${p.name}...`;
    },
    { successMessage: (msg) => msg, autoClearMs: 3500 },
  );

  const saveCredsAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!setupTarget) throw new Error("Select a provider first.");
      setProgress(45);
      const r = await fetch("/api/social-hub/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: setupTarget.id,
          client_id: clientId,
          client_secret: clientSecret,
        }),
      });
      if (!r.ok) throw new Error("Failed to save OAuth credentials.");
      const name = setupTarget.name;
      setSetupTarget(null);
      setClientId("");
      setClientSecret("");
      setProgress(90);
      await fetchAll();
      return `Saved ${name} OAuth credentials.`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4000 },
  );

  const tokenAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!setupTarget || !directToken.trim()) {
        throw new Error("Paste an access token first.");
      }
      setProgress(45);
      const r = await fetch("/api/social-hub/connections/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: setupTarget.id,
          access_token: directToken.trim(),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Invalid access token");
      const name = setupTarget.name;
      setSetupTarget(null);
      setDirectToken("");
      setProgress(90);
      await fetchAll();
      return `Connected ${name} (${d.account?.username || "Token Verified"}).`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const disconnectAction = useAsyncAction(
    async ({ setProgress }, providerId: string) => {
      setProgress(50);
      const r = await fetch(`/api/social-hub/connections/${providerId}`, { method: "DELETE" });
      if (!r.ok) throw new Error("Failed to disconnect account.");
      setProgress(90);
      await fetchAll();
    },
    { successMessage: "Account disconnected.", autoClearMs: 3500 },
  );

  const publishAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!pubMessage.trim() && !pubTitle.trim()) {
        throw new Error("Enter a title or message before publishing.");
      }
      setProgress(40);
      const r = await fetch("/api/social-hub/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providers: selectedTargets,
          title: pubTitle,
          message: pubMessage,
          video_url: pubVideoUrl,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || "Multi-platform publish failed");
      setProgress(95);
      return `Dispatched to ${selectedTargets.length} platform(s).`;
    },
    { successMessage: (msg) => msg, autoClearMs: 4500 },
  );

  const readyProviders = providers.filter((p) => p.configured || p.connected);
  const busy =
    refreshAction.running ||
    oauthAction.running ||
    saveCredsAction.running ||
    tokenAction.running ||
    disconnectAction.running ||
    publishAction.running;
  const activeReply =
    publishAction.reply ||
    tokenAction.reply ||
    saveCredsAction.reply ||
    disconnectAction.reply ||
    oauthAction.reply ||
    refreshAction.reply;
  const activeProgress = publishAction.running
    ? publishAction.progress
    : tokenAction.running
      ? tokenAction.progress
      : saveCredsAction.running
        ? saveCredsAction.progress
        : disconnectAction.running
          ? disconnectAction.progress
          : oauthAction.running
            ? oauthAction.progress
            : refreshAction.progress;

  return (
    <div id="connected-accounts" className="space-y-4 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Connect YouTube, Instagram, Twitch, and more to publish directly from Artemis Studio.
        </p>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refreshAction.run()}
          disabled={refreshAction.running}
        >
          <RefreshCw
            className={`mr-1.5 size-3.5 ${refreshAction.running ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      <InteractiveReply
        running={busy}
        progress={activeProgress}
        loadingLabel={
          publishAction.running
            ? "Dispatching multi-platform post..."
            : tokenAction.running
              ? "Verifying access token..."
              : saveCredsAction.running
                ? "Saving OAuth credentials..."
                : disconnectAction.running
                  ? "Disconnecting account..."
                  : oauthAction.running
                    ? "Starting OAuth flow..."
                    : "Refreshing accounts..."
        }
        reply={activeReply}
        onDismiss={() => {
          refreshAction.clearReply();
          oauthAction.clearReply();
          saveCredsAction.clearReply();
          tokenAction.clearReply();
          disconnectAction.clearReply();
          publishAction.clearReply();
        }}
      />

      {backendOffline && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-500/10 px-4 py-3 text-xs text-amber-600 dark:text-amber-200">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="size-4 shrink-0 text-amber-500" />
            Local studio backend is offline. Start{" "}
            <code className="rounded bg-background/60 px-1">npm run server</code> and paste your
            tunnel URL in Settings to connect accounts.
          </span>
          <Link href="/settings" className="font-semibold text-amber-500 underline underline-offset-2">
            Open Settings
          </Link>
        </div>
      )}

      {metrics.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {metrics.map((m) => (
            <div key={m.provider} className="rounded-2xl bg-background/60 p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold uppercase">
                <span>{m.provider}</span>
                <Badge variant="secondary" className="border-0 bg-emerald-500/10 text-[10px] text-emerald-500">
                  {m.handle || "Connected"}
                </Badge>
              </div>
              {m.error ? (
                <p className="mt-1 truncate text-[11px] text-amber-500">{m.error}</p>
              ) : (
                <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <BarChart3 className="size-3 text-sky-400" /> {m.followers ?? 0} followers
                  </span>
                  <span>{m.views ?? 0} views</span>
                  {m.uploads_remaining !== undefined && (
                    <span className="text-emerald-500">{m.uploads_remaining} YT left</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {readyProviders.length > 0 ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {readyProviders.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl bg-background/60 p-3.5 text-xs"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold truncate">{p.name}</span>
                {p.connected ? <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" /> : null}
              </div>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                {p.connected ? p.account?.username || "Connected" : "Ready to connect"}
              </p>
              <div className="mt-3 flex gap-1.5">
                {p.connected ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-full text-xs text-destructive hover:bg-destructive/10"
                    disabled={busy}
                    onClick={() => void disconnectAction.run(p.id)}
                  >
                    <Unplug className="mr-1.5 size-3.5" /> Disconnect
                  </Button>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 flex-1 text-xs"
                      disabled={busy}
                      onClick={() => void oauthAction.run(p)}
                    >
                      Connect {p.name.split(" ")[0]}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2.5 text-xs"
                      title="Connect with Access Token"
                      onClick={() => setSetupTarget(p)}
                    >
                      Token
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : loaded && !backendOffline ? (
        <p className="rounded-2xl bg-background/50 px-4 py-5 text-center text-xs text-muted-foreground">
          No social platforms have OAuth keys configured in your backend{" "}
          <code className="rounded bg-muted px-1">.env</code> yet.
        </p>
      ) : null}

      {setupTarget && (
        <div className="space-y-3 rounded-2xl bg-amber-500/8 p-4">
          <div className="text-xs font-semibold">
            Configure {setupTarget.name} ({setupTarget.env_id} / {setupTarget.env_secret})
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Input
              className="h-8 border-0 bg-background/70 text-xs"
              placeholder={setupTarget.env_id || "Client ID"}
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            />
            <Input
              className="h-8 border-0 bg-background/70 text-xs"
              type="password"
              placeholder={setupTarget.env_secret || "Client Secret"}
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
            />
            <div className="flex gap-1.5">
              <Button
                size="sm"
                className="h-8 flex-1"
                disabled={busy}
                onClick={() => void saveCredsAction.run()}
              >
                Save Keys
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8"
                onClick={() => setSetupTarget(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Input
              className="h-8 flex-1 border-0 bg-background/70 text-xs"
              type="password"
              placeholder="Or paste Generated Access Token directly (no HTTPS tunnel needed)"
              value={directToken}
              onChange={(e) => setDirectToken(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              className="h-8"
              disabled={busy}
              onClick={() => void tokenAction.run()}
            >
              Connect with Token
            </Button>
          </div>
        </div>
      )}

      {readyProviders.length > 0 && (
        <div className="space-y-3 rounded-2xl bg-background/60 p-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold">Publish Targets:</span>
            {readyProviders.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selectedTargets.includes(p.id)}
                  onChange={(e) =>
                    setSelectedTargets((prev) =>
                      e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id),
                    )
                  }
                />
                <span>{p.name}</span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Input
              className="h-9 border-0 bg-muted/40 text-xs"
              placeholder="Post Title"
              value={pubTitle}
              onChange={(e) => setPubTitle(e.target.value)}
            />
            <Input
              className="h-9 border-0 bg-muted/40 text-xs"
              placeholder="Caption / Twitch Announcement"
              value={pubMessage}
              onChange={(e) => setPubMessage(e.target.value)}
            />
            <div className="flex gap-2">
              <Input
                className="h-9 flex-1 border-0 bg-muted/40 text-xs"
                placeholder="Public Video URL (for IG Reels)"
                value={pubVideoUrl}
                onChange={(e) => setPubVideoUrl(e.target.value)}
              />
              <Button
                size="sm"
                className="h-9 shrink-0 bg-amber-500 text-black hover:bg-amber-400"
                disabled={busy}
                onClick={() => void publishAction.run()}
              >
                <Send className="mr-1 size-3" /> Post
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
