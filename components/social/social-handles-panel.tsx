"use client";

import { useEffect, useState } from "react";
import {
  Video,
  Share2,
  Settings2,
  CheckCircle2,
  PlusCircle,
  Unlink,
  Sparkles,
  Layers,
  Radio,
  Sliders,
  ShieldCheck,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  type SocialConnection,
  connectSocialAccount,
  customizeSocialConnection,
  disconnectSocialAccount,
  getSocialConnections,
} from "@/lib/api-social";

interface PlatformDef {
  id: string;
  name: string;
  icon: typeof Video;
  color: string;
  badge: string;
  placeholder: string;
  scopes: string[];
}

const PLATFORMS: PlatformDef[] = [
  {
    id: "youtube",
    name: "YouTube Shorts",
    icon: Video,
    color: "text-red-500",
    badge: "Auto-Shorts",
    placeholder: "@MyCreatorChannel",
    scopes: ["Direct YouTube Upload", "Analytics & Insights", "Playlist & Draft Management"],
  },
  {
    id: "tiktok",
    name: "TikTok",
    icon: Share2,
    color: "text-cyan-400",
    badge: "FYP Sync",
    placeholder: "@tiktok_creator",
    scopes: ["Direct Video Publish", "User Profile Read", "Commercial Sound Access"],
  },
  {
    id: "instagram",
    name: "Instagram Reels",
    icon: Radio,
    color: "text-pink-500",
    badge: "Reels Pro",
    placeholder: "@instagram_reels",
    scopes: ["Instagram Graph Publish", "Basic Display", "Reels Performance Metrics"],
  },
  {
    id: "twitter",
    name: "X (Twitter)",
    icon: Layers,
    color: "text-sky-400",
    badge: "Viral Video",
    placeholder: "@x_creator",
    scopes: ["Post Tweets with Video", "Media Upload API", "Read Follower Analytics"],
  },
  {
    id: "linkedin",
    name: "LinkedIn Video",
    icon: Sliders,
    color: "text-blue-500",
    badge: "B2B Reach",
    placeholder: "Creator Company",
    scopes: ["Share On LinkedIn", "Company Video Post", "Member Read"],
  },
];

export function SocialHandlesPanel() {
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [connectModalPlatform, setConnectModalPlatform] = useState<PlatformDef | null>(null);
  const [handleInput, setHandleInput] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [customizingConn, setCustomizingConn] = useState<SocialConnection | null>(null);
  const [customForm, setCustomForm] = useState<Partial<SocialConnection>>({});

  const reload = async () => {
    const list = await getSocialConnections();
    setConnections(list);
  };

  useEffect(() => {
    reload();
  }, []);

  const handleOneClickAuthorize = async () => {
    if (!connectModalPlatform) return;
    setIsConnecting(true);
    const chosenHandle = handleInput.trim() || connectModalPlatform.placeholder;
    try {
      const res = await fetch(`/api/social/oauth/${connectModalPlatform.id}/connect-one-click`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_name: chosenHandle,
          auto_publish: true,
          scopes: connectModalPlatform.scopes,
        }),
      });
      if (res.ok) {
        toast.success(`1-Click Connected to ${connectModalPlatform.name} (${chosenHandle})!`);
        setConnectModalPlatform(null);
        setHandleInput("");
        await reload();
      } else {
        throw new Error("Failed to authenticate account");
      }
    } catch {
      // Fallback to local connection
      const fallback = await connectSocialAccount({
        platform: connectModalPlatform.id,
        account_name: chosenHandle,
        auto_publish: true,
      });
      toast.success(`Connected ${connectModalPlatform.name} (${fallback.account_name})!`);
      setConnectModalPlatform(null);
      setHandleInput("");
      await reload();
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async (connId: string, name: string) => {
    await disconnectSocialAccount(connId);
    toast.success(`Disconnected ${name}`);
    await reload();
  };

  const openCustomize = (conn: SocialConnection) => {
    setCustomizingConn(conn);
    setCustomForm({
      custom_title_template: conn.custom_title_template || "{title} #Shorts",
      custom_caption_template: conn.custom_caption_template || "{caption}\n\nFollow for more! 🚀",
      custom_tags: conn.custom_tags || ["shorts", "viral", "trending"],
      privacy: conn.privacy || "public",
      inherit_defaults: conn.inherit_defaults ?? true,
      auto_publish: conn.auto_publish ?? true,
    });
  };

  const handleSaveCustomize = async () => {
    if (!customizingConn) return;
    await customizeSocialConnection(customizingConn.id, customForm);
    toast.success(`Saved preferences for ${customizingConn.account_name}`);
    setCustomizingConn(null);
    await reload();
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 backdrop-blur-sm shadow-xs">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Radio className="size-4 text-emerald-400" />
            Social Media Accounts & Publishing Rules
          </h2>
          <p className="text-xs text-muted-foreground">
            Connect channels with 1-click authentication and customize per-platform templates.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
        {PLATFORMS.map((plat) => {
          const conn = connections.find((c) => c.platform.toLowerCase() === plat.id.toLowerCase());
          const isConnected = !!conn && conn.status === "active";
          const Icon = plat.icon;

          return (
            <div
              key={plat.id}
              className="flex flex-col justify-between p-3 rounded-xl border border-border/60 bg-muted/20 hover:border-border transition-colors gap-3"
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className={`size-4 ${plat.color} shrink-0`} />
                  <span className="text-xs font-semibold text-foreground truncate">{plat.name}</span>
                </div>
                {isConnected ? (
                  <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-[10px] px-1.5 py-0">
                    <CheckCircle2 className="size-2.5 mr-1" /> Active
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-muted-foreground px-1.5 py-0">
                    Not Linked
                  </Badge>
                )}
              </div>

              {isConnected ? (
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-foreground truncate">{conn.account_name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {conn.inherit_defaults ?? true ? "Global defaults" : "Custom settings"}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">{plat.badge}</p>
              )}

              <div className="flex items-center gap-1.5 pt-1 border-t border-border/40">
                {isConnected ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px] flex-1 gap-1"
                      onClick={() => openCustomize(conn)}
                    >
                      <Settings2 className="size-3" /> Customize
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDisconnect(conn.id, plat.name)}
                      title="Disconnect account"
                    >
                      <Unlink className="size-3.5" />
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="default"
                    className="h-7 text-[11px] w-full gap-1 bg-primary/90 hover:bg-primary font-medium"
                    onClick={() => {
                      setConnectModalPlatform(plat);
                      setHandleInput("");
                    }}
                  >
                    <PlusCircle className="size-3" /> 1-Click Connect
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 1-Click Connect & Permission Dialog */}
      <Dialog open={!!connectModalPlatform} onOpenChange={(open) => !open && setConnectModalPlatform(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="size-5 text-emerald-400" />
              Connect {connectModalPlatform?.name}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Authorize ArtemisStudio to automate video publishing and analytics for your channel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <Label className="text-xs">Channel or Account Handle</Label>
              <Input
                placeholder={connectModalPlatform?.placeholder || "@Handle"}
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                className="text-xs h-9 mt-1"
                autoFocus
              />
            </div>

            <div className="rounded-xl border border-border/60 p-3 bg-muted/20 space-y-2">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Check className="size-3.5 text-emerald-400" /> Required Permissions:
              </span>
              <ul className="space-y-1.5 text-muted-foreground text-[11px]">
                {connectModalPlatform?.scopes.map((s, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="size-1.5 rounded-full bg-emerald-400" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={() => setConnectModalPlatform(null)} disabled={isConnecting}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleOneClickAuthorize} disabled={isConnecting} className="gap-1.5 font-semibold">
              <Check className="size-3.5" /> Authorize & Connect
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Per-Platform Customization Dialog */}
      <Dialog open={!!customizingConn} onOpenChange={(open) => !open && setCustomizingConn(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Settings2 className="size-4 text-emerald-400" />
              Customize {customizingConn?.platform.toUpperCase()} Publishing
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure tailored titles, hashtags, and privacy for this platform.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border p-2.5 bg-muted/20">
              <div>
                <span className="font-medium text-foreground block">Inherit Common Settings</span>
                <span className="text-[11px] text-muted-foreground">Use global hashtags & title styles from Settings</span>
              </div>
              <Switch
                checked={customForm.inherit_defaults ?? true}
                onCheckedChange={(val) => setCustomForm((f) => ({ ...f, inherit_defaults: val }))}
              />
            </div>

            {!customForm.inherit_defaults && (
              <div className="space-y-2.5 pt-1 border-t border-border/40">
                <div>
                  <Label className="text-xs">Custom Title Template</Label>
                  <Input
                    value={customForm.custom_title_template || ""}
                    onChange={(e) => setCustomForm((f) => ({ ...f, custom_title_template: e.target.value }))}
                    placeholder="{title} #Shorts"
                    className="h-8 text-xs mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Custom Caption / Description</Label>
                  <Textarea
                    rows={2}
                    value={customForm.custom_caption_template || ""}
                    onChange={(e) => setCustomForm((f) => ({ ...f, custom_caption_template: e.target.value }))}
                    placeholder="{caption}\n\nLink in bio!"
                    className="text-xs mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Platform Hashtags (comma separated)</Label>
                  <Input
                    value={Array.isArray(customForm.custom_tags) ? customForm.custom_tags.join(", ") : ""}
                    onChange={(e) =>
                      setCustomForm((f) => ({
                        ...f,
                        custom_tags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    placeholder="shorts, viral, trending"
                    className="h-8 text-xs mt-1"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCustomizingConn(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSaveCustomize} className="font-semibold">
              Save Preferences
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
