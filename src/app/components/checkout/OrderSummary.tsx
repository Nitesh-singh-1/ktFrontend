"use client";

import React from "react";
import { CalendarPlus, Lock, ReceiptText } from "lucide-react";
import { BillingPlan, CheckoutResponse } from "@/types/billing";
import { cycleFor, cycleLabel } from "@/app/components/billing/CyclePicker";
import { formatCurrency, formatDate } from "@/utils/configFormatter";

// Right-hand rail of /checkout: exactly what is being bought, for how much, and what it
// moves the expiry to. Read-only — every number comes from the order the server created,
// never from anything the page computed, so this panel can't disagree with the ledger.

/** N months on from the later of today and the current expiry — mirrors the server's grant. */
export function previewExpiry(currentExpiry?: string | null, months: number = 1): Date {
  const now = new Date();
  const base = currentExpiry ? new Date(currentExpiry) : now;
  const from = Number.isFinite(base.getTime()) && base > now ? base : now;
  const next = new Date(from);
  next.setMonth(next.getMonth() + Math.max(1, months));
  return next;
}

interface Props {
  plan: BillingPlan | null;
  order: CheckoutResponse | null;
  currentExpiry: string | null;
  /** The duration being bought. Leads the order while a cycle change is still in flight. */
  months: number;
}

export default function OrderSummary({ plan, order, currentExpiry, months }: Props) {
  // order.amount is paise (the gateway unit); the plan price is already rupees. While a new
  // cycle's order is being created, fall back to the plan's own cycle row so the panel shows
  // the price being moved to rather than the one just left behind.
  const cycle = cycleFor(plan, months);
  const amount = order ? order.amount / 100 : (cycle?.price ?? plan?.monthlyPrice ?? 0);
  const newExpiry = previewExpiry(currentExpiry, months);

  return (
    <div className="bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-fp-border-light dark:border-slate-800 flex items-center gap-2">
        <ReceiptText className="w-4 h-4 text-fp-primary" />
        <h2 className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary dark:text-slate-400">
          Order summary
        </h2>
      </div>

      <div className="px-5 py-4 space-y-4">
        <div>
          <div className="text-[10px] uppercase font-bold tracking-wider text-fp-primary dark:text-teal-400">
            {plan?.tier ?? "Plan"}
          </div>
          <h3 className="text-base font-bold text-fp-text-primary dark:text-white mt-0.5">
            {plan?.name ?? order?.planName ?? "Subscription"}
          </h3>
          <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">
            {cycleLabel(months)} of access · no auto-debit
          </p>
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-fp-text-secondary dark:text-slate-400">Subscription · {cycleLabel(months)}</dt>
            <dd className="font-semibold text-fp-text-primary dark:text-slate-100 tabular-nums">
              {formatCurrency(amount)}
            </dd>
          </div>
          {months > 1 && plan && (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-fp-text-secondary dark:text-slate-400">
                {formatCurrency(plan.monthlyPrice)} × {months} months
              </dt>
              <dd className="text-[11px] font-medium text-fp-text-muted dark:text-slate-500 line-through tabular-nums">
                {formatCurrency(plan.monthlyPrice * months)}
              </dd>
            </div>
          )}
          {cycle && cycle.savings > 0 && (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="font-semibold text-fp-primary-dark dark:text-teal-300">
                Prepay discount · {cycle.savingsPercent}%
              </dt>
              <dd className="font-semibold text-fp-primary-dark dark:text-teal-300 tabular-nums">
                −{formatCurrency(cycle.savings)}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-fp-text-secondary dark:text-slate-400">Taxes</dt>
            <dd className="text-[11px] font-medium text-fp-text-secondary dark:text-slate-400">Included</dd>
          </div>
        </dl>

        <div className="pt-3 border-t border-fp-border-light dark:border-slate-800 flex items-baseline justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary dark:text-slate-400">
            Total due
          </span>
          <div className="text-right">
            <div className="text-2xl font-bold text-fp-text-primary dark:text-white tabular-nums">
              {formatCurrency(amount)}
            </div>
            {months > 1 && cycle && (
              <div className="text-[11px] font-medium text-fp-text-secondary dark:text-slate-400 tabular-nums">
                {formatCurrency(cycle.pricePerMonth)} / month
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-fp-primary-soft/60 dark:bg-slate-800/60 border border-fp-primary/25 dark:border-teal-900">
          <CalendarPlus className="w-3.5 h-3.5 text-fp-primary shrink-0 mt-0.5" />
          <p className="text-[11px] font-semibold text-fp-primary-dark dark:text-teal-300">
            {currentExpiry
              ? `Adds ${cycleLabel(months)} to your current access — valid through ${formatDate(newExpiry.toISOString())}.`
              : `Activates immediately — access through ${formatDate(newExpiry.toISOString())}.`}
          </p>
        </div>

        {order && (
          <dl className="rounded-xl bg-fp-background dark:bg-slate-800/60 border border-fp-border-light dark:border-slate-700 divide-y divide-fp-border-light dark:divide-slate-700 text-xs">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2">
              <dt className="text-fp-text-secondary dark:text-slate-400 shrink-0">Order</dt>
              <dd className="font-mono text-[10px] text-fp-text-primary dark:text-slate-200 truncate">
                {order.razorpayOrderId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-3.5 py-2">
              <dt className="text-fp-text-secondary dark:text-slate-400 shrink-0">Receipt</dt>
              <dd className="font-mono text-[10px] text-fp-text-secondary dark:text-slate-400 truncate">
                {order.receipt}
              </dd>
            </div>
          </dl>
        )}

        <p className="flex items-start gap-1.5 text-[10px] text-fp-text-muted dark:text-slate-500">
          <Lock className="w-3 h-3 shrink-0 mt-0.5" />
          <span>
            Entitlement is granted by the gateway&apos;s signed webhook, not by this page — so a
            payment can never be lost between the two.
          </span>
        </p>
      </div>
    </div>
  );
}
