import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { AppShell } from "@/components/app/app-shell";
import { PageSkeleton } from "@/components/studio/studio-surface";

const InstagramAutoDmStudio = dynamic(
  () => import("@/components/social/instagram-autodm-studio").then((m) => m.InstagramAutoDmStudio),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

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
