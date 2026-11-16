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
        source: "/api/backend/:path*",
        destination: "http://127.0.0.1:8000/api/:path*",
      },
      {
        source: "/api/tasks/:path*",
        destination: "http://127.0.0.1:8000/api/tasks/:path*",
      },
      {
        source: "/api/editor/:path*",
        destination: "http://127.0.0.1:8000/api/editor/:path*",
      },
      {
        source: "/api/clips/:path*",
        destination: "http://127.0.0.1:8000/api/clips/:path*",
      },
      {
        source: "/api/projects/:path*",
        destination: "http://127.0.0.1:8000/api/projects/:path*",
      },
      {
        source: "/api/upload",
        destination: "http://127.0.0.1:8000/api/upload",
      },
      {
        source: "/api/pipeline/:path*",
        destination: "http://127.0.0.1:8000/api/pipeline/:path*",
      },
      {
        source: "/api/templates",
        destination: "http://127.0.0.1:8000/api/templates",
      },
      {
        source: "/api/status",
        destination: "http://127.0.0.1:8000/api/status",
      },
    ];
  },
};

export default withNextIntl(nextConfig);
