"use client";

import { useEffect, useState } from "react";
import {
  Video,
  Share2,
  Settings2,
  CheckCircle2,
  PlusCircle,
  Unlink,
  Radio,
  Sliders,
  Layers,
  Camera,
  MessageSquareCode,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  type SocialConnection,
  connectSocialAccount,
  customizeSocialConnection,
  disconnectSocialAccount,
  getSocialConnections,
} from "@/lib/api-social";
import {
  SocialConnectDialog,
  type PlatformDef,
} from "@/components/social/social-connect-dialog";
import { SocialCustomizationDialog } from "@/components/social/social-customization-dialog";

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
  {
    id: "facebook",
    name: "Facebook Reels",
    icon: Video,
    color: "text-indigo-400",
    badge: "FB Reels",
    placeholder: "@facebook_page",
    scopes: ["Pages Manage Posts", "Publish Video", "Page Insights"],
  },
  {
    id: "pinterest",
    name: "Pinterest Idea Pins",
    icon: Camera,
    color: "text-rose-500",
    badge: "Idea Pins",
    placeholder: "@pinterest_pins",
    scopes: ["Boards Read", "Pins Create", "Analytics"],
  },
  {
    id: "threads",
    name: "Threads Video",
    icon: MessageSquareCode,
    color: "text-emerald-400",
    badge: "Threads Sync",
    placeholder: "@threads_creator",
    scopes: ["Threads Basic", "Publish Media", "Engagement"],
  },
];

export function SocialHandlesPanel() {
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectModalPlatform, setConnectModalPlatform] = useState<PlatformDef | null>(null);
  const [handleInput, setHandleInput] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [customizingConn, setCustomizingConn] = useState<SocialConnection | null>(null);
  const [customForm, setCustomForm] = useState<Partial<SocialConnection>>({});

  useEffect(() => {
    loadConnections();
  }, []);

  const loadConnections = async () => {
    try {
      const data = await getSocialConnections();
      setConnections(data);
    } catch {
      toast.error("Failed to load connected social accounts");
    } finally {
      setLoading(false);
    }
  };

  const handleOneClickAuthorize = async () => {
    if (!connectModalPlatform) return;
    const cleanHandle = handleInput.trim() || connectModalPlatform.placeholder;
    setIsConnecting(true);
    try {
      const res = await fetch(`/api/social/oauth/${connectModalPlatform.id}/connect-one-click`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_name: cleanHandle,
          auto_publish: true,
          scopes: connectModalPlatform.scopes,
        }),
      });
      if (!res.ok) throw new Error("Connection failed");
      toast.success(`${connectModalPlatform.name} connected successfully!`);
      setConnectModalPlatform(null);
      setHandleInput("");
      await loadConnections();
    } catch {
      toast.error(`Could not connect ${connectModalPlatform.name}`);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async (connId: string, name: string) => {
    try {
      await disconnectSocialAccount(connId);
      toast.success(`Disconnected ${name}`);
      await loadConnections();
    } catch {
      toast.error("Failed to disconnect platform");
    }
  };

  const handleSaveCustomize = async () => {
    if (!customizingConn) return;
    try {
      await customizeSocialConnection(customizingConn.id, customForm);
      toast.success("Platform preferences saved");
      setCustomizingConn(null);
      await loadConnections();
    } catch {
      toast.error("Failed to save customization");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PLATFORMS.map((plat) => {
          const Icon = plat.icon;
          const conn = connections.find((c) => c.platform.toLowerCase() === plat.id);
          const isConnected = !!conn;

          return (
            <div
              key={plat.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                isConnected
                  ? "bg-card/80 border-primary/40 shadow-sm"
                  : "bg-card/40 border-border/60 hover:border-border"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${plat.color}`} />
                    <span className="text-xs font-bold text-foreground">{plat.name}</span>
                  </div>
                  <Badge variant={isConnected ? "default" : "outline"} className="text-[10px]">
                    {plat.badge}
                  </Badge>
                </div>
                <div className="mt-3">
                  {isConnected ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                      <CheckCircle2 className="size-3.5" />
                      <span className="truncate">{conn.account_name}</span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">{plat.placeholder}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 pt-2 border-t border-border/40">
                {isConnected ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px] flex-1 gap-1"
                      onClick={() => {
                        setCustomizingConn(conn);
                        setCustomForm(conn);
                      }}
                    >
                      <Settings2 className="size-3" /> Config
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDisconnect(conn.id, plat.name)}
                    >
                      <Unlink className="size-3.5" />
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    className="h-7 text-[11px] w-full gap-1 font-semibold"
                    onClick={() => {
                      setConnectModalPlatform(plat);
                      setHandleInput("");
                    }}
                  >
                    <PlusCircle className="size-3" /> Connect
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <SocialConnectDialog
        platform={connectModalPlatform}
        handleInput={handleInput}
        setHandleInput={setHandleInput}
        isConnecting={isConnecting}
        onAuthorize={handleOneClickAuthorize}
        onClose={() => setConnectModalPlatform(null)}
      />

      <SocialCustomizationDialog
        conn={customizingConn}
        form={customForm}
        setForm={setCustomForm}
        onSave={handleSaveCustomize}
        onClose={() => setCustomizingConn(null)}
      />
    </div>
  );
}
