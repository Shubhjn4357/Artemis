"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface CollapsiblePanelProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  summaryBadge?: string | React.ReactNode;
  badgeCount?: number;
  isOpen: boolean;
  onToggle: () => void;
  disabled?: boolean;
  className?: string;
  headerClassName?: string;
  children: React.ReactNode;
}

/**
 * Reusable animated collapsible card with icon badge, summary chips,
 * and smooth CSS grid expansion animation.
 */
export function CollapsiblePanel({
  id,
  icon,
  title,
  subtitle,
  summaryBadge,
  badgeCount,
  isOpen,
  onToggle,
  disabled = false,
  className,
  headerClassName,
  children,
}: CollapsiblePanelProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border/60 bg-card/70 backdrop-blur-sm shadow-sm transition-all duration-200",
        isOpen && "border-border shadow-md ring-1 ring-border/50",
        className
      )}
    >
      <button
        type="button"
        id={`${id}-trigger`}
        aria-controls={`${id}-content`}
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={onToggle}
        className={cn(
          "flex w-full items-center justify-between gap-3 p-3.5 text-left transition-colors sm:p-4 select-none rounded-2xl",
          "hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          disabled && "opacity-60 cursor-not-allowed",
          headerClassName
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
              isOpen
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted text-muted-foreground group-hover:text-foreground"
            )}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                {title}
              </span>
              {typeof badgeCount === "number" && badgeCount > 0 && (
                <span className="rounded-full bg-brand px-1.5 py-0.2 text-[10px] font-bold text-brand-foreground">
                  {badgeCount}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {summaryBadge && (
            <div className="hidden sm:block text-xs font-medium text-muted-foreground">
              {summaryBadge}
            </div>
          )}
          <div
            className={cn(
              "flex size-7 items-center justify-center rounded-full bg-muted/60 text-muted-foreground transition-transform duration-300",
              isOpen && "rotate-180 bg-accent text-foreground"
            )}
          >
            <ChevronDown className="size-4" />
          </div>
        </div>
      </button>

      {/* Dynamic Animated Hide/Show using CSS Grid */}
      <div
        id={`${id}-content`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out",
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
        )}
      >
        <div className="overflow-hidden">
          <div className="border-t border-border/50 p-4 sm:p-5 pt-3">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
