"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, Loader2, RefreshCw, XCircle } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import DatePicker from "@/app/components/ui/DatePicker";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import type { ReconciliationReportDto } from "@/types/accounting";
import { amount, startOfMonth, today } from "@/utils/accounting";

function ReconciliationContent() {
  const [from, setFrom] = useState(startOfMonth());
  const [to, setTo] = useState(today());
  const [data, setData] = useState<ReconciliationReportDto | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (f: string, t: string) => {
    setLoading(true);
    try {
      setData(await accountingService.getReconciliation({ from: f, to: t }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not run the reconciliation.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(from, to);
  }, [from, to, load]);

  const allOk = (data?.checks ?? []).every((c) => c.ok);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-fp-primary" />
            Reconciliation
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Compares the operational records against what the ledger actually holds.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <DatePicker value={from} onChange={setFrom} label="From" size="sm" maxDate={to} />
          <DatePicker value={to} onChange={setTo} label="To" size="sm" minDate={from} />
          <button
            onClick={() => void load(from, to)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </header>

      {loading ? (
        <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 p-10 flex items-center justify-center gap-2 text-sm text-fp-text-secondary dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Running the checks…
        </div>
      ) : !data ? null : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                Pending
              </p>
              <p className="text-2xl font-bold text-fp-text-primary dark:text-white tabular-nums mt-1">{data.pendingCount}</p>
              <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">waiting to post</p>
            </div>
            <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Deferred
              </p>
              <p className="text-2xl font-bold text-fp-text-primary dark:text-white tabular-nums mt-1">{data.deferredCount}</p>
              <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">held back for now</p>
            </div>
            <div
              className={`rounded-2xl border p-4 ${
                data.failedCount > 0
                  ? "border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10"
                  : "border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900"
              }`}
            >
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400 flex items-center gap-1.5">
                <XCircle className={`w-3.5 h-3.5 ${data.failedCount > 0 ? "text-rose-500" : "text-slate-400"}`} />
                Failed
              </p>
              <p className="text-2xl font-bold text-fp-text-primary dark:text-white tabular-nums mt-1">{data.failedCount}</p>
              <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">
                {data.failedCount > 0 ? "retry from Auto-posting" : "nothing failed"}
              </p>
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              allOk
                ? "border-fp-border dark:border-slate-800 bg-fp-primary-soft dark:bg-slate-900"
                : "border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10"
            }`}
          >
            {allOk ? (
              <CheckCircle2 className="w-5 h-5 text-fp-primary shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs sm:text-sm">
              <p className={`font-semibold ${allOk ? "text-fp-primary-dark dark:text-teal-300" : "text-rose-700 dark:text-rose-300"}`}>
                {allOk ? "Operations and ledger agree" : "Some figures do not agree"}
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                {data.checks.length} check{data.checks.length === 1 ? "" : "s"} run over this date range.
                {!allOk && " A difference usually means a document failed to post — check the queue."}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-fp-background dark:bg-slate-800/60 text-xs text-fp-text-secondary dark:text-slate-400">
                  <tr>
                    <th className="text-left font-semibold px-4 py-2.5">Check</th>
                    <th className="text-right font-semibold px-4 py-2.5 w-36">Operations</th>
                    <th className="text-right font-semibold px-4 py-2.5 w-36">Ledger</th>
                    <th className="text-right font-semibold px-4 py-2.5 w-36">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {data.checks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-fp-text-secondary dark:text-slate-400">
                        No checks apply to this date range.
                      </td>
                    </tr>
                  ) : (
                    data.checks.map((c) => (
                      <tr key={c.name} className="border-b border-fp-primary-wash dark:border-slate-800/60 last:border-0">
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.ok ? "bg-fp-primary" : "bg-rose-500"}`} />
                            <span className="text-slate-700 dark:text-slate-300">{c.name}</span>
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{amount(c.expected)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{amount(c.actual)}</td>
                        <td
                          className={`px-4 py-2.5 text-right tabular-nums font-semibold ${
                            c.ok ? "text-fp-text-secondary dark:text-slate-400" : "text-rose-700 dark:text-rose-400"
                          }`}
                        >
                          {amount(c.difference)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function ReconciliationPage() {
  return (
    <PagePermissionGuard permission="accounting.reports.view" moduleName="Reconciliation">
      <ReconciliationContent />
    </PagePermissionGuard>
  );
}
