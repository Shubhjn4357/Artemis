import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, Sparkles, ExternalLink } from "lucide-react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { intlLocale } from "@/i18n/config";
import { readChangelog, type ChangelogCategory } from "@/lib/changelog";
import { getSiteUrl } from "@/lib/site";

const badgeVariant: Record<ChangelogCategory, "default" | "secondary" | "outline"> = {
  new: "default",
  improved: "secondary",
  fixed: "outline",
  underTheHood: "outline",
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("changelog");
  const url = `${getSiteUrl()}/changelog`;

  return {
    title: { absolute: "Changelog & Release Notes | ArtemisStudio" },
    description: t("metaDescription"),
    alternates: { canonical: url },
    openGraph: {
      title: "ArtemisStudio Product Changelog",
      description: "Latest features, AI model updates, and performance improvements.",
      type: "website",
      url,
      siteName: "ArtemisStudio",
    },
  };
}

export default async function ChangelogPage() {
  const t = await getTranslations("changelog");
  const locale = await getLocale();
  const releases = readChangelog();
  const formatDate = new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "long",
    timeZone: "UTC",
  });

  const categoryLabel: Record<ChangelogCategory, string> = {
    new: t("categories.new"),
    improved: t("categories.improved"),
    fixed: t("categories.fixed"),
    underTheHood: t("categories.underTheHood"),
  };

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between">
      {/* Header */}
      <header className="border-b bg-background/95 sticky top-0 z-40 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
              A
            </div>
            <span className="text-lg font-bold tracking-tight">ArtemisStudio</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/pricing">
              <Button variant="ghost" size="sm">Pricing</Button>
            </Link>
            <Link href="/sign-up">
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b bg-muted/20">
        <div className="mx-auto max-w-4xl px-6 py-16 md:py-20">
          <Badge variant="outline" className="gap-1.5 px-3 py-1 font-semibold text-primary mb-3">
            <Sparkles className="size-3.5" /> What&apos;s New
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("intro")}
          </p>
        </div>
      </section>

      {/* Release Timeline */}
      <div className="mx-auto max-w-4xl px-6 py-12 md:py-16 w-full flex-1">
        {releases.map((release) => (
          <section
            key={release.date}
            aria-labelledby={`changelog-${release.date}`}
            className="border-b py-10 first:pt-0 last:border-b-0"
          >
            <h2 id={`changelog-${release.date}`} className="text-2xl font-bold tracking-tight">
              <time dateTime={release.date}>
                {formatDate.format(new Date(`${release.date}T00:00:00.000Z`))}
              </time>
            </h2>

            <ul className="mt-6 space-y-6">
              {release.entries.map((entry) => (
                <li
                  key={`${release.date}-${entry.category}-${entry.text}`}
                  className="grid gap-3 sm:grid-cols-[9.5rem_1fr] sm:gap-6"
                >
                  <div>
                    <Badge variant={badgeVariant[entry.category]}>
                      {categoryLabel[entry.category]}
                    </Badge>
                  </div>
                  <p className="text-sm leading-7 text-foreground">
                    {entry.text}{" "}
                    {entry.links.map((link, index) => (
                      <span key={link.href}>
                        {index > 0 ? ", " : null}
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                        >
                          {link.label}
                        </a>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <SiteFooter />
    </main>
  );
}
