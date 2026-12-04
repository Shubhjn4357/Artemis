import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { UniversalStudioWorkspace } from "@/components/studio3d/UniversalStudioWorkspace";

export const metadata: Metadata = {
  title: "Universal 3D & Agentic Video Studio - Artemis",
  description:
    "Full 3D World Studio with Reel Camera Framing, Drag-and-Drop PBR Material & Asset Preview Cards, and UAVS-001 Multi-Engine Orchestration.",
};

export default function AnimationStudioPage() {
  return (
    <AppShell>
      <UniversalStudioWorkspace />
    </AppShell>
  );
}
