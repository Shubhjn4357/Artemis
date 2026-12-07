"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import LandingPage from "@/components/landing-page";
import { useSession } from "@/lib/auth-client";
import { ArtemisIcon } from "@/components/brand/artemis-icon";

const HomeApp = dynamic(() => import("@/components/home-app"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
      <ArtemisIcon size={44} className="animate-pulse" />
      <p className="text-sm text-muted-foreground animate-pulse font-medium">Loading Artemis Studio...</p>
    </div>
  ),
});

export function HomeRouter() {
  const { data: session, isPending } = useSession();
  const [cookieHasAuth, setCookieHasAuth] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof document !== "undefined") {
      const hasCookie = document.cookie.includes("artemis_session");
      const hasLocalAuth = localStorage.getItem("artemis_authenticated") === "true";
      setCookieHasAuth(hasCookie || hasLocalAuth);
    }
  }, []);

  // 1. If user session is confirmed, render creator workspace
  if (session?.user) {
    return <HomeApp />;
  }

  // 2. While checking session in flight, show smooth splash only if client might be authenticated
  if (isPending && cookieHasAuth !== false) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
        <ArtemisIcon size={44} className="animate-pulse" />
        <p className="text-sm text-muted-foreground font-medium">Entering Studio...</p>
      </div>
    );
  }

  // 3. Unauthenticated visitors see the Landing Page
  return <LandingPage />;
}
