import { redirect } from "next/navigation";

export default function SocialRedirectPage() {
  redirect("/?view=social");
}
