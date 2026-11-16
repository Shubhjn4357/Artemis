import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "192.168.29.56",
    "192.168.*",
    "10.*",
    "localhost",
    "127.0.0.1",
  ],
  experimental: {
    proxyClientMaxBodySize: "3gb",
    proxyTimeout: 1800000,
    serverActions: {
      bodySizeLimit: "3gb",
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:8000/api/:path*",
      },
    ];
  },
};

export default withNextIntl(nextConfig);
