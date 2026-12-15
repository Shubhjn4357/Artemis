import { redirect } from "next/navigation";

export default function AutopilotRedirectPage() {
  redirect("/?view=autopilot");
}
