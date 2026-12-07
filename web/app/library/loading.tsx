import { AppShell } from "@/components/app/app-shell";
import { PageSkeleton } from "@/components/studio/studio-surface";

export default function LibraryLoading() {
  return (
    <AppShell>
      <PageSkeleton variant="cards" cards={5} />
    </AppShell>
  );
}
