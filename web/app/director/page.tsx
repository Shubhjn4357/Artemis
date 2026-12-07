import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/studio/studio-surface";

const DirectorEditor = dynamic(
  () => import("@/components/director/director-editor").then((m) => m.DirectorEditor),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

export const metadata: Metadata = {
  title: "AI Director & Shot Timeline | Artemis Studio",
  description: "Write a storyboard, build scenes, edit individual shots, and export vertical or wide videos.",
};

export default function DirectorPage() {
  return <DirectorEditor />;
}
