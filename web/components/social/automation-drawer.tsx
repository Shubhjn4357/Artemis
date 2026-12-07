"use client";

import { useState } from "react";
import { Plus, Sliders, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  type AutomationSettings,
  getAutomationSettings,
  saveAutomationSettings,
} from "@/lib/api-social";

interface AutomationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSettingsUpdated: () => void;
}

export function AutomationDialog({ open, onOpenChange, onSettingsUpdated }: AutomationDialogProps) {
  const [settings, setSettings] = useState<AutomationSettings>(() => getAutomationSettings());
  const [newSlot, setNewSlot] = useState("12:00");

  const handleAddSlot = () => {
    if (!newSlot) return;
    if (settings.slots.includes(newSlot)) {
      toast.error("Time slot already exists");
      return;
    }
    const updated = [...settings.slots, newSlot].sort();
    setSettings({ ...settings, slots: updated });
  };

  const handleRemoveSlot = (slotToRemove: string) => {
    const updated = settings.slots.filter((s) => s !== slotToRemove);
    setSettings({ ...settings, slots: updated });
  };

  const handleSave = () => {
    saveAutomationSettings(settings);
    toast.success("Automation triggers and schedule slots saved!");
    onSettingsUpdated();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="size-4 text-amber-500" />
            Social Automation Triggers
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Main Toggle */}
          <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
            <div>
              <p className="font-medium text-xs">Auto-Schedule Queue</p>
              <p className="text-[11px] text-muted-foreground">
                Automatically allocate newly rendered viral shorts into the next optimal posting slot.
              </p>
            </div>
            <Switch
              checked={settings.auto_schedule_enabled}
              onCheckedChange={(val) => setSettings({ ...settings, auto_schedule_enabled: val })}
            />
          </div>

          {/* Posting Slots */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">Optimal Daily Posting Slots</Label>
            <div className="flex flex-wrap gap-1.5">
              {settings.slots.map((slot) => (
                <span
                  key={slot}
                  className="flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 font-mono text-xs shadow-xs"
                >
                  {slot}
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(slot)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Input
                type="time"
                value={newSlot}
                onChange={(e) => setNewSlot(e.target.value)}
                className="h-8 w-32 text-xs"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddSlot} className="h-8 gap-1 text-xs">
                <Plus className="size-3" /> Add Slot
              </Button>
            </div>
          </div>

          {/* Virality threshold */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Min Virality Score for Auto-Post</Label>
              <span className="font-mono text-xs font-bold text-emerald-500">
                {settings.min_virality_score} / 100
              </span>
            </div>
            <Slider
              value={[settings.min_virality_score]}
              min={50}
              max={95}
              step={5}
              onValueChange={([val]) => setSettings({ ...settings, min_virality_score: val })}
            />
            <p className="text-[10px] text-muted-foreground">
              Only video clips scoring above this threshold will be automatically scheduled.
            </p>
          </div>

          {/* Instant render auto publish */}
          <div className="flex items-center justify-between border-t pt-3">
            <div>
              <p className="font-medium text-xs">Instant Auto-Publish</p>
              <p className="text-[11px] text-muted-foreground">Publish immediately upon render completion without waiting</p>
            </div>
            <Switch
              checked={settings.auto_publish_on_render}
              onCheckedChange={(val) => setSettings({ ...settings, auto_publish_on_render: val })}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave}>
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
