"use client";

import { useState } from "react";
import { Check, Subtitles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { CaptionStyleItem } from "@/lib/video-studio-types";

interface CaptionStylePickerProps {
  styles: CaptionStyleItem[];
  selectedId: string;
  onSelect: (style: CaptionStyleItem) => void;
  disabled?: boolean;
}

export function CaptionStylePicker({
  styles,
  selectedId,
  onSelect,
  disabled = false,
}: CaptionStylePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = styles.find((s) => s.id === selectedId) ?? styles[0];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="w-full rounded-xl border border-border bg-background p-2 text-left transition-colors hover:bg-muted/40 disabled:opacity-50 space-y-2"
        >
          {selected && (
            <div
              className="h-12 w-full rounded-lg flex items-center justify-center px-3 border border-border/50"
              style={{ background: selected.bg_color }}
            >
              <span
                className={`text-xs font-extrabold tracking-tight ${selected.uppercase ? "uppercase" : ""}`}
                style={{ color: selected.primary_color }}
              >
                Watch <span style={{ color: selected.highlight_color }}>This</span> Caption
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="flex items-center gap-1.5 min-w-0">
              <Subtitles className="size-3.5 text-primary shrink-0" />
              <span className="truncate text-xs font-semibold text-foreground">{selected?.name ?? "Caption Style"}</span>
            </span>
            <Badge variant="secondary" className="text-[10px] shrink-0">
              {styles.length} Styles
            </Badge>
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="bg-card text-card-foreground border-border max-w-2xl">
        <DialogHeader>
          <DialogTitle>Caption Style Preview Cards ({styles.length} Styles)</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
          {styles.map((st) => {
            const isSelected = st.id === selectedId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  onSelect(st);
                  setOpen(false);
                }}
                className={`rounded-xl border p-2.5 text-left transition-colors space-y-2 ${
                  isSelected ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
                }`}
              >
                <div
                  className="h-14 w-full rounded-lg flex items-center justify-center px-2 text-center border border-border/40"
                  style={{ background: st.bg_color }}
                >
                  <span
                    className={`text-xs font-extrabold tracking-tight ${st.uppercase ? "uppercase" : ""}`}
                    style={{ color: st.primary_color }}
                  >
                    Watch <span style={{ color: st.highlight_color }}>This</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold truncate text-foreground">{st.name}</span>
                  {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                </div>
                <span className="block text-[10px] text-muted-foreground">{st.category}</span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
