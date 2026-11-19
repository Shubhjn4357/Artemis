"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: React.ReactNode;
}

export function Chip({ active, children, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-3 text-xs font-medium transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 select-none",
        active && "border-foreground/30 bg-accent text-accent-foreground font-semibold",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
