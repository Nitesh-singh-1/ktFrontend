"use client";

// TASK-034 — Dashboard "set up a registration" banner.
// Mounted inside the dashboard home page, above the KPI tiles.

import React, { useState } from "react";
import Link from "next/link";
import { ShieldAlert, X, ArrowRight } from "lucide-react";
import { useNeedsGstSetup } from "@/hooks/useNeedsGstSetup";

const DISMISS_KEY = "gst-setup-banner-dismissed";

export default function GstSetupBanner() {
  const { needsSetup, reason, principalId, loading } = useNeedsGstSetup();
  // Lazy init reads sessionStorage once on mount — avoids a cascading render
  // from setState-in-effect (react-hooks/set-state-in-effect lint rule).
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  if (loading || !needsSetup || dismissed) return null;

  const href =
    reason === "no-registration"
      ? "/settings/gst-registrations"
      : principalId
      ? `/settings/gst-registrations/${principalId}`
      : "/settings/gst-registrations";

  const title =
    reason === "no-registration"
      ? "Add your first GST Registration"
      : reason === "placeholder-state"
      ? "Finish GST setup for your principal registration"
      : "Your principal registration needs a GST profile";

  const body =
    reason === "no-registration"
      ? "You have not set up any GST registration yet. Bilty tax calculations need at least one — start with your principal (head office)."
      : reason === "placeholder-state"
      ? "Your principal registration is still using the placeholder state code '00'. Pick your actual state and GSTIN to resume accurate tax calculation."
      : "Write a versioned profile (GSTIN, GTA tax scheme) for your principal to resume accurate tax calculation.";

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setDismissed(true);
  };

  return (
    <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3 shadow-xs">
      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 flex items-center justify-center shrink-0">
        <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-bold text-amber-800 dark:text-amber-200">{title}</div>
        <div className="text-xs text-amber-800/90 dark:text-amber-100/80 mt-1">{body}</div>
        <div className="mt-3 flex items-center gap-2">
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold rounded-xl shadow-xs cursor-pointer"
          >
            <span>{reason === "no-registration" ? "Add registration" : "Finish setup"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={handleDismiss}
            className="px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:bg-amber-950/40 rounded-xl cursor-pointer"
          >
            Dismiss for this session
          </button>
        </div>
      </div>
      <button
        onClick={handleDismiss}
        className="text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:text-amber-300 p-1 rounded cursor-pointer"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
