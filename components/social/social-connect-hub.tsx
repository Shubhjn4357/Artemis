"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, BarChart3, CheckCircle2, KeyRound, Link2, RefreshCw, Send, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

const DEFAULT_PROVIDERS: PostizProviderItem[] = [
  { id: "youtube", name: "YouTube", env_id: "GOOGLE_CLIENT_ID", env_secret: "GOOGLE_CLIENT_SECRET", configured: false, connected: false },
  { id: "instagram-standalone", name: "Instagram (Standalone)", env_id: "INSTAGRAM_APP_ID", env_secret: "INSTAGRAM_APP_SECRET", configured: false, connected: false },
  { id: "instagram", name: "Instagram (Meta Business)", env_id: "FACEBOOK_APP_ID", env_secret: "FACEBOOK_APP_SECRET", configured: false, connected: false },
  { id: "twitch", name: "Twitch", env_id: "TWITCH_CLIENT_ID", env_secret: "TWITCH_CLIENT_SECRET", configured: false, connected: false },
  { id: "facebook", name: "Facebook Page", env_id: "FACEBOOK_APP_ID", env_secret: "FACEBOOK_APP_SECRET", configured: false, connected: false },
  { id: "tiktok", name: "TikTok", env_id: "TIKTOK_CLIENT_ID", env_secret: "TIKTOK_CLIENT_SECRET", configured: false, connected: false },
  { id: "threads", name: "Threads", env_id: "THREADS_APP_ID", env_secret: "THREADS_APP_SECRET", configured: false, connected: false },
  { id: "x", name: "X (Twitter)", env_id: "X_CLIENT_ID", env_secret: "X_CLIENT_SECRET", configured: false, connected: false },
];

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
  const [providers, setProviders] = useState<PostizProviderItem[]>(DEFAULT_PROVIDERS);
  const [backendOffline, setBackendOffline] = useState(false);
  const [metrics, setMetrics] = useState<AnalyticsMetric[]>([]);
  const [setupTarget, setSetupTarget] = useState<PostizProviderItem | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [directToken, setDirectToken] = useState("");
  const [selectedTargets, setSelectedTargets] = useState<string[]>(["youtube", "twitch", "instagram-standalone"]);
  const [pubTitle, setPubTitle] = useState("");
  const [pubMessage, setPubMessage] = useState("");
  const [pubVideoUrl, setPubVideoUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [pRes, aRes] = await Promise.all([fetch("/api/social-hub/providers"), fetch("/api/social-hub/analytics")]);
      if (pRes.ok) {
        const list = (await pRes.json()).providers;
        if (Array.isArray(list) && list.length > 0) setProviders(list);
        setBackendOffline(false);
      } else {
        setBackendOffline(true);
      }
      if (aRes.ok) setMetrics((await aRes.json()).metrics || []);
    } catch {
      setBackendOffline(true);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const connectOAuth = async (p: PostizProviderItem) => {
    if (!p.configured) {
      setSetupTarget(p);
      return;
    }
    const r = await fetch(`/api/social-hub/oauth/${p.id}/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ redirect_uri: `${window.location.origin}/api/social-hub/oauth/${p.id}/callback` }),
    });
    const data = await r.json();
    if (!r.ok) {
      toast.error(data.detail || `Failed to start ${p.name} OAuth`);
      return;
    }
    window.location.href = data.url;
  };

  const saveCreds = async () => {
    if (!setupTarget) return;
    const r = await fetch("/api/social-hub/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: setupTarget.id, client_id: clientId, client_secret: clientSecret }),
    });
    if (r.ok) {
      toast.success(`Saved ${setupTarget.name} OAuth credentials`);
      setSetupTarget(null);
      setClientId("");
      setClientSecret("");
      await loadAll();
    }
  };

  const saveDirectToken = async () => {
    if (!setupTarget || !directToken.trim()) return;
    const r = await fetch("/api/social-hub/connections/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: setupTarget.id, access_token: directToken.trim() }),
    });
    const d = await r.json();
    if (r.ok) {
      toast.success(`Connected ${setupTarget.name} (${d.account?.username || "Token Verified"})`);
      setSetupTarget(null);
      setDirectToken("");
      await loadAll();
    } else {
      toast.error(d.detail || "Invalid access token");
    }
  };

  const publishNow = async () => {
    if (!pubMessage.trim() && !pubTitle.trim()) return toast.error("Enter a title or message");
    setBusy(true);
    try {
      const r = await fetch("/api/social-hub/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providers: selectedTargets, title: pubTitle, message: pubMessage, video_url: pubVideoUrl }),
      });
      const data = await r.json();
      if (r.ok) {
        toast.success(`Dispatched to ${selectedTargets.length} platform(s)`);
        console.info("Postiz publish results:", data.results);
      } else {
        toast.error(data.detail || "Multi-platform publish failed");
      }
    } finally {
      setBusy(false);
    }
  };

  const featured = providers.slice(0, 10);

  return (
    <div id="connected-accounts" className="space-y-4 rounded-2xl border border-border/60 bg-card/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Link2 className="size-4 text-amber-400" /> Connected Social Accounts
          </h2>
          <p className="text-xs text-muted-foreground">
            Connect YouTube, Instagram, Twitch, and more to publish directly from Artemis Studio.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadAll}>
          <RefreshCw className="mr-1.5 size-3.5" /> Refresh
        </Button>
      </div>

      {backendOffline && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="size-4 shrink-0 text-amber-400" />
            Local studio backend is offline. Start <code className="rounded bg-black/30 px-1">npm run server</code> and paste your tunnel URL in Settings to connect accounts.
          </span>
          <Link href="/settings" className="font-semibold text-amber-300 underline underline-offset-2">
            Open Settings
          </Link>
        </div>
      )}

      {/* Live Cross-Platform Analytics */}
      {metrics.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {metrics.map((m) => (
            <div key={m.provider} className="rounded-lg border border-border bg-background/70 p-3 text-xs">
              <div className="flex items-center justify-between font-semibold uppercase">
                <span>{m.provider}</span>
                <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-400">
                  {m.handle || "Connected"}
                </Badge>
              </div>
              {m.error ? (
                <p className="mt-1 text-[11px] text-amber-400 truncate">{m.error}</p>
              ) : (
                <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1"><BarChart3 className="size-3 text-sky-400" /> {m.followers ?? 0} followers</span>
                  <span>{m.views ?? 0} views</span>
                  {m.uploads_remaining !== undefined && <span className="text-emerald-400">{m.uploads_remaining} YT left</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* OAuth Provider Grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {featured.map((p) => (
          <div key={p.id} className="flex flex-col justify-between rounded-lg border border-border bg-background/60 p-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold truncate">{p.name}</span>
              {p.connected ? <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" /> : null}
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground truncate">
              {p.connected ? (p.account?.username || "Connected") : p.configured ? "OAuth Ready" : `Needs ${p.env_id || "API Key"}`}
            </p>
            <div className="mt-2 flex gap-1">
              {p.connected ? (
                <Button size="sm" variant="ghost" className="h-7 w-full text-[11px] text-red-400" onClick={async () => { await fetch(`/api/social-hub/connections/${p.id}`, { method: "DELETE" }); loadAll(); }}>
                  <Unplug className="mr-1 size-3" /> Disconnect
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="secondary" className="h-7 flex-1 text-[11px]" onClick={() => connectOAuth(p)}>
                    Connect
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-2" title="Configure App ID / Secret" onClick={() => setSetupTarget(p)}>
                    <KeyRound className="size-3" />
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Inline OAuth App Credentials & Direct Token Drawer */}
      {setupTarget && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 space-y-2">
          <div className="text-xs font-semibold">Configure {setupTarget.name} ({setupTarget.env_id} / {setupTarget.env_secret})</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Input className="h-8 text-xs" placeholder={setupTarget.env_id || "Client ID"} value={clientId} onChange={(e) => setClientId(e.target.value)} />
            <Input className="h-8 text-xs" type="password" placeholder={setupTarget.env_secret || "Client Secret"} value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} />
            <div className="flex gap-1.5">
              <Button size="sm" className="h-8 flex-1" onClick={saveCreds}>Save Keys</Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => setSetupTarget(null)}>Cancel</Button>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-1 border-t border-amber-500/20 sm:flex-row">
            <Input className="h-8 flex-1 text-xs" type="password" placeholder="Or paste Generated Access Token directly (no HTTPS tunnel needed)" value={directToken} onChange={(e) => setDirectToken(e.target.value)} />
            <Button size="sm" variant="secondary" className="h-8" onClick={saveDirectToken}>Connect with Token</Button>
          </div>
        </div>
      )}

      {/* Cross-Platform Publish Box */}
      <div className="rounded-lg border border-border bg-background/50 p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold">Publish Targets:</span>
          {["youtube", "twitch", "instagram-standalone", "facebook"].map((pid) => (
            <label key={pid} className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedTargets.includes(pid)}
                onChange={(e) => setSelectedTargets((prev) => (e.target.checked ? [...prev, pid] : prev.filter((x) => x !== pid)))}
              />
              <span>{pid}</span>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input className="h-8 text-xs" placeholder="Post Title" value={pubTitle} onChange={(e) => setPubTitle(e.target.value)} />
          <Input className="h-8 text-xs" placeholder="Caption / Twitch Announcement" value={pubMessage} onChange={(e) => setPubMessage(e.target.value)} />
          <div className="flex gap-1.5">
            <Input className="h-8 text-xs" placeholder="Public Video URL (for IG Reels)" value={pubVideoUrl} onChange={(e) => setPubVideoUrl(e.target.value)} />
            <Button size="sm" className="h-8 bg-amber-500 text-black hover:bg-amber-400" disabled={busy} onClick={publishNow}>
              <Send className="mr-1 size-3" /> Post
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
