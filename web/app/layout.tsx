import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { intlLocale } from "@/i18n/config";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://artemis.studio";

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Artemis — C++ 3D Styles Studio",
    template: "%s · Artemis",
  },
  description:
    "Explore 630 procedural C++20 3D visual styles and direct them into finished films with neural narration, captions, live source blending, and 24/7 Autopilot.",
  icons: {
    icon: [
      { url: "/artemis-icon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={intlLocale(locale)} className="dark" suppressHydrationWarning>
      <body className="antialiased min-h-dvh bg-[#09090b] text-[#faf8f2] selection:bg-[#ffdb86]/25 selection:text-[#ffdb86]">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <TooltipProvider>
            {children}
            <Toaster position="bottom-center" theme="dark" />
          </TooltipProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
