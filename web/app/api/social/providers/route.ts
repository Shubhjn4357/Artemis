import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const providers = [
    {
      id: "youtube",
      name: "YouTube Shorts",
      icon: "youtube",
      status: "connected",
      supported_formats: ["9:16", "1:1"],
      max_duration_seconds: 60,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "tiktok",
      name: "TikTok",
      icon: "tiktok",
      status: "connected",
      supported_formats: ["9:16"],
      max_duration_seconds: 180,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "instagram",
      name: "Instagram Reels",
      icon: "instagram",
      status: "connected",
      supported_formats: ["9:16", "1:1"],
      max_duration_seconds: 90,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "twitter",
      name: "X (Twitter)",
      icon: "twitter",
      status: "ready",
      supported_formats: ["9:16", "16:9", "1:1"],
      max_duration_seconds: 140,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "facebook",
      name: "Facebook Reels",
      icon: "facebook",
      status: "ready",
      supported_formats: ["9:16"],
      max_duration_seconds: 60,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "linkedin",
      name: "LinkedIn Video",
      icon: "linkedin",
      status: "ready",
      supported_formats: ["9:16", "1:1", "16:9"],
      max_duration_seconds: 600,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "pinterest",
      name: "Pinterest Idea Pins",
      icon: "pinterest",
      status: "ready",
      supported_formats: ["9:16"],
      max_duration_seconds: 60,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
    {
      id: "threads",
      name: "Threads Video",
      icon: "threads",
      status: "ready",
      supported_formats: ["9:16", "1:1"],
      max_duration_seconds: 300,
      auto_publish_supported: true,
      auth_type: "oauth2",
    },
  ];

  return NextResponse.json({ providers });
}
