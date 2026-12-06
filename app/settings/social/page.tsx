import { redirect } from "next/navigation";

export default function SettingsSocialRedirectPage() {
  redirect("/social?tab=accounts");
}
