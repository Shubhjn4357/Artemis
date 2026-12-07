import type { Metadata } from "next";
import HomeApp from "@/components/home-app";

export const metadata: Metadata = {
  title: "ArtemisStudio - Create Viral Shorts & Clips",
  description: "Classic AI-powered video clipping, live stream sniper, and faceless short generator.",
};

/**
 * Root Creator Home Page
 * Renders the classic card composer with collapsible framing drawer,
 * stream sniper quick monitor, and production vault.
 */
export default function HomePage() {
  return <HomeApp />;
}
