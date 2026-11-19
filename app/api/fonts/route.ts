import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const fonts = [
    { name: "TikTokSans-Regular", family: "TikTok Sans", weight: "400", style: "normal", custom: false },
    { name: "TikTokSans-Bold", family: "TikTok Sans", weight: "700", style: "normal", custom: false },
    { name: "Montserrat-Bold", family: "Montserrat", weight: "700", style: "normal", custom: false },
    { name: "KomikaAxis-Bold", family: "Komika Axis", weight: "800", style: "normal", custom: false },
    { name: "BebasNeue-Regular", family: "Bebas Neue", weight: "400", style: "normal", custom: false },
    { name: "Roboto-Black", family: "Roboto", weight: "900", style: "normal", custom: false },
    { name: "TheBoldFont-Bold", family: "The Bold Font", weight: "700", style: "normal", custom: false },
  ];

  return NextResponse.json({ fonts });
}
