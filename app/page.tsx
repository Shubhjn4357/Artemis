import type { Metadata } from "next";
import { HomeRouter } from "@/components/home-router";

export const metadata: Metadata = {
  title: "SupoClip Studio - Create Viral Shorts & Clips",
  description: "AI-powered video clipping and timeline studio running locally.",
};

/**
 * Root Studio Home Page
 * Renders the HomeApp creator workspace with instant local workflow access.
 */
export default function HomePage() {
  return <HomeRouter />;
}
