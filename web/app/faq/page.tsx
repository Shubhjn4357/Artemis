import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Button } from "@/components/ui/button";
import { getLandingFaqs } from "@/lib/landing-faq";
import { getSiteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("marketing.faqPage");
  return {
    title: t("metaTitle"),
    description: t("intro"),
    alternates: { canonical: `${getSiteUrl()}/faq` },
  };
}

function Questions({ items }: { items: { key: string; question: string; answer: string }[] }) {
  return (
    <div className="mt-6 divide-y border-y border-border/80">
      {items.map((item) => (
        <details id={item.key} key={item.key} className="group scroll-mt-24">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-medium text-foreground transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <Plus aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-45" />
          </summary>
          <p className="max-w-3xl pb-6 text-sm leading-7 text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

/**
 * Frequently Asked Questions Page.
 * Answers common creator questions regarding local processing, YouTube integration, and rendering speeds.
 */
export default async function FaqPage() {
  const t = await getTranslations("marketing");
  const generalQuestions = getLandingFaqs(t);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="space-y-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Help & Knowledge Base
          </span>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Frequently Asked Questions
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground">
            Everything you need to know about ArtemisStudio local AI video generation, automated reframing, and social auto-publishing.
          </p>
        </div>

        <div className="mt-12">
          <Questions items={generalQuestions} />
        </div>

        <div className="mt-16 rounded-2xl border bg-muted/20 p-8 text-center sm:p-12">
          <h2 className="font-display text-2xl font-bold tracking-tight">Still have questions?</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Our creator community and engineering team are available to help.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/sign-in">
              <Button size="lg">Get Started Free</Button>
            </Link>
          </div>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
