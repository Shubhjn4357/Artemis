import React, { Suspense } from "react";
import { AtlasStudioWorkspace } from "@/components/atlas/atlas-studio-workspace";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#09090b] text-sm text-[#bcbcc2]">
          Loading Artemis C++ 3D Studio…
        </div>
      }
    >
      <AtlasStudioWorkspace />
    </Suspense>
  );
}
