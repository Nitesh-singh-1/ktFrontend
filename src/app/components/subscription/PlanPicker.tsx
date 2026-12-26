"use client";

import React from "react";
import { Check, Loader2 } from "lucide-react";
import { BillingPlan, CheckoutPurpose } from "@/types/billing";
import { cycleFor, cycleLabel } from "@/app/components/billing/CyclePicker";
import { formatCurrency } from "@/utils/configFormatter";

// TASK-008 — plan cards. The tenant's current plan shows "Renew"; others show
// "Switch to this plan". onChoose sends them to /checkout for the chosen plan and term.
// Prices shown here come from the server's cycle rows, never from a discount computed in
// the browser (ADR multi-month-billing-cycles).

export function PlanPicker({
  plans,
  processingPlanId,
  disabled,
  months = 1,
  onChoose,
}: {
  plans: BillingPlan[];
  processingPlanId: string | null;
  disabled: boolean;
  /** The billing term selected page-level, which these prices are shown for. */
  months?: number;
  onChoose: (plan: BillingPlan, purpose: CheckoutPurpose) => void;
}) {
  if (plans.length === 0) {
    return (
      <div className="p-4 bg-fp-background dark:bg-slate-800/60 border border-fp-border-light dark:border-slate-700 rounded-xl text-xs text-fp-text-secondary dark:text-slate-400">
        No purchasable plans are available right now. Please contact support.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {plans.map((plan) => {
        const busy = processingPlanId === plan.id;
        const purpose: CheckoutPurpose = plan.isCurrent ? "PlanRenew" : "PlanUpgrade";
        return (
          <div
            key={plan.id}
            className={`relative p-5 rounded-2xl border shadow-xs flex flex-col gap-4 transition ${
              plan.isCurrent
                ? "border-fp-primary bg-fp-primary-soft/40 dark:bg-slate-800/60 dark:border-teal-700"
                : "border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900"
            }`}
          >
            {plan.isCurrent && (
              <span className="absolute top-3 right-3 inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-fp-primary text-white rounded-md">
                <Check className="w-3 h-3" /> Current
              </span>
            )}

            <div>
              <div className="text-[10px] uppercase font-bold tracking-wider text-fp-primary dark:text-teal-400">
                {plan.tier}
              </div>
              <h3 className="text-base font-bold text-fp-text-primary dark:text-white mt-0.5">{plan.name}</h3>
            </div>

            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-fp-text-primary dark:text-white">
                  {formatCurrency(cycleFor(plan, months)?.pricePerMonth ?? plan.monthlyPrice)}
                </span>
                <span className="text-xs text-fp-text-secondary dark:text-slate-400">/ month</span>
              </div>
              {months > 1 && (
                <p className="mt-1 text-[11px] text-fp-text-secondary dark:text-slate-400">
                  {formatCurrency(cycleFor(plan, months)?.price ?? plan.monthlyPrice * months)} for{" "}
                  {cycleLabel(months)}
                  {(cycleFor(plan, months)?.savings ?? 0) > 0 && (
                    <span className="font-bold text-fp-primary-dark dark:text-teal-300">
                      {" "}
                      · save {formatCurrency(cycleFor(plan, months)!.savings)}
                    </span>
                  )}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => onChoose(plan, purpose)}
              className={`mt-auto inline-flex items-center justify-center gap-2 min-h-10 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                plan.isCurrent
                  ? "bg-fp-primary hover:bg-fp-primary-dark text-white"
                  : "bg-white dark:bg-slate-800 hover:bg-fp-primary-soft dark:hover:bg-slate-700 text-fp-primary-dark dark:text-teal-300 border border-fp-border dark:border-slate-700"
              }`}
            >
              {busy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Opening checkout…</span>
                </>
              ) : (
                <span>
                  {plan.isCurrent ? `Renew — ${cycleLabel(months)}` : "Switch to this plan"}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default PlanPicker;
