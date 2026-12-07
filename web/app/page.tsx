import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/studio/studio-surface";

const HomeApp = dynamic(() => import("@/components/home-app"), {
  loading: () => <PageSkeleton variant="form" cards={2} />,
});

export const metadata: Metadata = {
  title: "ArtemisStudio - Create Viral Shorts & Clips",
  description: "Classic AI-powered video clipping, live stream sniper, and faceless short generator.",
};

/**
 * Root Creator Home Page with dynamic streaming & skeleton loading.
 */
export default function HomePage() {
  return <HomeApp />;
}
