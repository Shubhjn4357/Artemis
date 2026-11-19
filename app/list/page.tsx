import { redirect } from "next/navigation";

/**
 * Legacy list alias route.
 * Automatically and permanently redirects to the canonical /library workspace.
 */
export default function ListRedirectPage() {
  redirect("/library");
}
