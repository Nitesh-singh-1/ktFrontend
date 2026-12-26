// Shared helpers for the accounting pages.
//
// The date helpers exist because the API uses C# DateOnly, which binds only from
// "YYYY-MM-DD". Handing it an ISO datetime (what toISOString() gives) is rejected, and
// the failure reads as a generic 400, so the conversion is kept in one place.

import type { AccountType, DrCr, VoucherStatus, VoucherType } from "@/types/accounting";

/** A Date as the "YYYY-MM-DD" the API expects, in the user's own timezone. */
export function toDateOnly(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toDateOnly(new Date());
}

/** First day of the current month, as DateOnly. */
export function startOfMonth(): string {
  const d = new Date();
  return toDateOnly(new Date(d.getFullYear(), d.getMonth(), 1));
}

/** "2026-03-31" → "31 Mar 2026". Returns the input unchanged if it is not a date. */
export function formatDateOnly(value: string | null | undefined): string {
  if (!value) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/**
 * Accounting amounts are shown as plain grouped numbers, not currency.
 * A ledger column is already headed Dr or Cr, so repeating a symbol on every row is noise,
 * and a blank is clearer than 0.00 for the side an entry does not touch.
 */
export function amount(value: number | null | undefined, opts: { blankZero?: boolean } = {}): string {
  const n = Number(value ?? 0);
  if (opts.blankZero && n === 0) return "";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Amounts are compared to the paisa; a float subtraction can leave 1e-13 behind. */
export function isBalanced(debit: number, credit: number): boolean {
  return Math.abs(Number(debit ?? 0) - Number(credit ?? 0)) < 0.005;
}

export const ACCOUNT_TYPE_TONE: Record<AccountType, string> = {
  Asset: "text-sky-700 dark:text-sky-400",
  Liability: "text-amber-700 dark:text-amber-400",
  Equity: "text-violet-700 dark:text-violet-400",
  Income: "text-fp-primary-dark dark:text-teal-400",
  Expense: "text-rose-700 dark:text-rose-400",
};

export const ACCOUNT_TYPE_DOT: Record<AccountType, string> = {
  Asset: "bg-sky-500",
  Liability: "bg-amber-500",
  Equity: "bg-violet-500",
  Income: "bg-fp-primary",
  Expense: "bg-rose-500",
};

export const VOUCHER_STATUS_DOT: Record<VoucherStatus, string> = {
  Draft: "bg-slate-400",
  Posted: "bg-fp-primary",
  Reversed: "bg-rose-500",
};

export const VOUCHER_STATUS_TONE: Record<VoucherStatus, string> = {
  Draft: "text-slate-600 dark:text-slate-400",
  Posted: "text-fp-primary-dark dark:text-teal-400",
  Reversed: "text-rose-700 dark:text-rose-400",
};

/** "CreditNote" → "Credit Note". The API sends PascalCase enum names. */
export function voucherTypeLabel(t: VoucherType | string): string {
  return String(t).replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function drCrLabel(d: DrCr): string {
  return d === "DR" ? "Dr" : "Cr";
}
