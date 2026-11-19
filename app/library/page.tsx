import type { Metadata } from "next";
import LibraryView from "./library-view";

export const metadata: Metadata = {
  title: "Video Library & Generated Reels - Artemis Studio",
  description: "Browse, filter, preview, and download your generated viral shorts and reels.",
};

export default function LibraryPage() {
  return <LibraryView />;
}
