import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { UnifiedCreatorStudio } from "@/components/creator/unified-creator-studio";

export const metadata: Metadata = {
  title: "Creator Studio - Artemis Studio",
  description: "Unified Creator Studio combining Live Stream Sniper, AI Video Ingest, and Gemini Blueprints.",
};

export default function CreatorPage() {
  return (
    <AppShell>
      <UnifiedCreatorStudio />
    </AppShell>
  );
}
