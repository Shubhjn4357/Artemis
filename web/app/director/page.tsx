import { redirect } from "next/navigation";

/**
 * Redirects /director to the combined Pro Editor & AI Director workspace (/editor).
 */
export default function DirectorRedirectPage() {
  redirect("/editor?tab=director");
}
