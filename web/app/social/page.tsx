import { redirect } from "next/navigation";

interface SocialRedirectProps {
  searchParams: Promise<{ connected?: string; error?: string }>;
}

export default async function SocialRedirectPage({ searchParams }: SocialRedirectProps) {
  const sp = await searchParams;
  const qs = new URLSearchParams({ view: "social" });
  if (sp.connected) qs.set("connected", sp.connected);
  if (sp.error) qs.set("error", sp.error);
  redirect(`/?${qs.toString()}`);
}
