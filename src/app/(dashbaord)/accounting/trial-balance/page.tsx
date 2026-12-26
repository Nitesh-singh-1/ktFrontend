"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Scale, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import DatePicker from "@/app/components/ui/DatePicker";
import { accountingService } from "services/accountingService";
import type { TrialBalanceDto, TrialBalanceRowDto } from "@/types/accounting";
import { ACCOUNT_TYPE_DOT, ACCOUNT_TYPE_TONE, amount, formatDateOnly, today } from "@/utils/accounting";
import { toast } from "@/context/ToastContext";

function TrialBalanceContent() {
  const [asOf, setAsOf] = useState<string>(today());
  const [data, setData] = useState<TrialBalanceDto | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (date: string) => {
      setLoading(true);
      try {
        setData(await accountingService.getTrialBalance(date));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not load the trial balance.");
        setData(null);
      } finally {
        setLoading(false);
      }
  }, []);

  useEffect(() => {
    void load(asOf);
  }, [asOf, load]);

  const columns: DataTableColumn<TrialBalanceRowDto>[] = [
    { key: "code", header: "Code", width: "w-28", cellClassName: "font-mono text-xs" },
    {
      key: "name",
      header: "Account",
      render: (r) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ACCOUNT_TYPE_DOT[r.accountType]}`} />
          <span className="truncate">{r.name}</span>
        </div>
      ),
    },
    {
      key: "accountType",
      header: "Type",
      width: "w-28",
      render: (r) => <span className={`text-xs font-medium ${ACCOUNT_TYPE_TONE[r.accountType]}`}>{r.accountType}</span>,
    },
    {
      key: "debit",
      header: "Debit",
      align: "right",
      width: "w-36",
      cellClassName: "tabular-nums",
      render: (r) => amount(r.debit, { blankZero: true }),
    },
    {
      key: "credit",
      header: "Credit",
      align: "right",
      width: "w-36",
      cellClassName: "tabular-nums",
      render: (r) => amount(r.credit, { blankZero: true }),
    },
  ];

  const balanced = data?.balanced ?? true;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-fp-primary" />
            Trial Balance
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Closing debit and credit on every ledger as at a chosen date.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <DatePicker value={asOf} onChange={setAsOf} label="As at" size="sm" />
          <button
            onClick={() => void load(asOf)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </header>

      {/* The one fact that matters on this page: does it balance. */}
      {data && (
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 ${
            balanced
              ? "border-fp-border dark:border-slate-800 bg-fp-primary-soft dark:bg-slate-900"
              : "border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10"
          }`}
        >
          {balanced ? (
            <CheckCircle2 className="w-5 h-5 text-fp-primary shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="text-xs sm:text-sm">
            <p className={`font-semibold ${balanced ? "text-fp-primary-dark dark:text-teal-300" : "text-rose-700 dark:text-rose-300"}`}>
              {balanced ? "Balanced" : "Out of balance"}
            </p>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">
              Debit <strong className="tabular-nums">{amount(data.totalDebit)}</strong> · Credit{" "}
              <strong className="tabular-nums">{amount(data.totalCredit)}</strong>
              {!balanced && (
                <>
                  {" "}
                  · difference{" "}
                  <strong className="tabular-nums">{amount(Math.abs(data.totalDebit - data.totalCredit))}</strong>
                </>
              )}{" "}
              as at {formatDateOnly(data.asOf)}
            </p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <DataTable<TrialBalanceRowDto>
          columns={columns}
          data={data?.rows ?? []}
          rowKey={(r) => r.accountId}
          loading={loading}
          emptyIcon={<Scale className="w-7 h-7" />}
          emptyTitle="Nothing posted yet"
          emptyMessage="No ledger carries a balance as at this date."
          title={<span className="font-semibold">{data?.rows.length ?? 0} accounts</span>}
          footer={
            data && data.rows.length > 0 ? (
              <div className="flex items-center justify-end gap-6 px-4 py-3 text-xs sm:text-sm font-bold text-fp-text-primary dark:text-white">
                <span className="text-fp-text-secondary dark:text-slate-400 font-semibold">Total</span>
                <span className="tabular-nums w-36 text-right">{amount(data.totalDebit)}</span>
                <span className="tabular-nums w-36 text-right">{amount(data.totalCredit)}</span>
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}

export default function TrialBalancePage() {
  return (
    <PagePermissionGuard permission="accounting.reports.view" moduleName="Trial Balance">
      <TrialBalanceContent />
    </PagePermissionGuard>
  );
}
