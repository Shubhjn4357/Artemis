import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gift, Link2, Percent, Search, Send, CheckCircle2, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPublicBillingPlans } from "@/lib/billing-plans";
import { getSiteUrl } from "@/lib/site";

const APPLY_HREF = "/settings/creator-program";

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  return {
    title: { absolute: "Creator Partner Program & Affiliate Earnings | ArtemisStudio" },
    description: "Earn 30% recurring monthly commission by sharing ArtemisStudio local AI video clipping with your creator community.",
    alternates: { canonical: `${siteUrl}/affiliate` },
    openGraph: {
      title: "ArtemisStudio Creator Program - 30% Recurring Commission",
      description: "Partner with ArtemisStudio and earn recurring revenue on every subscriber you refer.",
      url: `${siteUrl}/affiliate`,
      siteName: "ArtemisStudio",
      type: "website",
    },
  };
}

export default function AffiliatePage() {
  const pro = getPublicBillingPlans().find((p) => p.id === "pro");
  const proPrice = pro?.priceMonthly ?? "9.99";

  const steps = [
    {
      icon: Send,
      title: "1. Apply with your handle",
      detail: "Submit your YouTube, TikTok, or Twitter creator handle. We verify and activate accounts within 24 hours.",
    },
    {
      icon: Search,
      title: "2. Get custom affiliate links & coupon",
      detail: "Receive a dedicated tracking link and your custom promo code granting your community a 10% discount.",
    },
    {
      icon: Link2,
      title: "3. Earn 30% recurring monthly payout",
      detail: "Earn monthly recurring cash on every active subscriber. Direct PayPal or bank payouts on the 1st of every month.",
    },
  ];

  const faqs = [
    {
      question: "How much can I earn per referral?",
      answer: `You earn 30% of every subscription billed. For a Pro plan ($${proPrice}/mo), you earn recurring monthly payouts for the entire customer lifetime.`,
    },
    {
      question: "Do I need a minimum subscriber count?",
      answer: "No minimum follower threshold is required. We welcome video creators, podcast hosts, developers, and educators of all audience sizes.",
    },
    {
      question: "How and when are partner payouts sent?",
      answer: "Payouts are processed automatically every month with a low $50 minimum threshold via Wise, Stripe, or PayPal.",
    },
    {
      question: "Can I use my affiliate code on my own account?",
      answer: "Self-referrals are not permitted. Affiliate codes must be used by genuine members of your audience and community.",
    },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between">
      {/* Navigation Header */}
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
            <Link href={APPLY_HREF}>
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Join Program
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-6 pt-16 pb-12 text-center max-w-4xl mx-auto">
        <Badge variant="secondary" className="mb-4 gap-1.5 px-3 py-1">
          <Percent className="h-3.5 w-3.5 text-primary" />
          ArtemisStudio Creator Affiliate Network
        </Badge>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
          Earn 30% Lifetime Recurring Commission
        </h1>
        <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Help fellow content creators, editors, and podcasters save 10+ hours a week clipping viral shorts with local AI.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          <Link href={APPLY_HREF}>
            <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 font-semibold">
              Apply in 60 Seconds
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* How it Works 3 Steps */}
      <section className="max-w-6xl mx-auto px-6 py-12 w-full">
        <h2 className="text-center text-xs font-semibold uppercase tracking-wider text-primary mb-3">
          Seamless Workflow
        </h2>
        <h3 className="text-center text-2xl sm:text-3xl font-bold tracking-tight mb-10">
          How The Creator Partner Program Works
        </h3>
        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div key={idx} className="rounded-2xl border bg-card/60 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-bold">{step.title}</h4>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Value Proposition Box */}
      <section className="max-w-4xl mx-auto px-6 py-10 w-full">
        <div className="rounded-2xl border bg-primary/5 border-primary/20 p-8 sm:p-10 text-center">
          <Gift className="h-10 w-10 text-primary mx-auto mb-3" />
          <h3 className="text-xl sm:text-2xl font-bold">Why Creators Love ArtemisStudio</h3>
          <p className="mt-3 text-xs sm:text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
            Unlike cloud-only clippers that impose tight minutes caps and watermark free plans, ArtemisStudio 
            runs with local hardware acceleration, custom font typography, and direct multi-platform social sync.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-6 text-xs font-semibold text-foreground">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> 60-day cookie window
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Real-time click tracking
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Dedicated affiliate dashboard
            </span>
          </div>
        </div>
      </section>

      {/* FAQ Accordion Section */}
      <section className="max-w-3xl mx-auto px-6 py-12 w-full">
        <h3 className="text-2xl font-bold tracking-tight text-center mb-8">
          Frequently Asked Questions
        </h3>
        <div className="space-y-4">
          {faqs.map((faq, i) => (
            <div key={i} className="rounded-xl border bg-card/40 p-5">
              <h4 className="text-sm font-semibold">{faq.question}</h4>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
