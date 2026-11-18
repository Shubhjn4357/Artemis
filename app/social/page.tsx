import { AppShell } from "@/components/app/app-shell";
import { SocialPageContent } from "@/components/social/social-page-content";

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
