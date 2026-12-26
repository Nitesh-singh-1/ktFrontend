"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

// Scoped error boundary for the dashboard segment — the sidebar/navbar (dashboard layout) stays
// mounted while this replaces just the page content.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Dashboard page error:", error);
  }, [error]);

  return (
    <div className="flex items-center justify-center py-16">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-center justify-center text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-fp-text-primary dark:text-white">This page hit an error</h2>
          <p className="text-sm text-fp-text-secondary dark:text-slate-400">
            Something went wrong loading this section. You can retry, or go back to the dashboard.
          </p>
          {error?.digest && <p className="text-[11px] text-fp-text-muted font-mono">Ref: {error.digest}</p>}
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-sm transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 text-fp-primary-dark dark:text-teal-300 font-bold rounded-xl text-sm transition cursor-pointer"
          >
            <Home className="w-4 h-4" /> Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
