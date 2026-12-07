import dynamic from "next/dynamic";
import { AppShell } from "@/components/app/app-shell";
import { PageSkeleton } from "@/components/studio/studio-surface";

const SocialPageContent = dynamic(
  () => import("@/components/social/social-page-content").then((m) => m.SocialPageContent),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

export const metadata = {
  title: "Social Automation & Scheduler | ArtemisStudio",
  description: "Schedule viral shorts, optimize multi-platform metadata, and automate publishing queues.",
};

export default function SocialPage() {
  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto">
        <SocialPageContent />
      </main>
    </AppShell>
  );
}
