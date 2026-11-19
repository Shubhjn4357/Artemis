"use client";

import { Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export interface PlatformDef {
  id: string;
  name: string;
  icon: React.ElementType;
  color: string;
  badge: string;
  placeholder: string;
  scopes: string[];
}

interface SocialConnectDialogProps {
  platform: PlatformDef | null;
  handleInput: string;
  setHandleInput: (val: string) => void;
  isConnecting: boolean;
  onAuthorize: () => void;
  onClose: () => void;
}

export function SocialConnectDialog({
  platform,
  handleInput,
  setHandleInput,
  isConnecting,
  onAuthorize,
  onClose,
}: SocialConnectDialogProps) {
  return (
    <Dialog open={!!platform} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="size-5 text-emerald-400" />
            Connect {platform?.name}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Authorize ArtemisStudio to automate video publishing and analytics for your channel.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2 text-xs">
          <div>
            <Label className="text-xs">Channel or Account Handle</Label>
            <Input
              placeholder={platform?.placeholder || "@Handle"}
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
              {platform?.scopes.map((s, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isConnecting}>
            Cancel
          </Button>
          <Button size="sm" onClick={onAuthorize} disabled={isConnecting} className="gap-1.5 font-semibold">
            <Check className="size-3.5" /> Authorize & Connect
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
