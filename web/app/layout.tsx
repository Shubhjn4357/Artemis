import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { intlLocale } from "@/i18n/config";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://artemis.studio";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Artemis Studio - AI Video Clip & Viral Shorts Generator",
    template: "%s | Artemis Studio",
  },
  description:
    "Turn long videos and podcasts into high-engagement viral Shorts, Reels, and TikToks with AI active speaker reframing, Hormozi animated subtitles, and one-click social publishing.",
  keywords: [
    "AI video editor",
    "viral shorts generator",
    "podcast to shorts",
    "YouTube Shorts maker",
    "TikTok video generator",
    "Instagram Reels maker",
    "animated captions",
    "Hormozi subtitles",
    "Artemis Studio",
    "speech diarization",
  ],
  authors: [{ name: "Artemis Studio Team", url: appUrl }],
  creator: "Artemis Studio",
  publisher: "Artemis Studio",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: appUrl,
    siteName: "Artemis Studio",
    title: "Artemis Studio - AI Video Clip & Viral Shorts Generator",
    description:
      "Transform long videos into viral Shorts with active speaker reframing, animated captions, and multi-platform publishing.",
    images: [
      {
        url: "/artemis-logo.png",
        width: 512,
        height: 512,
        alt: "Artemis Style Studio Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Artemis Studio - AI Video Clip & Viral Shorts Generator",
    description:
      "Transform long videos into viral Shorts with active speaker reframing, animated captions, and multi-platform publishing.",
    images: ["/artemis-logo.png"],
    creator: "@ArtemisStudioAI",
  },
  icons: {
    icon: [
      { url: "/artemis-icon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/artemis-logo.png",
    shortcut: "/artemis-icon.png",
  },
};

/**
 * Root Application Layout
 * Provides Theme, i18n, and Tooltip context for the local studio.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={intlLocale(locale)} suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-background text-foreground font-sans">
        <ThemeProvider>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <TooltipProvider>
              {children}
              <Toaster />
            </TooltipProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
