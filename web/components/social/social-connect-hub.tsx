"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, BarChart3, CheckCircle2, Link2, RefreshCw, Send, Unplug } from "lucide-react";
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

  // Only show platforms that have OAuth credentials configured in .env or are already connected
  const readyProviders = providers.filter((p) => p.configured || p.connected);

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

      {/* Ready OAuth Provider Grid */}
      {readyProviders.length > 0 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {readyProviders.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-xl border border-border/60 bg-background/60 p-3 text-xs">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold truncate">{p.name}</span>
                {p.connected ? <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" /> : null}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                {p.connected ? (p.account?.username || "Connected") : "Ready to connect"}
              </p>
              <div className="mt-2.5 flex gap-1.5">
                {p.connected ? (
                  <Button size="sm" variant="ghost" className="h-8 w-full text-xs text-red-400 hover:text-red-300" onClick={async () => { await fetch(`/api/social-hub/connections/${p.id}`, { method: "DELETE" }); loadAll(); }}>
                    <Unplug className="mr-1.5 size-3.5" /> Disconnect
                  </Button>
                ) : (
                  <>
                    <Button size="sm" variant="secondary" className="h-8 flex-1 text-xs" onClick={() => connectOAuth(p)}>
                      Connect {p.name.split(" ")[0]}
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" title="Connect with Access Token" onClick={() => setSetupTarget(p)}>
                      Token
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : loaded && !backendOffline ? (
        <p className="rounded-xl border border-dashed border-border/60 px-4 py-4 text-center text-xs text-muted-foreground">
          No social platforms have OAuth keys configured in your backend <code className="rounded bg-muted px-1">.env</code> yet.
        </p>
      ) : null}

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
      {readyProviders.length > 0 && (
      <div className="rounded-xl border border-border/60 bg-background/50 p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold">Publish Targets:</span>
          {readyProviders.map((p) => (
            <label key={p.id} className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedTargets.includes(p.id)}
                onChange={(e) => setSelectedTargets((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))}
              />
              <span>{p.name}</span>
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
      )}
    </div>
  );
}
