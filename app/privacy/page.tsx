import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { intlLocale } from "@/i18n/config";
import { getSiteUrl } from "@/lib/blog-posts";
import { COMPANY_NAME, COMPANY_REGISTERED_ADDRESS, COMPANY_REGISTRATION_NUMBER } from "@/lib/site";

const LAST_UPDATED = "2026-10-31";
const CONTACT_EMAIL = "privacy@artemis.studio";

function formatLegalDate(locale: string) {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${LAST_UPDATED}T00:00:00.000Z`)
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  const url = `${getSiteUrl()}/privacy`;

  return {
    title: { absolute: `ArtemisStudio ${t("privacy.title")}` },
    description: t("privacy.metaDescription"),
    alternates: { canonical: url },
    openGraph: {
      title: t("privacy.ogTitle"),
      description: t("privacy.ogDescription"),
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
 * ArtemisStudio Privacy Policy Page.
 * Explains local-first zero cloud retention data practices and YouTube OAuth data access.
 */
export default async function PrivacyPolicyPage() {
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
            {t("privacy.title")}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t("privacy.effective", { date: updated })}
          </p>
        </div>

        <Section title={t("privacy.sections.collect.title")}>
          <p>{t("privacy.sections.collect.body")}</p>
        </Section>

        <Section title={t("privacy.sections.use.title")}>
          <p>{t("privacy.sections.use.body")}</p>
        </Section>

        <Section title={t("privacy.sections.share.title")}>
          <p>{t("privacy.sections.share.body")}</p>
        </Section>

        <Section title={t("privacy.sections.retention.title")}>
          <p>{t("privacy.sections.retention.body")}</p>
        </Section>

        <Section title={t("privacy.sections.rights.title")}>
          <p>{t("privacy.sections.rights.body")}</p>
        </Section>

        <footer className="border-t pt-8 text-xs text-muted-foreground space-y-2">
          <p>{COMPANY_NAME} · {COMPANY_REGISTRATION_NUMBER}</p>
          <p>{COMPANY_REGISTERED_ADDRESS}</p>
          <p>
            Privacy Officer:{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline text-foreground">
              {CONTACT_EMAIL}
            </a>
          </p>
        </footer>
      </article>
    </main>
  );
}
