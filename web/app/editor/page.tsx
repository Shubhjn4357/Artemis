"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { PageSkeleton } from "@/components/studio/studio-surface";

const ProVideoEditor = dynamic(
  () => import("@/components/editor/pro-video-editor").then((m) => m.ProVideoEditor),
  { loading: () => <PageSkeleton variant="cards" cards={4} /> },
);

type TabOption = "director" | "color" | "motion" | "virality" | "broll";

function UnifiedEditorContent() {
  const params = useSearchParams();
  const rawTab = params.get("tab") as TabOption | null;
  const validTabs: TabOption[] = ["director", "color", "motion", "virality", "broll"];
  const initialTab: TabOption = rawTab && validTabs.includes(rawTab) ? rawTab : "director";
  return <ProVideoEditor initialTab={initialTab} />;
}

/**
 * Combined Artemis Pro Video Editor & AI Director (/editor)
 */
export default function EditorRootPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="cards" cards={4} />}>
      <UnifiedEditorContent />
    </Suspense>
  );
}
