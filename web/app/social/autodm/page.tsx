import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { InstagramAutoDmStudio } from "@/components/social/instagram-autodm-studio";

export const metadata: Metadata = {
  title: "Instagram Insights & AutoDM | Artemis Studio",
  description: "View Instagram Reel insights and automate comment-to-DM workflows with follow verification.",
};

export default function InstagramAutoDmPage() {
  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto">
        <InstagramAutoDmStudio />
      </main>
    </AppShell>
  );
}
