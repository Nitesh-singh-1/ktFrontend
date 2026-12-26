"use client";

import React from "react";
import { BillingPlan, BillingPlanCycle } from "@/types/billing";

// The billing-duration selector, shared by /pricing, /subscription and /checkout so the three
// surfaces can never drift apart on what is purchasable or what it saves.
//
// Every number shown here comes from the server's cycle rows. The UI derives no discount of
// its own: a badge that disagreed with the amount charged would be a pricing
// misrepresentation, not a cosmetic bug. See ADR multi-month-billing-cycles.md.

export interface CycleOption {
  months: number;
  /** Highest saving offered on this duration across the plans shown. 0 ⇒ no badge. */
  savingsPercent: number;
}

/** "1 month" / "3 months" / "1 year" — the labels people actually use. */
export function cycleLabel(months: number): string {
  if (months === 1) return "1 month";
  if (months === 12) return "1 year";
  if (months === 24) return "2 years";
  return `${months} months`;
}

/**
 * Collapse several plans' cycles into one page-level option list. Plans normally share the
 * same ladder; where they differ, the union is offered and the badge shows the best saving
 * available on that duration, so the toggle never promises less than some plan gives.
 */
export function cycleOptionsFor(plans: BillingPlan[]): CycleOption[] {
  const best = new Map<number, number>();
  for (const plan of plans) {
    for (const c of plan.cycles ?? []) {
      best.set(c.months, Math.max(best.get(c.months) ?? 0, c.savingsPercent));
    }
  }
  if (best.size === 0) best.set(1, 0);
  return [...best.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([months, savingsPercent]) => ({ months, savingsPercent }));
}

/** The cycle a plan offers for a given duration, or its 1-month entry as a fallback. */
export function cycleFor(plan: BillingPlan | null, months: number): BillingPlanCycle | null {
  if (!plan?.cycles?.length) return null;
  return plan.cycles.find((c) => c.months === months) ?? plan.cycles.find((c) => c.months === 1) ?? null;
}

interface Props {
  options: CycleOption[];
  value: number;
  onChange: (months: number) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  /** Accessible name — each surface describes what the choice applies to. */
  label?: string;
}

export default function CyclePicker({
  options,
  value,
  onChange,
  disabled = false,
  size = "md",
  label = "Billing period",
}: Props) {
  if (options.length <= 1) return null;

  const pad = size === "sm" ? "px-3 py-1.5" : "px-4 py-2.5";
  const text = size === "sm" ? "text-[11px]" : "text-xs";

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid w-full grid-cols-2 gap-1 p-1 rounded-xl bg-fp-primary-wash dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-700 sm:w-fit ${
        options.length === 3 ? "sm:grid-cols-3" : options.length >= 4 ? "sm:grid-cols-4" : "sm:grid-cols-2"
      }`}
    >
      {options.map((o) => {
        const active = o.months === value;
        return (
          <button
            key={o.months}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.months)}
            className={`relative inline-flex items-center justify-center gap-1.5 ${pad} ${text} font-bold rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed ${
              active
                ? "bg-fp-surface text-fp-primary-dark dark:text-teal-300 shadow-sm"
                : "text-fp-text-secondary dark:text-slate-400 hover:text-fp-text-primary dark:hover:text-white"
            }`}
          >
            <span>{cycleLabel(o.months)}</span>
            {o.savingsPercent > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wide ${
                  active
                    ? "bg-fp-primary text-white"
                    : "bg-fp-primary-soft dark:bg-slate-700 text-fp-primary-dark dark:text-teal-300"
                }`}
              >
                −{o.savingsPercent}%
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
