"use client";

import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/studio/studio-surface";

const ProVideoEditor = dynamic(
  () => import("@/components/editor/pro-video-editor").then((m) => m.ProVideoEditor),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

/**
 * Unified Artemis Pro Video Editor & AI Director (/editor)
 */
export default function EditorRootPage() {
  return <ProVideoEditor initialTab="color" />;
}
