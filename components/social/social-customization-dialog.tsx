"use client";

import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import type { SocialConnection } from "@/lib/api-social";

interface SocialCustomizationDialogProps {
  conn: SocialConnection | null;
  form: Partial<SocialConnection>;
  setForm: React.Dispatch<React.SetStateAction<Partial<SocialConnection>>>;
  onSave: () => void;
  onClose: () => void;
}

export function SocialCustomizationDialog({
  conn,
  form,
  setForm,
  onSave,
  onClose,
}: SocialCustomizationDialogProps) {
  return (
    <Dialog open={!!conn} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Settings2 className="size-4 text-emerald-400" />
            Customize {conn?.platform.toUpperCase()} Publishing
          </DialogTitle>
          <DialogDescription className="text-xs">
            Configure tailored titles, hashtags, and privacy for this platform.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2 text-xs">
          <div className="flex items-center justify-between rounded-lg border p-2.5 bg-muted/20">
            <div>
              <span className="font-medium text-foreground block">Inherit Common Settings</span>
              <span className="text-[11px] text-muted-foreground">
                Use global hashtags & title styles from Settings
              </span>
            </div>
            <Switch
              checked={form.inherit_defaults ?? true}
              onCheckedChange={(val) => setForm((f) => ({ ...f, inherit_defaults: val }))}
            />
          </div>

          {!form.inherit_defaults && (
            <div className="space-y-2.5 pt-1 border-t border-border/40">
              <div>
                <Label className="text-xs">Custom Title Template</Label>
                <Input
                  value={form.custom_title_template || ""}
                  onChange={(e) => setForm((f) => ({ ...f, custom_title_template: e.target.value }))}
                  placeholder="{title} #Shorts"
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Custom Caption / Description</Label>
                <Textarea
                  rows={2}
                  value={form.custom_caption_template || ""}
                  onChange={(e) => setForm((f) => ({ ...f, custom_caption_template: e.target.value }))}
                  placeholder="{caption}\n\nLink in bio!"
                  className="text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Platform Hashtags (comma separated)</Label>
                <Input
                  value={Array.isArray(form.custom_tags) ? form.custom_tags.join(", ") : ""}
                  onChange={(e) =>
                    setForm((f) => ({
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
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={onSave} className="font-semibold">
            Save Preferences
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
