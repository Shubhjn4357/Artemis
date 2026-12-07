import { AppShell } from "@/components/app/app-shell";
import { PageSkeleton } from "@/components/studio/studio-surface";

export default function DirectorLoading() {
  return (
    <AppShell>
      <PageSkeleton variant="cards" cards={4} />
    </AppShell>
  );
}
