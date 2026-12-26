"use client";

import React from "react";
import { CalendarClock, CreditCard, Crown, RefreshCcw } from "lucide-react";
import { SubscriptionStatus } from "@/types/billing";
import { formatCurrency, formatDate } from "@/utils/configFormatter";

// TASK-008 — read-only summary of the tenant's current subscription. Purely
// presentational; all data comes from useSubscription() via the page.
function statusDot(status: string): { label: string; cls: string; dot: string } {
  const s = (status || "").toLowerCase();
  // A trial is live but unpaid, so it reads as amber rather than as a healthy paid plan.
  if (s === "trial" || s === "trialing")
    return { label: "Free trial", cls: "text-[#B45309] dark:text-amber-400", dot: "bg-[#F4A261]" };
  if (s === "active")
    return { label: status, cls: "text-[#25776F] dark:text-teal-400", dot: "bg-[#2F8E86]" };
  if (s === "expired" || s === "suspended")
    return { label: status, cls: "text-[#D95C5C]", dot: "bg-[#D95C5C]" };
  return { label: status || "None", cls: "text-[#94A3B8] dark:text-slate-400", dot: "bg-[#94A3B8]" };
}

function daysLeft(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  return Number.isFinite(ms) ? Math.ceil(ms / 86_400_000) : null;
}

export function SubscriptionSummaryCard({ sub }: { sub: SubscriptionStatus | null }) {
  const st = statusDot(sub?.status || "None");
  const left = daysLeft(sub?.expiresAt ?? null);
  const onTrial = ["trial", "trialing"].includes((sub?.status || "").toLowerCase());
  // A 14-day trial would never trip a 7-day warning, so a trial counts down from day one.
  const expiringSoon = left !== null && left >= 0 && (onTrial || left <= 7);
  const expired = left !== null && left < 0;

  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-[#E5EAEB] dark:border-slate-800 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#2F8E86] flex items-center justify-center shadow-xs text-white shrink-0">
            <Crown className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-[#111827] dark:text-white tracking-tight truncate">
                {sub?.planName || "No active plan"}
              </h2>
              {sub?.planTier && (
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-[#E7F1F2] text-[#25776F] border border-[#D9E2E3] rounded-md dark:bg-slate-800 dark:text-teal-300 dark:border-slate-700">
                  {sub.planTier}
                </span>
              )}
            </div>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium mt-1 ${st.cls}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`} />
              <span>{st.label}</span>
            </span>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <div className="text-2xl font-bold text-[#111827] dark:text-white">
            {sub && sub.monthlyPrice > 0 ? formatCurrency(sub.monthlyPrice) : "—"}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-400">per month</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-[#E5EAEB] dark:border-slate-800">
        <div className="flex items-start gap-2.5">
          <CalendarClock className="w-4 h-4 text-[#2F8E86] mt-0.5 shrink-0" />
          <div>
            <div className="text-[11px] uppercase font-bold text-[#64748B] dark:text-slate-400 tracking-wide">
              {expired ? "Expired on" : "Renews / expires"}
            </div>
            <div className="text-sm font-semibold text-[#111827] dark:text-white">
              {sub?.expiresAt ? formatDate(sub.expiresAt) : "—"}
            </div>
            {left !== null && (
              <div
                className={`text-[11px] font-medium mt-0.5 ${
                  expired ? "text-[#D95C5C]" : expiringSoon ? "text-[#B45309]" : "text-[#64748B] dark:text-slate-400"
                }`}
              >
                {expired ? `${Math.abs(left)} day(s) ago` : `${left} day(s) left`}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <CreditCard className="w-4 h-4 text-[#2F8E86] mt-0.5 shrink-0" />
          <div>
            <div className="text-[11px] uppercase font-bold text-[#64748B] dark:text-slate-400 tracking-wide">
              Last payment
            </div>
            <div className="text-sm font-semibold text-[#111827] dark:text-white">
              {sub?.lastPaymentAt ? formatDate(sub.lastPaymentAt) : "No payments yet"}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <RefreshCcw className="w-4 h-4 text-[#2F8E86] mt-0.5 shrink-0" />
          <div>
            <div className="text-[11px] uppercase font-bold text-[#64748B] dark:text-slate-400 tracking-wide">
              Auto-renew
            </div>
            <div className="text-sm font-semibold text-[#111827] dark:text-white">
              {sub?.isAutoRenew ? "On" : "Off — renew manually each cycle"}
            </div>
          </div>
        </div>
      </div>

      {(expiringSoon || expired) && (
        <div className="mt-5 p-3 rounded-xl bg-[#FFF7ED] dark:bg-amber-950/30 border border-[#F4A261]/40 text-[#7C2D12] dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
          <CalendarClock className="w-4 h-4 shrink-0" />
          <span>
            {expired
              ? (onTrial
                  ? "Your free trial has ended. Choose a plan below to keep your account in good standing."
                  : "Your subscription lapsed on the date above. Renew below to bring it back into good standing.")
              : (onTrial
                  ? `You are on a free trial${left === null ? "" : ` with ${left} day${left === 1 ? "" : "s"} left`}. Choose a plan below whenever you are ready — paying now adds a month on top of the days you have left.`
                  : "Your subscription expires soon. Renew below to avoid any interruption.")}
          </span>
        </div>
      )}
    </div>
  );
}

export default SubscriptionSummaryCard;
