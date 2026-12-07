import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { UnifiedCreatorStudio } from "@/components/creator/unified-creator-studio";

export const metadata: Metadata = {
  title: "Live Stream Sniper & Creator Studio - Artemis",
  description: "Autonomous live stream sniper, AI video clipping, and zero-quota publishing.",
};

export default function SniperPage() {
  return (
    <AppShell>
      <UnifiedCreatorStudio initialMode="sniper" />
    </AppShell>
  );
}
