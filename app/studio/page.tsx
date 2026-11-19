"use client";

import dynamic from "next/dynamic";
import { ArtemisIcon } from "@/components/brand/artemis-icon";

const HomeApp = dynamic(() => import("@/components/home-app"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
      <ArtemisIcon size={44} className="animate-pulse" />
      <p className="text-sm text-muted-foreground animate-pulse font-medium">Loading Artemis Studio...</p>
    </div>
  ),
});

/**
 * Direct Studio Creator Route (/studio)
 * Guaranteed direct access to the Artemis Reel Ingest and AI Production Workspace.
 */
export default function StudioPage() {
  return <HomeApp />;
}
