"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, AlertCircle, LogIn, Loader2 } from "lucide-react";
import { billingPublicService } from "services/billingService";
import { authService } from "services/authService";
import { ApiError } from "services/baseservice";
import { BillingPlan } from "@/types/billing";
import CyclePicker, { cycleFor, cycleLabel, cycleOptionsFor } from "@/app/components/billing/CyclePicker";
import { formatCurrency } from "@/utils/configFormatter";
import BrandLogo from "@/app/components/ui/BrandLogo";

// Public pricing page — the entry point for a prospect who wants to pick and pay for a plan
// before they have an account. Choosing a plan carries the tier into /onboard, which creates
// the organization and then hands straight off to the payment step.
//
// Anonymous by design: it reads only /billing/public/plans (the published catalogue). A
// visitor who is already signed in belongs to an organization and is sent to the in-app
// subscription page instead, where their current plan and history are known.

export default function PricingPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(authService.isAuthenticated());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await billingPublicService.getPublicPlans();
        if (!cancelled) setPlans(res);
      } catch (e) {
        const err = e as ApiError;
        if (!cancelled) setError(err?.message || "Couldn't load plans. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The term chosen here rides through signup to checkout, so someone who came for the
  // annual rate isn't quietly dropped back to monthly three screens later.
  const cycleOptions = React.useMemo(() => cycleOptionsFor(plans), [plans]);
  const [months, setMonths] = useState<number>(1);

  const choose = (plan: BillingPlan) => {
    if (signedIn) {
      // Already has an organization — renewals/upgrades belong in the app.
      router.push("/subscription");
      return;
    }
    router.push(`/onboard?plan=${encodeURIComponent(plan.tier)}&cycle=${months}`);
  };

  return (
    <div className="min-h-screen bg-fp-background dark:bg-slate-950 text-fp-text-primary dark:text-white font-sans">
      {/* Header */}
      <header className="border-b border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <BrandLogo size="md" name="FleetPulse" tagline="Multi-Tenant TMS Platform" />
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-fp-primary-dark dark:text-teal-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-xl transition"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 sm:py-16">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Choose your plan</h1>
          <p className="mt-3 text-sm sm:text-base text-fp-text-secondary dark:text-slate-400">
            Pick a plan, create your organization, and pay — you&apos;ll be running in minutes.
            There&apos;s no auto-debit: the term you buy simply runs out, and you choose whether to
            renew.
          </p>

          {cycleOptions.length > 1 && (
            <div className="mt-6 flex justify-center">
              <CyclePicker
                options={cycleOptions}
                value={months}
                onChange={setMonths}
                label="How long to pay for"
              />
            </div>
          )}
        </div>

        {error && (
          <div className="max-w-xl mx-auto mb-8 p-4 bg-red-50 dark:bg-red-950/40 border border-fp-error/30 rounded-xl text-fp-error flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-sm font-semibold">{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-fp-primary" />
          </div>
        ) : plans.length === 0 && !error ? (
          <p className="text-center text-sm text-fp-text-secondary dark:text-slate-400 py-20">
            No plans are published right now. Please contact support.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {plans.map((plan, i) => {
              const featured = plans.length === 3 ? i === 1 : false;
              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col gap-5 p-6 rounded-2xl border shadow-xs bg-white dark:bg-slate-900 transition ${
                    featured
                      ? "border-fp-primary dark:border-teal-700 md:scale-[1.03] shadow-md"
                      : "border-fp-border-light dark:border-slate-800"
                  }`}
                >
                  {featured && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 bg-fp-primary text-white rounded-md whitespace-nowrap">
                      Most popular
                    </span>
                  )}

                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-fp-primary dark:text-teal-400">
                      {plan.tier}
                    </div>
                    <h2 className="text-lg font-bold mt-0.5">{plan.name}</h2>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-1">
                      {/* Headline stays per-month across every term, so the saving is legible as
                          a smaller rate rather than as a bigger number. */}
                      <span className="text-3xl font-bold">
                        {formatCurrency(cycleFor(plan, months)?.pricePerMonth ?? plan.monthlyPrice)}
                      </span>
                      <span className="text-xs text-fp-text-secondary dark:text-slate-400">/ month</span>
                    </div>
                    {months > 1 && (
                      <p className="mt-1 text-[11px] text-fp-text-secondary dark:text-slate-400">
                        {formatCurrency(cycleFor(plan, months)?.price ?? plan.monthlyPrice * months)}{" "}
                        billed once for {cycleLabel(months)}
                        {(cycleFor(plan, months)?.savings ?? 0) > 0 && (
                          <span className="font-bold text-fp-primary-dark dark:text-teal-300">
                            {" "}
                            · save {formatCurrency(cycleFor(plan, months)!.savings)}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-2 text-xs text-fp-text-secondary dark:text-slate-400">
                    {[
                      "Bookings, Bilty/GR and Challan workflow",
                      "GST-ready invoicing and bill book",
                      "Role-based team access",
                      "Email support",
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 mt-px text-fp-primary shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => choose(plan)}
                    className={`mt-auto inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                      featured
                        ? "bg-fp-primary hover:bg-fp-primary-dark text-white"
                        : "bg-white dark:bg-slate-800 hover:bg-fp-primary-soft dark:hover:bg-slate-700 text-fp-primary-dark dark:text-teal-300 border border-fp-border dark:border-slate-700"
                    }`}
                  >
                    <span>{signedIn ? "Manage subscription" : "Get started"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-center text-xs text-fp-text-muted dark:text-slate-500 mt-10">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-fp-primary hover:underline">
            Sign in
          </Link>
          {" · "}
          Payments are processed securely by Razorpay.
        </p>

        {/* Policy links — a buyer decides here, so the terms that govern the
            purchase are reachable from this page, not only from the footer. */}
        <div className="mt-4 flex items-center justify-center gap-3 flex-wrap text-xs text-fp-text-muted dark:text-slate-500">
          <Link href="/terms" className="hover:text-fp-primary font-medium">Terms of Service</Link>
          <span>•</span>
          <Link href="/refund" className="hover:text-fp-primary font-medium">Refund &amp; Cancellation</Link>
          <span>•</span>
          <Link href="/privacy" className="hover:text-fp-primary font-medium">Privacy Policy</Link>
          <span>•</span>
          <Link href="/contact" className="hover:text-fp-primary font-medium">Contact Us</Link>
        </div>
      </main>
    </div>
  );
}
