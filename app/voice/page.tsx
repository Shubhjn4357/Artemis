import { AppShell } from "@/components/app/app-shell";
import { VoicePageContent } from "@/components/voice/voice-page-content";

export const metadata = {
  title: "Voice Studio & Multilingual Dubbing | ArtemisStudio",
  description: "Local-first neural voice synthesis, viral hook narration, and automated multilingual dubbing.",
};

export default function VoicePage() {
  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto">
        <VoicePageContent />
      </main>
    </AppShell>
  );
}
