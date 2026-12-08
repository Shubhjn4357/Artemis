import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { AppShell } from "@/components/app/app-shell";
import { PageSkeleton } from "@/components/studio/studio-surface";

const AutopilotDashboard = dynamic(
  () => import("@/components/autopilot/autopilot-dashboard").then((m) => m.AutopilotDashboard),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

export const metadata: Metadata = {
  title: "Viral Autopilot | Artemis Studio",
  description: "Autonomous niche research, storytelling, 9:16 video generation, QA, and multi-platform publishing.",
};

export default function AutopilotPage() {
  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto">
        <AutopilotDashboard />
      </main>
    </AppShell>
  );
}
