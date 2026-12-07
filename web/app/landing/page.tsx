import type { Metadata } from "next";
import LandingPage from "@/components/landing-page";

export const metadata: Metadata = {
  title: "ArtemisStudio — AI Video Clipping & Production Suite",
  description: "Transform podcasts and long videos into viral 9:16 Shorts with automated subtitles, B-roll, and motion graphics.",
};

/**
 * Dedicated Landing Page Route.
 * Provides public marketing and feature overview accessible at /landing.
 */
export default function DedicatedLandingPage() {
  return <LandingPage />;
}
