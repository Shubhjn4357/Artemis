"use client";

import { cn } from "@/lib/utils";

const FLOW_NODES = [
  { id: "DISCOVER", label: "DISCOVER" },
  { id: "ANALYZE", label: "ANALYZE" },
  { id: "RANK", label: "RANK" },
  { id: "STORY IDEAS", label: "STORY IDEAS" },
  { id: "VIDEO CREATION", label: "VIDEO CREATION" },
  { id: "PUBLISH", label: "PUBLISH" },
];

function mapStageToIndex(stage: string | undefined, active: boolean): number {
  if (!active || !stage) return -1;
  const s = stage.toUpperCase();
  if (s === "DISCOVER") return 0;
  if (s === "RESEARCH") return 1;
  if (s === "RANK" || s === "SELECT") return 2;
  if (s === "PLAN" || s === "SOURCE") return 3;
  if (s === "TRANSCRIBE" || s === "GENERATE" || s === "RENDER" || s === "QUALITY_CHECK" || s === "METADATA") return 4;
  if (s === "PUBLISH" || s === "VERIFY" || s === "LEARN" || s === "NEXT_CYCLE") return 5;
  return 0;
}

/**
 * Animated SVG Pipeline Flow reflecting actual backend stage progress.
 * Animations run only when a real backend job is active and respect prefers-reduced-motion.
 */
export function AutopilotFlowSvg({
  stage,
  isRunning,
}: {
  stage?: string;
  isRunning: boolean;
}) {
  const activeIdx = mapStageToIndex(stage, isRunning);

  return (
    <div className="rounded-2xl bg-muted/30 p-5">
      <div className="flex flex-col items-center">
        {FLOW_NODES.map((node, idx) => {
          const isCurrent = idx === activeIdx;
          const isDone = activeIdx > idx;
          return (
            <div key={node.id} className="flex flex-col items-center">
              <div
                className={cn(
                  "flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wider transition-colors",
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-md"
                    : isDone
                      ? "bg-primary/15 text-primary"
                      : "bg-background/70 text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full",
                    isCurrent
                      ? "bg-primary-foreground motion-safe:animate-ping"
                      : isDone
                        ? "bg-primary"
                        : "bg-muted-foreground/40",
                  )}
                />
                {node.label}
              </div>

              {idx < FLOW_NODES.length - 1 && (
                <svg
                  width="24"
                  height="26"
                  viewBox="0 0 24 26"
                  className="text-muted-foreground/40"
                  aria-hidden
                >
                  <line
                    x1="12"
                    y1="0"
                    x2="12"
                    y2="20"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray={isRunning && idx <= activeIdx ? "3 3" : undefined}
                    className={cn(
                      (isDone || isCurrent) && "text-primary",
                      isRunning && isCurrent && "motion-safe:animate-pulse",
                    )}
                  />
                  <polygon
                    points="8,18 16,18 12,25"
                    fill="currentColor"
                    className={cn((isDone || isCurrent) && "text-primary")}
                  />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
