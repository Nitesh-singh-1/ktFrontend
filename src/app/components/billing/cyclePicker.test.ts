import { describe, expect, it } from "vitest";
import { cycleLabel, cycleOptionsFor, cycleFor } from "./CyclePicker";
import { BillingPlan, BillingPlanCycle } from "@/types/billing";

const cycle = (months: number, price: number, savingsPercent = 0): BillingPlanCycle => ({
  months,
  price,
  pricePerMonth: price / months,
  savings: 0,
  savingsPercent,
});

const plan = (id: string, cycles: BillingPlanCycle[]): BillingPlan => ({
  id,
  name: `Plan ${id}`,
  tier: "Professional",
  monthlyPrice: 2999,
  currency: "INR",
  isCurrent: false,
  cycles,
});

describe("cycleLabel", () => {
  it("uses the words people use", () => {
    expect(cycleLabel(1)).toBe("1 month");
    expect(cycleLabel(3)).toBe("3 months");
    expect(cycleLabel(12)).toBe("1 year");
  });
});

describe("cycleOptionsFor", () => {
  it("sorts by duration and keeps each saving", () => {
    const p = plan("a", [cycle(12, 28790, 20), cycle(1, 2999), cycle(3, 8547, 5)]);
    expect(cycleOptionsFor([p])).toEqual([
      { months: 1, savingsPercent: 0 },
      { months: 3, savingsPercent: 5 },
      { months: 12, savingsPercent: 20 },
    ]);
  });

  it("unions differing ladders and shows the best saving on each duration", () => {
    const a = plan("a", [cycle(1, 999), cycle(6, 5395, 10)]);
    const b = plan("b", [cycle(1, 2999), cycle(6, 15000, 16), cycle(12, 28790, 20)]);
    expect(cycleOptionsFor([a, b])).toEqual([
      { months: 1, savingsPercent: 0 },
      { months: 6, savingsPercent: 16 },
      { months: 12, savingsPercent: 20 },
    ]);
  });

  it("never returns an empty list", () => {
    expect(cycleOptionsFor([])).toEqual([{ months: 1, savingsPercent: 0 }]);
    expect(cycleOptionsFor([plan("a", [])])).toEqual([{ months: 1, savingsPercent: 0 }]);
  });
});

describe("cycleFor", () => {
  const p = plan("a", [cycle(1, 2999), cycle(12, 28790, 20)]);

  it("finds the requested duration", () => {
    expect(cycleFor(p, 12)?.price).toBe(28790);
  });

  it("falls back to the monthly cycle when the plan doesn't offer that duration", () => {
    expect(cycleFor(p, 6)?.months).toBe(1);
  });

  it("returns null when there is nothing to pick", () => {
    expect(cycleFor(null, 1)).toBeNull();
    expect(cycleFor(plan("a", []), 1)).toBeNull();
  });
});
