import { redirect } from "next/navigation";

/**
 * Redirect legacy dashboard route to the official SupoClip home generator workspace.
 */
export default function DashboardPage() {
  redirect("/");
}
