"use client";

import React from "react";
import { Sparkles, X, Wand2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { CollapsiblePanel } from "./collapsible-panel";
import { cn } from "@/lib/utils";
import { INSTRUCTIONS_MAX_CHARS } from "@/lib/workflows";

interface AIPromptCollapsibleProps {
  instructions: string;
  setInstructions: (value: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

const INSPIRATION_PROMPTS = [
  "⚡ Snappy pacing with quick punch-in zooms",
  "🔥 Focus on highest energy moments and hooks",
  "✨ Neon glow captions with dynamic word bounce",
  "💬 Ensure complete sentence endings without mid-speech cuts",
];

/**
 * Collapsible AI editing prompt card with quick-fill inspiration chips
 * and live character counter.
 */
export function AIPromptCollapsible({
  instructions,
  setInstructions,
  isOpen,
  onToggle,
  disabled = false,
}: AIPromptCollapsibleProps) {
  const charCount = instructions.trim().length;
  const isOverLimit = charCount > INSTRUCTIONS_MAX_CHARS;

  const handleAddPrompt = (prompt: string) => {
    if (disabled) return;
    const trimmed = instructions.trim();
    if (!trimmed) {
      setInstructions(prompt);
    } else if (!trimmed.includes(prompt)) {
      setInstructions(`${trimmed}\n${prompt}`);
    }
  };

  const handleClear = () => {
    if (disabled) return;
    setInstructions("");
  };

  return (
    <CollapsiblePanel
      id="ai-prompt-section"
      icon={<Wand2 className="size-4 text-amber-500" />}
      title="AI Editing Instructions & Prompt"
      subtitle={instructions.trim() ? instructions.trim() : "Customise tone, pacing, punchlines, and hook style"}
      summaryBadge={
        charCount > 0 ? (
          <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
            Active Prompt
          </span>
        ) : undefined
      }
      isOpen={isOpen}
      onToggle={onToggle}
      disabled={disabled}
      className={cn(charCount > 0 && "border-amber-500/30 dark:border-amber-500/20")}
    >
      <div className="space-y-3">
        {/* Quick inspiration chips */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="size-3 text-amber-500" />
            Quick Inspiration Presets
          </p>
          <div className="flex flex-wrap gap-1.5">
            {INSPIRATION_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleAddPrompt(prompt)}
                disabled={disabled}
                className="rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground disabled:opacity-50 select-none text-left"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Textarea container */}
        <div className="relative rounded-xl border border-border/80 bg-background/80 p-2.5 focus-within:border-foreground/30 focus-within:ring-1 focus-within:ring-ring transition-all">
          <Textarea
            id="workflow-instructions-collapsible"
            rows={2}
            maxLength={INSTRUCTIONS_MAX_CHARS}
            placeholder="Describe how you want AI to edit this video (e.g., focus on finance advice, keep high hook energy, snappy cuts)..."
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            disabled={disabled}
            className="min-h-[64px] resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
          />

          <div className="mt-2 flex items-center justify-between border-t border-border/40 pt-2 text-xs">
            {charCount > 0 ? (
              <button
                type="button"
                onClick={handleClear}
                disabled={disabled}
                className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="size-3" />
                Clear
              </button>
            ) : (
              <span className="text-muted-foreground/70">Optional prompt</span>
            )}

            <span
              className={cn(
                "tabular-nums text-xs font-medium",
                isOverLimit ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {charCount} / {INSTRUCTIONS_MAX_CHARS}
            </span>
          </div>
        </div>
      </div>
    </CollapsiblePanel>
  );
}
