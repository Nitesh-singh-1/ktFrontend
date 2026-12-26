"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
} from "lucide-react";
import { authService } from "services/authService";
import { billingService } from "services/billingService";
import { ApiError } from "services/baseservice";
import { BillingPlan, CheckoutPurpose, SubscriptionStatus } from "@/types/billing";
import { formatCurrency, formatDate } from "@/utils/configFormatter";
import BrandLogo from "@/app/components/ui/BrandLogo";

// Step 2 of public self-signup: the organization and its admin now exist (and the admin is
// signed in), so this is the first thing a brand-new customer sees. It confirms WHICH plan
// is being bought; the payment itself happens on /checkout, the same dedicated page the
// in-app Subscription screen uses. One checkout surface, not two.
//
// Paying is NOT mandatory to proceed — onboarding already grants an initial subscription, so
// "I'll do this later" is a legitimate choice and must stay available.

function PaymentStep() {
  const router = useRouter();
  const params = useSearchParams();
  const chosenTier = (params.get("plan") || "").trim().toLowerCase();
  const chosenCycle = Number.parseInt(params.get("cycle") || "", 10);
  const months = Number.isFinite(chosenCycle) && chosenCycle > 0 ? chosenCycle : 1;

  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [openingPlanId, setOpeningPlanId] = useState<string | null>(null);

  // A direct hit on this URL without a session has no organization to pay for.
  useEffect(() => {
    if (!authService.isAuthenticated()) router.replace("/login");
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pls, sub] = await Promise.all([
          billingService.getPlans(),
          billingService.getSubscription().catch(() => null),
        ]);
        if (cancelled) return;
        setPlans(pls);
        setSubscription(sub);
      } catch (e) {
        if (!cancelled) setError((e as ApiError)?.message || "Failed to load the available plans.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected: BillingPlan | null = useMemo(() => {
    if (plans.length === 0) return null;
    const match = plans.find((p) => p.tier.toLowerCase() === chosenTier);
    return match ?? plans.find((p) => p.isCurrent) ?? plans[0];
  }, [plans, chosenTier]);

  const goToCheckout = (plan: BillingPlan) => {
    const purpose: CheckoutPurpose = plan.isCurrent ? "PlanRenew" : "PlanUpgrade";
    setOpeningPlanId(plan.id);
    router.push(
      `/checkout?planId=${encodeURIComponent(plan.id)}&purpose=${purpose}&cycle=${months}` +
        `&returnTo=${encodeURIComponent("/dashboard")}`,
    );
  };

  if (loading) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-10">
          <Loader2 className="w-8 h-8 animate-spin text-fp-primary" />
          <p className="text-sm text-fp-text-secondary dark:text-slate-400">Loading your plan…</p>
        </div>
      </Shell>
    );
  }

  const payable = showAll ? plans : selected ? [selected] : [];

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-fp-primary dark:text-teal-400">
          <Building2 className="w-3.5 h-3.5" />
          <span>Organization created</span>
          <CheckCircle2 className="w-3.5 h-3.5" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight">Activate your subscription</h1>
          <p className="text-sm text-fp-text-secondary dark:text-slate-400">
            One payment covers one month. There&apos;s no auto-debit — you renew when you choose to.
          </p>
        </div>

        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-fp-error/30 rounded-xl text-fp-error flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-xs font-semibold">{error}</span>
          </div>
        )}

        {payable.length === 0 ? (
          <p className="text-sm text-fp-text-secondary dark:text-slate-400">
            No purchasable plans are available right now. You can continue and subscribe later from
            Subscription &amp; Billing.
          </p>
        ) : (
          <div className="space-y-3">
            {payable.map((plan) => {
              const busy = openingPlanId === plan.id;
              return (
                <div
                  key={plan.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-fp-primary dark:border-teal-700 bg-fp-primary-soft/40 dark:bg-slate-800/60"
                >
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-fp-primary dark:text-teal-400">
                      {plan.tier}
                    </div>
                    <h2 className="text-base font-bold">{plan.name}</h2>
                    <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
                      <span className="font-bold text-fp-text-primary dark:text-white">
                        {formatCurrency(plan.monthlyPrice)}
                      </span>{" "}
                      / month
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={openingPlanId !== null}
                    onClick={() => goToCheckout(plan)}
                    className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 bg-fp-primary hover:bg-fp-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition cursor-pointer shrink-0"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Opening checkout…</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Continue to payment</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}

            {!showAll && plans.length > 1 && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="text-xs font-semibold text-fp-primary hover:underline cursor-pointer"
              >
                Choose a different plan
              </button>
            )}
          </div>
        )}

        {subscription?.expiresAt && (
          <p className="text-[11px] text-fp-text-muted dark:text-slate-500">
            Current access: <span className="font-semibold">{subscription.planName}</span>, valid until{" "}
            {formatDate(subscription.expiresAt)}. Paying now adds one month on top.
          </p>
        )}

        <div className="pt-2 border-t border-fp-border-light dark:border-slate-800">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-fp-text-secondary dark:text-slate-400 hover:text-fp-text-primary dark:hover:text-white transition"
          >
            <span>I&apos;ll do this later — take me to the dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-fp-background dark:bg-slate-950 text-fp-text-primary dark:text-white font-sans flex flex-col">
      <header className="border-b border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-3xl mx-auto px-6 py-4">
          <BrandLogo size="md" name="FleetPulse" tagline="Multi-Tenant TMS Platform" />
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 rounded-2xl shadow-xs p-6 sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export default function OnboardPaymentPage() {
  // useSearchParams needs a Suspense boundary under the app router.
  return (
    <React.Suspense
      fallback={
        <Shell>
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-fp-primary" />
          </div>
        </Shell>
      }
    >
      <PaymentStep />
    </React.Suspense>
  );
}
