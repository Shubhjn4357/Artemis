import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { UnifiedCreatorStudio } from "@/components/creator/unified-creator-studio";

export const metadata: Metadata = {
  title: "ArtemisStudio - Create Viral Shorts & Clips",
  description: "Unified AI-powered video clipping, live stream sniper, and faceless short generator.",
};

/**
 * Root Studio Home Page
 * Renders the unified creator workspace with mode selector and complete pipeline controls.
 */
export default function HomePage() {
  return (
    <AppShell>
      <UnifiedCreatorStudio initialMode="clipper" />
    </AppShell>
  );
}
