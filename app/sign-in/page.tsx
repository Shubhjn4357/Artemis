"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArtemisIcon } from "@/components/brand/artemis-icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { signInCredentials, signInGoogleOneClick } from "@/lib/auth-client";

function GoogleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...props}>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function YouTubeIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" {...props}>
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "/";

  const [email, setEmail] = useState("creator@studio.artemis");
  const [password, setPassword] = useState("artemis_pass");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoadingGoogle(true);
    setError(null);
    try {
      const res = await signInGoogleOneClick({
        email: "alex.creator@gmail.com",
        name: "Alex Rivera (Creator)",
      });
      if (res.error) {
        setError(res.error.message || "Failed to authenticate with Google");
        setLoadingGoogle(false);
        return;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("artemis_authenticated", "true");
        window.location.href = redirectTarget;
      } else {
        router.push(redirectTarget);
      }
    } catch (err: any) {
      setError(err?.message || "Google authentication failed");
      setLoadingGoogle(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingEmail(true);
    setError(null);
    try {
      const res = await signInCredentials(email, password);
      if (res.error) {
        setError(res.error.message || "Invalid credentials");
        setLoadingEmail(false);
        return;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("artemis_authenticated", "true");
        window.location.href = redirectTarget;
      } else {
        router.push(redirectTarget);
      }
    } catch (err: any) {
      setError(err?.message || "Sign in failed");
      setLoadingEmail(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12 selection:bg-primary/20">
      {/* Background glow effects */}
      <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center overflow-hidden">
        <div className="size-[540px] rounded-full bg-primary/10 blur-[140px]" />
        <div className="absolute top-1/4 -right-20 size-[400px] rounded-full bg-emerald-500/10 blur-[130px]" />
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="group mb-3 flex items-center gap-2.5">
            <ArtemisIcon size={40} className="size-10 transition-transform group-hover:scale-105" />
            <span className="font-display text-2xl font-bold tracking-tight text-foreground">
              Artemis<span className="text-primary">Studio</span>
            </span>
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Creator Authentication
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Sign in to access your autonomous AI viral pipeline & YouTube publishing gateway
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-border/60 bg-card/70 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {error && (
            <Alert variant="destructive" className="mb-5 border-destructive/20 bg-destructive/10 text-xs">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Google Sign In with YouTube Gateway */}
          <div className="space-y-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="relative h-12 w-full gap-3 border-border/80 bg-background/80 font-medium hover:bg-accent hover:text-accent-foreground"
              onClick={handleGoogleSignIn}
              disabled={loadingGoogle || loadingEmail}
            >
              {loadingGoogle ? (
                <Loader2 className="size-4 animate-spin text-primary" />
              ) : (
                <GoogleIcon className="size-5" />
              )}
              <span>Continue with Google</span>
              <span className="ml-auto flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <YouTubeIcon className="size-3 text-red-500" /> YouTube API
              </span>
            </Button>

            {/* YouTube Gateway Feature Badges */}
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5 font-medium text-foreground mb-1.5">
                <ShieldCheck className="size-4 text-emerald-500" />
                <span>YouTube Data API v3 Gateway Active</span>
              </div>
              <ul className="space-y-1 text-[11px]">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3 text-emerald-500 shrink-0" />
                  <span>Direct 1-click Shorts publishing with custom viral titles</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3 text-emerald-500 shrink-0" />
                  <span>Real-time channel analytics & verified creator badge</span>
                </li>
              </ul>
            </div>

            <div className="relative my-5 flex items-center justify-center">
              <div className="w-full border-t border-border/70" />
              <span className="absolute bg-card px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Or Studio Access
              </span>
            </div>

            {/* Credentials Form */}
            <form onSubmit={handleEmailSignIn} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs">Creator Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="creator@studio.artemis"
                    className="h-10 pl-9 text-xs"
                    required
                    disabled={loadingGoogle || loadingEmail}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 pl-9 pr-9 text-xs"
                    required
                    disabled={loadingGoogle || loadingEmail}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="h-11 w-full gap-2 font-medium"
                disabled={loadingGoogle || loadingEmail}
              >
                {loadingEmail ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <span>Sign In to Studio</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>

        {/* Footer info */}
        <p className="text-center text-xs text-muted-foreground">
          Protected by ArtemisStudio Cryptographic Session Token (HS256 JWT) · Local First
        </p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
