import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const templates = [
    {
      id: "hormozi",
      name: "Alex Hormozi",
      description: "High impact yellow/green pop with dynamic word bouncing",
      animation: "bounce",
      font: "KomikaAxis-Bold",
      primary_color: "#FFE600",
      stroke_color: "#000000",
    },
    {
      id: "minimal",
      name: "Minimalist Clean",
      description: "Understated modern sans-serif subtitles with elegant fade",
      animation: "fade",
      font: "TikTokSans-Bold",
      primary_color: "#FFFFFF",
      stroke_color: "#18181B",
    },
    {
      id: "karaoke",
      name: "Karaoke Glow",
      description: "Real-time color filling as words are spoken",
      animation: "karaoke",
      font: "Montserrat-Bold",
      primary_color: "#38BDF8",
      stroke_color: "#0369A1",
    },
    {
      id: "cinema",
      name: "Cinematic Subtitle",
      description: "Classic bottom-aligned movie typography with letterbox framing",
      animation: "slide",
      font: "Roboto-Black",
      primary_color: "#F8FAFC",
      stroke_color: "#0F172A",
    },
  ];

  return NextResponse.json({ templates });
}
