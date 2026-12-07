import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { intlLocale } from "@/i18n/config";
import { HOSTED_APP_URL, getSiteUrl } from "@/lib/blog-posts";
import { COMPANY_NAME, COMPANY_REGISTERED_ADDRESS, COMPANY_REGISTRATION_NUMBER } from "@/lib/site";

const LAST_UPDATED = "2026-10-31";
const CONTACT_EMAIL = "support@artemis.studio";

function formatLegalDate(locale: string) {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${LAST_UPDATED}T00:00:00.000Z`)
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  const url = `${getSiteUrl()}/terms`;

  return {
    title: { absolute: `ArtemisStudio ${t("terms.title")}` },
    description: t("terms.metaDescription"),
    alternates: { canonical: url },
    openGraph: {
      title: t("terms.ogTitle"),
      description: t("terms.ogDescription"),
      type: "website",
      url,
      siteName: "ArtemisStudio",
    },
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
        {title}
      </h2>
      <div className="space-y-3 text-base leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

/**
 * ArtemisStudio Terms of Service.
 * Governs platform use, local-first intellectual property, and acceptable generation policies.
 */
export default async function TermsOfServicePage() {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const updated = formatLegalDate(locale);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="ArtemisStudio" width={24} height={24} className="rounded-lg dark:invert" />
            <span className="font-display text-lg font-bold tracking-tight">ArtemisStudio</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/sign-in">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/">
              <Button size="sm">Open Studio</Button>
            </Link>
          </div>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 py-12 space-y-10">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t("terms.title")}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t("terms.effective", { date: updated })}
          </p>
        </div>

        <Section title={t("terms.sections.welcome.title")}>
          <p>{t("terms.sections.welcome.body")}</p>
        </Section>

        <Section title={t("terms.sections.accounts.title")}>
          <p>{t("terms.sections.accounts.body")}</p>
        </Section>

        <Section title={t("terms.sections.subscriptions.title")}>
          <p>{t("terms.sections.subscriptions.body")}</p>
        </Section>

        <Section title={t("terms.sections.content.title")}>
          <p>{t("terms.sections.content.body")}</p>
        </Section>

        <Section title={t("terms.sections.liability.title")}>
          <p>{t("terms.sections.liability.body")}</p>
        </Section>

        <footer className="border-t pt-8 text-xs text-muted-foreground space-y-2">
          <p>{COMPANY_NAME} · {COMPANY_REGISTRATION_NUMBER}</p>
          <p>{COMPANY_REGISTERED_ADDRESS}</p>
          <p>
            Inquiries:{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline text-foreground">
              {CONTACT_EMAIL}
            </a>
          </p>
        </footer>
      </article>
    </main>
  );
}
