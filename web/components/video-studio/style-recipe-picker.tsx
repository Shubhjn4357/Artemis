"use client";

import { useState } from "react";
import { Check, Layers, Search } from "lucide-react";
import { TemplateMotionPreview } from "@/components/video-studio/template-motion-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { StyleTemplateItem } from "@/lib/video-studio-types";

interface StyleRecipePickerProps {
  styles: StyleTemplateItem[];
  selectedId: string;
  onSelect: (templateId: string) => void;
  disabled?: boolean;
}

export function StyleRecipePicker({ styles, selectedId, onSelect, disabled = false }: StyleRecipePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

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
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className="w-full justify-between bg-background border-border h-10 px-2.5"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Layers className="size-3.5 text-primary shrink-0" />
            <span className="truncate text-xs font-medium">{selected?.name ?? "Choose Recipe"}</span>
          </span>
          <Badge variant="secondary" className="text-[10px] shrink-0">
            {styles.length} Recipes
          </Badge>
        </Button>
      </DialogTrigger>

      <DialogContent className="bg-card text-card-foreground border-border max-w-3xl">
        <DialogHeader>
          <DialogTitle>Visual & Motion Template Recipes ({styles.length})</DialogTitle>
        </DialogHeader>

        <div className="space-y-2.5">
          <div className="relative">
            <Search className="size-4 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              placeholder="Filter recipes by mood, niche, or animation style..."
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
          {filtered.map((st) => {
            const active = st.template_id === selectedId;
            return (
              <button
                key={st.template_id}
                type="button"
                onClick={() => {
                  onSelect(st.template_id);
                  setOpen(false);
                }}
                className={`flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                  active ? "border-primary bg-muted/60" : "border-border bg-background hover:bg-muted/30"
                }`}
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
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
