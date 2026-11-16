import { redirect } from "next/navigation";

/**
 * Redirect legacy editor route to official task timeline editor.
 */
export default async function LegacyEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolved = await params;
  redirect(`/tasks/${resolved.id}/edit`);
}
