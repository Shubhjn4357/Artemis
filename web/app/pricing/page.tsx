"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Sparkles, Zap, Shield, HelpCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SiteFooter } from "@/components/marketing/site-footer";
import { getPublicBillingPlans, planPrice, annualFullPrice, type BillingInterval } from "@/lib/billing-plans";

export default function PricingPage() {
  const [interval, setInterval] = useState<BillingInterval>("month");
  const plans = getPublicBillingPlans();

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between">
      {/* Header */}
      <header className="border-b bg-background/95 sticky top-0 z-40 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
              A
            </div>
            <span className="text-lg font-bold tracking-tight">ArtemisStudio</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/sign-in">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/sign-up">
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Start Free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-6 pt-16 pb-12 text-center max-w-4xl mx-auto">
        <Badge variant="secondary" className="mb-4 gap-1.5 px-3 py-1">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Transparent Creator Pricing
        </Badge>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
          Turn Long Videos Into Viral Shorts Faster
        </h1>
        <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Predictable plans with local GPU/CPU hardware acceleration, semantic B-roll, 
          and multi-platform social auto-scheduling.
        </p>

        {/* Interval Selector */}
        <div className="mt-8 inline-flex items-center rounded-xl border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => setInterval("month")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              interval === "month"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly Billing
          </button>
          <button
            type="button"
            onClick={() => setInterval("year")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all flex items-center gap-1.5 ${
              interval === "year"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Annual Billing
            <span className="rounded-full bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 text-[10px]">
              Save 20%
            </span>
          </button>
        </div>
      </section>

      {/* Pricing Cards Grid */}
      <section className="max-w-6xl mx-auto px-6 pb-20 w-full">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Free Tier */}
          <div className="rounded-2xl border bg-card/60 p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">Starter</h3>
                <Badge variant="outline" className="text-xs">Forever Free</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Ideal for testing local AI clipping workflows.
              </p>
              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold tracking-tight">$0</span>
                <span className="text-xs text-muted-foreground">/ month</span>
              </div>
              <ul className="mt-6 space-y-3 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-500" />
                  60 minutes of source video / month
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-500" />
                  Standard 720p output resolution
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-500" />
                  Local AI Whisper speech transcription
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-500" />
                  1-Click YouTube channel connection
                </li>
              </ul>
            </div>
            <Link href="/sign-up" className="mt-8">
              <Button variant="outline" className="w-full">Get Started Free</Button>
            </Link>
          </div>

          {/* Paid Plans from Config */}
          {plans.map((p) => {
            const price = planPrice(p, interval);
            const struck = interval === "year" ? annualFullPrice(p) : null;
            return (
              <div
                key={p.id}
                className={`relative rounded-2xl border p-8 flex flex-col justify-between transition-all ${
                  p.highlighted
                    ? "border-primary bg-primary/5 shadow-lg shadow-primary/10 ring-1 ring-primary/40"
                    : "bg-card/60"
                }`}
              >
                {p.highlighted && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground font-semibold text-xs px-3 py-0.5">
                      Most Popular
                    </Badge>
                  </div>
                )}
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    <Badge variant={p.highlighted ? "default" : "outline"} className="text-xs">
                      {p.resolution}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    {p.description}
                  </p>
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="text-4xl font-extrabold tracking-tight">${price}</span>
                    <span className="text-xs text-muted-foreground">
                      / {interval === "year" ? "yr" : "mo"}
                    </span>
                    {struck && (
                      <span className="text-xs text-muted-foreground line-through ml-2">
                        ${struck}
                      </span>
                    )}
                  </div>
                  <ul className="mt-6 space-y-3 text-xs text-muted-foreground">
                    {p.highlights.map((h, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                    {p.scheduling && (
                      <li className="flex items-center gap-2">
                        <Zap className="h-4 w-4 text-amber-500 shrink-0" />
                        <span>Multi-platform scheduled auto-publishing</span>
                      </li>
                    )}
                  </ul>
                </div>
                <Link href={`/sign-up?plan=${p.id}&interval=${interval}`} className="mt-8">
                  <Button
                    className={`w-full ${
                      p.highlighted
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : ""
                    }`}
                    variant={p.highlighted ? "default" : "outline"}
                  >
                    {p.cta}
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                </Link>
              </div>
            );
          })}
        </div>

        {/* Feature Comparison Guarantee */}
        <div className="mt-16 rounded-2xl border bg-muted/20 p-8 text-center max-w-3xl mx-auto">
          <Shield className="h-8 w-8 text-primary mx-auto mb-3" />
          <h4 className="text-base font-bold">14-Day Money Back Guarantee & No Lock-in</h4>
          <p className="mt-2 text-xs text-muted-foreground max-w-xl mx-auto leading-relaxed">
            All plans include local execution freedom, encrypted credentials vault,
            and complete ownership of rendered reels and downloaded media.
          </p>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
