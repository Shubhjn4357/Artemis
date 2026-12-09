"use client";

import { useState } from "react";
import { Check, ExternalLink, Layers, Search, Sparkles } from "lucide-react";
import { TemplateMotionPreview } from "@/components/video-studio/template-motion-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { StyleTemplateItem } from "@/lib/video-studio-types";

interface StyleRecipePickerProps {
  styles: StyleTemplateItem[];
  selectedId: string;
  includeAutoOption?: boolean;
  onSelect: (templateId: string) => void;
  disabled?: boolean;
}

export function StyleRecipePicker({
  styles,
  selectedId,
  includeAutoOption = false,
  onSelect,
  disabled = false,
}: StyleRecipePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const isAuto = includeAutoOption && selectedId === "auto";
  const selected = styles.find((s) => s.template_id === selectedId) ?? styles[0];
  const categories = ["All", ...Array.from(new Set(styles.map((s) => s.category)))];

  const filtered = styles.filter((s) => {
    const matchCat = category === "All" || s.category === category;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.recommended_categories.some((c) => c.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="w-full rounded-xl border border-border bg-background p-2 text-left transition-colors hover:bg-muted/40 disabled:opacity-50 space-y-2"
        >
          {selected && !isAuto ? (
            <TemplateMotionPreview template={selected} compact />
          ) : (
            <div className="h-24 w-full rounded-lg border border-dashed border-border bg-muted/40 flex flex-col items-center justify-center gap-1 text-muted-foreground">
              <Sparkles className="size-4 text-primary" />
              <span className="text-[11px] font-medium">Auto-Match Animated Style by Topic</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="flex items-center gap-1.5 min-w-0">
              <Layers className="size-3.5 text-primary shrink-0" />
              <span className="truncate text-xs font-semibold text-foreground">
                {isAuto ? "Auto-Match Style" : selected?.name ?? "Choose Animation Style"}
              </span>
            </span>
            <Badge variant="secondary" className="text-[10px] shrink-0">
              {styles.length} Styles
            </Badge>
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="bg-card text-card-foreground border-border max-w-3xl">
        <DialogHeader>
          <DialogTitle>Visual &amp; Animation Style Gallery ({styles.length} Animated Previews)</DialogTitle>
        </DialogHeader>

        <div className="space-y-2.5">
          <div className="relative">
            <Search className="size-4 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              placeholder="Filter styles by look, niche, or animation motion..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 bg-background border-border text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={category === cat ? "default" : "outline"}
                className="h-7 px-2.5 text-[11px]"
                onClick={() => setCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid max-h-[60vh] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
          {includeAutoOption && (
            <button
              type="button"
              onClick={() => {
                onSelect("auto");
                setOpen(false);
              }}
              className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                isAuto ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
              }`}
            >
              <div className="h-28 w-full rounded-xl border border-dashed border-primary/40 bg-primary/5 flex flex-col items-center justify-center gap-1.5">
                <Sparkles className="size-5 text-primary" />
                <span className="text-xs font-semibold">Auto-Match Animated Style</span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">Auto-Match Topic</span>
                  {isAuto && <Check className="size-3.5 text-primary shrink-0" />}
                </div>
                <p className="text-[11px] text-muted-foreground">Rotates across top matching animated templates per researched topic.</p>
              </div>
            </button>
          )}

          {filtered.map((st) => {
            const active = !isAuto && st.template_id === selectedId;
            return (
              <div
                key={st.template_id}
                className={`group flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                  active ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(st.template_id);
                    setOpen(false);
                  }}
                  className="flex flex-col gap-2.5 text-left"
                >
                  <TemplateMotionPreview template={st} compact />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">{st.name}</span>
                      {active && <Check className="size-3.5 text-primary shrink-0" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2">{st.description}</p>
                  </div>
                </button>
                {st.preview_image_url && (
                  <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-1.5 text-[10px]">
                    <span className="truncate text-muted-foreground font-mono">{st.preview_image_url}</span>
                    <a
                      href={st.preview_image_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                    >
                      GIF <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
