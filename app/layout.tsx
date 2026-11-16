import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "Viral Video Studio — Local AI Production Suite",
  description: "Next-gen AI short-form video editor powered by local Intel Quick Sync acceleration",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark h-full bg-[#0a0a0c]">
      <body className="h-full flex overflow-hidden text-gray-100 antialiased">
        <Sidebar />
        <div className="flex-1 flex flex-col overflow-hidden">{children}</div>
      </body>
    </html>
  );
}
