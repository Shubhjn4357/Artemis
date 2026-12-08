import { AppShell } from "@/components/app/app-shell";
import { ChatStudioWorkspace } from "@/components/video-studio/chat-studio-workspace";

export const metadata = {
  title: "Chat-to-Video Studio | ArtemisStudio",
  description: "Create, preview, refine, and export AI-animated videos through natural conversation.",
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ style?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AppShell>
      <main className="flex-1 min-w-0">
        <ChatStudioWorkspace initialStyle={sp.style} />
      </main>
    </AppShell>
  );
}
