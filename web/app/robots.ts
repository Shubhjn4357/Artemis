import { MetadataRoute } from "next";

/**
 * Artemis Studio Production Robots.txt Generator
 * Grants search crawlers access to marketing surfaces while shielding private editing environments.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://artemis.studio";

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/landing",
          "/ai-creator",
          "/pricing",
          "/blog",
          "/blog/*",
          "/changelog",
          "/status",
          "/affiliate",
          "/demo",
          "/faq",
          "/terms",
          "/privacy",
        ],
        disallow: [
          "/api/",
          "/tasks/",
          "/editor/",
          "/admin/",
          "/settings/",
          "/oauth/",
          "/share/",
          "/email/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
