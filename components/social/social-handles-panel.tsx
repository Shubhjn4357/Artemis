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
}

const PLATFORMS: PlatformDef[] = [
  { id: "youtube", name: "YouTube Shorts", icon: Video, color: "text-red-500", badge: "Auto-Shorts", placeholder: "@MyCreatorChannel" },
  { id: "tiktok", name: "TikTok", icon: Share2, color: "text-cyan-400", badge: "FYP Sync", placeholder: "@tiktok_creator" },
  { id: "instagram", name: "Instagram Reels", icon: Radio, color: "text-pink-500", badge: "Reels Pro", placeholder: "@instagram_reels" },
  { id: "twitter", name: "X (Twitter)", icon: Layers, color: "text-sky-400", badge: "Viral Video", placeholder: "@x_creator" },
  { id: "linkedin", name: "LinkedIn Video", icon: Sliders, color: "text-blue-500", badge: "B2B Reach", placeholder: "Creator Company" },
];

export function SocialHandlesPanel() {
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [connectModalPlatform, setConnectModalPlatform] = useState<PlatformDef | null>(null);
  const [handleInput, setHandleInput] = useState("");
  const [customizingConn, setCustomizingConn] = useState<SocialConnection | null>(null);
  const [customForm, setCustomForm] = useState<Partial<SocialConnection>>({});

  const reload = async () => {
    const list = await getSocialConnections();
    setConnections(list);
  };

  useEffect(() => {
    reload();
  }, []);

  const handleConnectSubmit = async () => {
    if (!connectModalPlatform || !handleInput.trim()) {
      toast.error("Please enter a valid handle or channel name");
      return;
    }
    const res = await connectSocialAccount({
      platform: connectModalPlatform.id,
      account_name: handleInput.trim(),
      auto_publish: true,
    });
    toast.success(`Connected ${connectModalPlatform.name} (${res.account_name})!`);
    setConnectModalPlatform(null);
    setHandleInput("");
    await reload();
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
    toast.success(`Updated settings for ${customizingConn.account_name}`);
    setCustomizingConn(null);
    await reload();
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 backdrop-blur-sm">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Radio className="size-4 text-emerald-400" />
            Connected Social Handles & Platform Rules
          </h2>
          <p className="text-xs text-muted-foreground">
            Connect channels and configure per-platform titles, tags, and posting rules.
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
                    <CheckCircle2 className="size-2.5 mr-1" /> Linked
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-muted-foreground px-1.5 py-0">
                    Off
                  </Badge>
                )}
              </div>

              <div className="min-h-[28px] flex items-center">
                {isConnected ? (
                  <p className="text-xs font-mono text-emerald-300 truncate" title={conn.account_name}>
                    {conn.account_id || conn.account_name}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground italic">Not connected</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-2 border-t border-border/40">
                {isConnected ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px] flex-1 gap-1 px-2 border-border/80"
                      onClick={() => openCustomize(conn)}
                    >
                      <Settings2 className="size-3" /> Customize
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 size-7 p-0 text-muted-foreground hover:text-destructive"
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
                    className="h-7 text-[11px] w-full gap-1 bg-primary/90 hover:bg-primary"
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

      {/* Connect Handle Modal */}
      <Dialog open={!!connectModalPlatform} onOpenChange={(open) => !open && setConnectModalPlatform(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Connect {connectModalPlatform?.name}</DialogTitle>
            <DialogDescription className="text-xs">Enter your channel or account handle to link with publishing pipeline.</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label className="text-xs">Handle / Channel ID</Label>
            <Input placeholder={connectModalPlatform?.placeholder || "@Handle"} value={handleInput} onChange={(e) => setHandleInput(e.target.value)} className="text-xs h-9 mt-1" autoFocus />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConnectModalPlatform(null)}>Cancel</Button>
            <Button size="sm" onClick={handleConnectSubmit}>Link Account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Customize Platform Modal */}
      <Dialog open={!!customizingConn} onOpenChange={(open) => !open && setCustomizingConn(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Settings2 className="size-4 text-emerald-400" />
              Customize {customizingConn?.platform.toUpperCase()} Publishing
            </DialogTitle>
            <DialogDescription className="text-xs">Set custom title and caption templates, or inherit global defaults.</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border p-2.5 bg-muted/20">
              <span className="font-medium text-foreground">Inherit Common User Settings</span>
              <Switch checked={customForm.inherit_defaults ?? true} onCheckedChange={(val) => setCustomForm((f) => ({ ...f, inherit_defaults: val }))} />
            </div>

            {!customForm.inherit_defaults && (
              <div className="space-y-2.5 pt-1 border-t border-border/40">
                <div>
                  <Label className="text-xs">Custom Title Template</Label>
                  <Input value={customForm.custom_title_template || ""} onChange={(e) => setCustomForm((f) => ({ ...f, custom_title_template: e.target.value }))} placeholder="{title} #Shorts" className="h-8 text-xs mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Custom Description / Caption</Label>
                  <Textarea rows={2} value={customForm.custom_caption_template || ""} onChange={(e) => setCustomForm((f) => ({ ...f, custom_caption_template: e.target.value }))} placeholder="{caption}\n\nLink in bio!" className="text-xs mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Tags (comma separated)</Label>
                  <Input value={Array.isArray(customForm.custom_tags) ? customForm.custom_tags.join(", ") : ""} onChange={(e) => setCustomForm((f) => ({ ...f, custom_tags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }))} placeholder="shorts, viral, trending" className="h-8 text-xs mt-1" />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCustomizingConn(null)}>Cancel</Button>
            <Button size="sm" onClick={handleSaveCustomize}>Save Preferences</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
