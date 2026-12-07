import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/studio/studio-surface";

const ProVideoEditor = dynamic(
  () => import("@/components/editor/pro-video-editor").then((m) => m.ProVideoEditor),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

export const metadata: Metadata = {
  title: "Artemis Director & Pro Video Editor",
  description: "AI storyboard, DaVinci color grading, keyframes, virality hook ranker, and automated viral reel export.",
};

export default function DirectorPage() {
  return <ProVideoEditor initialTab="director" />;
}
