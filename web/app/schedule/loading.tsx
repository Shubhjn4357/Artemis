import { PageSkeleton } from "@/components/studio/studio-surface";

export default function ScheduleLoading() {
  return <PageSkeleton variant="list" cards={4} />;
}
