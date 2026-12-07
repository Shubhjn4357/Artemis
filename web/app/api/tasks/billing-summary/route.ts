import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    plan: "pro",
    billing_period: "monthly",
    minutes_limit: 300,
    minutes_used: 42,
    minutes_remaining: 258,
    active_tasks_count: 0,
    can_create_task: true,
    renewal_date: new Date(Date.now() + 25 * 86400 * 1000).toISOString(),
  });
}
