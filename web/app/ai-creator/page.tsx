import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { UnifiedCreatorStudio } from "@/components/creator/unified-creator-studio";

export const metadata: Metadata = {
  title: "AI Creator & Content Blueprint Studio - Artemis",
  description: "Unified AI Creator Studio combining Stream Sniper, AI Ingest, and Blueprints.",
};

export default function AiCreatorPage() {
  return (
    <AppShell>
      <UnifiedCreatorStudio initialMode="blueprint" />
    </AppShell>
  );
}
