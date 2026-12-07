"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { UpgradeNudge, useBillingPlanText, type UpgradeReason, getUpgradeState } from "@/components/billing/upgrade-prompt";
import { getPublicBillingPlans, billingPlanMessageKey } from "@/lib/billing-plans";

interface PlanStatusNudgeProps {
  state: NonNullable<ReturnType<typeof getUpgradeState>>;
  onUpgrade: (reason: UpgradeReason) => void;
}

export function PlanStatusNudge({ state, onUpgrade }: PlanStatusNudgeProps) {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const { formatMinutes } = useBillingPlanText();
  const { nextPlan, resetsOn } = state;
  const refreshes = resetsOn ? t("nudge.refreshesOn", { date: resetsOn }) : t("nudge.refreshesNext");
  const nextPlanName = nextPlan ? tCommon(`plans.${billingPlanMessageKey(nextPlan.id)}`) : "";

  if (state.needsPayment) return null;

  if (!state.isPaid) {
    const entry = getPublicBillingPlans()[0];
    return (
      <UpgradeNudge
        className="mt-4"
        title={t("nudge.startTitle")}
        description={entry ? t("nudge.startDescription", { price: `$${entry.priceMonthly}`, length: formatMinutes(entry.minuteLimit) }) : undefined}
        action={t("nudge.seePlans")}
        onAction={() => onUpgrade({ kind: "start" })}
      />
    );
  }

  if (state.atLimit) {
    return (
      <UpgradeNudge
        className="mt-4"
        title={state.limit ? t("nudge.limitTitle", { length: formatMinutes(state.limit) }) : t("nudge.limitTitleAll")}
        description={nextPlan ? t("nudge.limitWithPlan", { refreshes, plan: nextPlanName, limit: formatMinutes(nextPlan.minuteLimit) }) : state.managedByAppStore ? t("nudge.limitAppStore", { refreshes }) : refreshes}
        action={nextPlan ? t("nudge.getPlan", { plan: nextPlanName }) : undefined}
        onAction={nextPlan ? () => onUpgrade({ kind: "limit" }) : undefined}
      />
    );
  }

  if (state.nearLimit && state.remaining !== null) {
    return (
      <UpgradeNudge
        className="mt-4"
        title={t("nudge.remaining", { count: state.remaining })}
        description={nextPlan ? t("nudge.nearWithPlan", { refreshes, plan: nextPlanName, limit: formatMinutes(nextPlan.minuteLimit) }) : refreshes}
        action={nextPlan ? t("nudge.upgrade") : undefined}
        onAction={nextPlan ? () => onUpgrade({ kind: "explore" }) : undefined}
      />
    );
  }

  return null;
}
