"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Info, AlertCircle, RefreshCcw } from "lucide-react";
import { PagePermissionGuard } from "@/app/components/ui/PagePermissionGuard";
import { useSubscription } from "@/hooks/useSubscription";
import { BillingPlan, CheckoutPurpose } from "@/types/billing";
import SubscriptionSummaryCard from "@/app/components/subscription/SubscriptionSummaryCard";
import PlanPicker from "@/app/components/subscription/PlanPicker";
import CyclePicker, { cycleLabel, cycleOptionsFor } from "@/app/components/billing/CyclePicker";
import BillingHistoryTable from "@/app/components/subscription/BillingHistoryTable";
import PlanUsagePanel from "@/app/components/subscription/PlanUsagePanel";

// TASK-008 — tenant subscription & billing. The tenant views their plan/expiry, renews or
// switches plans, and reviews their payment history. Paying happens on the dedicated
// /checkout page, not in an overlay here: this page is about the subscription, that one is
// about the transaction. Entitlement is granted by the backend webhook either way.

function SubscriptionContent() {
  const router = useRouter();
  const { subscription, plans, orders, usage, loading, error, refetch } = useSubscription();

  // Set while the router is moving to /checkout, so the pressed card shows progress instead
  // of looking inert on a slow navigation.
  const [openingPlanId, setOpeningPlanId] = useState<string | null>(null);

  // The billing term is chosen once for the whole picker, then carried to checkout — picking
  // it per card would make three cards disagree about what "₹2,399/month" means.
  const cycleOptions = useMemo(() => cycleOptionsFor(plans), [plans]);
  const [months, setMonths] = useState<number>(1);

  const handleChoose = (plan: BillingPlan, purpose: CheckoutPurpose) => {
    setOpeningPlanId(plan.id);
    router.push(
      `/checkout?planId=${encodeURIComponent(plan.id)}&purpose=${purpose}&cycle=${months}` +
        `&returnTo=${encodeURIComponent("/subscription")}`,
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-fp-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-600 dark:text-slate-400 font-medium text-sm">Loading your subscription…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-fp-primary flex items-center justify-center shadow-xs text-white shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white tracking-tight">
              Subscription &amp; Billing
            </h1>
            <p className="text-xs sm:text-sm text-fp-text-secondary dark:text-slate-400">
              Manage your plan, renew each cycle, and review your payment history.
            </p>
          </div>
        </div>
        <button
          onClick={refetch}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:text-fp-text-primary bg-fp-background hover:bg-fp-primary-soft dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-xl transition cursor-pointer self-start md:self-auto"
        >
          <RefreshCcw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-fp-error/30 rounded-xl text-fp-error flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold">{error}</span>
        </div>
      )}

      <SubscriptionSummaryCard sub={subscription} />

      {/* Headroom on the current plan — the actual input to an upgrade decision. */}
      <PlanUsagePanel usage={usage} />

      {/* Plans */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-fp-text-primary dark:text-white">Plans</h2>
            <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">
              Renew the current plan, or switch — the new plan applies as soon as payment confirms.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-fp-text-secondary dark:text-slate-400 shrink-0">
            <Info className="w-3.5 h-3.5" />
            Each payment adds {cycleLabel(months)}
          </span>
        </div>

        {cycleOptions.length > 1 && (
          <CyclePicker
            options={cycleOptions}
            value={months}
            onChange={setMonths}
            disabled={openingPlanId !== null}
            size="sm"
            label="Billing term for these plans"
          />
        )}

        <PlanPicker
          plans={plans}
          processingPlanId={openingPlanId}
          disabled={openingPlanId !== null}
          months={months}
          onChoose={handleChoose}
        />
        <p className="text-[11px] text-fp-text-muted dark:text-slate-500">
          Payments are processed securely by Razorpay. Your plan activates once the payment is confirmed —
          refunds are handled by the platform operator. Longer terms are paid once up front; there is
          still no auto-debit.
        </p>
      </div>

      <BillingHistoryTable orders={orders} loading={false} />
    </div>
  );
}

export default function SubscriptionPage() {
  return (
    <PagePermissionGuard permission="billing.subscription.manage" moduleName="Subscription & Billing">
      <SubscriptionContent />
    </PagePermissionGuard>
  );
}
