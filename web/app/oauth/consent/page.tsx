"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Lock, CheckCircle2, AlertCircle, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";

interface ConsentRequest {
  client_name: string;
  redirect_host: string;
  scopes: string[];
  expires_at?: number;
}

function ConsentForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestId = searchParams.get("request") || "req_default";
  const { data: session, isPending } = useSession();
  const [requestData, setRequestData] = useState<ConsentRequest | null>(null);
  const [submitting, setSubmitting] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Simulated consent request payload or API resolution
    setRequestData({
      client_name: "ArtemisStudio CLI & Desktop Agent",
      redirect_host: "http://localhost:3000/callback",
      scopes: [
        "View and upload YouTube Shorts (youtube.upload)",
        "Schedule and publish TikTok & Instagram Reels",
        "Read channel performance metrics and view counters",
      ],
    });
  }, [requestId]);

  const handleAllow = async () => {
    setSubmitting("allow");
    setError(null);
    try {
      // Connect and save OAuth tokens in credentials vault
      await fetch("/api/social/oauth/youtube/connect-one-click", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_name: session?.user?.name || "Connected Creator",
          scopes: requestData?.scopes,
        }),
      });
      // Redirect back to studio root or requested redirect
      const redirectUrl = searchParams.get("redirect") || "/";
      router.push(redirectUrl);
    } catch {
      setError("Failed to grant OAuth authorization. Please retry.");
      setSubmitting(null);
    }
  };

  const handleDeny = () => {
    setSubmitting("deny");
    router.push("/");
  };

  if (isPending) {
    return <Skeleton className="h-64 w-full rounded-2xl" />;
  }

  return (
    <div className="rounded-2xl border bg-card/60 p-8 shadow-xl">
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Authorize Application</h1>
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{requestData?.client_name}</span> is requesting
          permission to access your ArtemisStudio creator account.
        </p>
      </div>

      {session?.user && (
        <div className="my-6 rounded-xl border bg-muted/30 p-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold text-xs">
              {session.user.name?.charAt(0) || "U"}
            </div>
            <div>
              <p className="font-semibold text-foreground">{session.user.name}</p>
              <p className="text-muted-foreground text-[11px]">{session.user.email}</p>
            </div>
          </div>
          <Badge variant="outline" className="text-[10px]">Active Session</Badge>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Requested Permissions:
        </p>
        <ul className="space-y-2.5">
          {requestData?.scopes.map((scope, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{scope}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 flex gap-3">
        <Button
          variant="outline"
          onClick={handleDeny}
          disabled={submitting !== null}
          className="w-1/2 text-xs"
        >
          <X className="h-3.5 w-3.5 mr-1.5" />
          Deny
        </Button>
        <Button
          onClick={handleAllow}
          disabled={submitting !== null}
          className="w-1/2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
        >
          {submitting === "allow" ? "Authorizing..." : "Authorize Access"}
          <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
        </Button>
      </div>

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        You can revoke these permissions at any time from your{" "}
        <Link href="/settings" className="underline underline-offset-4 hover:text-foreground">
          Account Settings
        </Link>.
      </p>
    </div>
  );
}

export default function OAuthConsentPage() {
  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between">
      <header className="border-b bg-background/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
              A
            </div>
            <span className="text-lg font-bold tracking-tight">ArtemisStudio</span>
          </Link>
        </div>
      </header>

      <section className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <Suspense fallback={<Skeleton className="h-80 w-full rounded-2xl" />}>
            <ConsentForm />
          </Suspense>
        </div>
      </section>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} ArtemisStudio. Secure OAuth 2.0 PKCE Protocol.
      </footer>
    </main>
  );
}
