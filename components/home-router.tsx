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
  const [cookieHasAuth, setCookieHasAuth] = useState(false);

  useEffect(() => {
    // Immediate client-side cookie & storage detection to eliminate layout shifts
    if (typeof document !== "undefined") {
      const hasCookie = document.cookie.includes("artemis_session");
      const hasLocalAuth = localStorage.getItem("artemis_authenticated") === "true";
      setCookieHasAuth(hasCookie || hasLocalAuth);
    }
  }, []);

  // 1. If session is confirmed or client-side auth cookie exists, show Studio Workspace immediately
  if (session?.user || cookieHasAuth) {
    return <HomeApp />;
  }

  // 2. While checking session in flight, show smooth splash
  if (isPending) {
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
