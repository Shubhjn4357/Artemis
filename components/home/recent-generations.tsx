"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Film } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { GenerationCard } from "@/components/app/generation-card";
import { type GenerationSummary } from "@/lib/generations";

interface RecentGenerationsProps {
  recent: GenerationSummary[] | null;
  onDeleted?: (id: string) => void;
}

/**
 * Recent Creations Wall with skeleton loading, empty state,
 * and library navigation.
 */
export function RecentGenerations({ recent, onDeleted }: RecentGenerationsProps) {
  const t = useTranslations("home");

  return (
    <section className="mt-14 md:mt-20" aria-labelledby="recent-heading">
      <div className="mb-4 flex items-end justify-between">
        <div className="flex items-center gap-2">
          <Film className="size-5 text-brand" />
          <h2 id="recent-heading" className="font-display text-lg font-bold tracking-tight">
            {t("recent")}
          </h2>
          {recent && recent.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
              {recent.length}
            </span>
          )}
        </div>

        {recent && recent.length > 0 && (
          <Link
            href="/library"
            className="group flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>{t("viewLibrary")}</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>

      {recent === null ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="aspect-[3/4] rounded-2xl" />
          ))}
        </div>
      ) : recent.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 p-10 text-center text-sm text-muted-foreground bg-muted/10">
          {t("recentEmpty")}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {recent.map((generation, idx) => (
            <GenerationCard
              key={`${generation.id}-${idx}`}
              generation={generation}
              onDeleted={onDeleted}
            />
          ))}
        </div>
      )}
    </section>
  );
}
