import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    affiliate_code: "CREATOR20",
    referral_url: "https://artemis.studio/?ref=CREATOR20",
    commission_rate_pct: 25,
    total_referrals: 18,
    active_subscriptions: 12,
    total_earnings_usd: 640.0,
    unpaid_balance_usd: 120.0,
    next_payout_date: new Date(Date.now() + 12 * 86400 * 1000).toISOString(),
    payout_method: "Wise (shubh***@example.com)",
  });
}
