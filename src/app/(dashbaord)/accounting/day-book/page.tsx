"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, RefreshCw } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import DatePicker from "@/app/components/ui/DatePicker";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import type { DayBookEntryDto } from "@/types/accounting";
import { amount, formatDateOnly, startOfMonth, today, voucherTypeLabel } from "@/utils/accounting";

function DayBookContent() {
  const [from, setFrom] = useState<string>(startOfMonth());
  const [to, setTo] = useState<string>(today());
  const [rows, setRows] = useState<DayBookEntryDto[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (f: string, t: string) => {
    if (f > t) {
      toast.error("The From date cannot be after the To date.");
      return;
    }
    setLoading(true);
    try {
      setRows(await accountingService.getDayBook(f, t));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the day book.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(from, to);
  }, [from, to, load]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => {
          if (r.drCr === "DR") acc.dr += r.amount;
          else acc.cr += r.amount;
          return acc;
        },
        { dr: 0, cr: 0 },
      ),
    [rows],
  );

  const columns: DataTableColumn<DayBookEntryDto>[] = [
    { key: "date", header: "Date", width: "w-28", render: (r) => formatDateOnly(r.date) },
    {
      key: "voucherNo",
      header: "Voucher",
      width: "min-w-[160px]",
      render: (r) => (
        <div className="min-w-0">
          <p className="font-mono text-xs truncate">{r.voucherNo}</p>
          <p className="text-[11px] text-fp-text-secondary dark:text-slate-400">{voucherTypeLabel(r.voucherType)}</p>
        </div>
      ),
    },
    {
      key: "account",
      header: "Account",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate">{r.accountName}</p>
          <p className="font-mono text-[11px] text-fp-text-secondary dark:text-slate-400">{r.accountCode}</p>
        </div>
      ),
    },
    {
      key: "narration",
      header: "Narration",
      cellClassName: "text-xs text-fp-text-secondary dark:text-slate-400",
      render: (r) => <span className="line-clamp-2">{r.narration || "—"}</span>,
    },
    {
      key: "dr",
      header: "Debit",
      align: "right",
      width: "w-32",
      cellClassName: "tabular-nums",
      render: (r) => (r.drCr === "DR" ? amount(r.amount) : ""),
    },
    {
      key: "cr",
      header: "Credit",
      align: "right",
      width: "w-32",
      cellClassName: "tabular-nums",
      render: (r) => (r.drCr === "CR" ? amount(r.amount) : ""),
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-fp-primary" />
            Day Book
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Every posted line, in date order, across all accounts.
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

      <div className="overflow-x-auto">
        <DataTable<DayBookEntryDto>
          columns={columns}
          data={rows}
          rowKey={(r, i) => `${r.voucherId}-${i}`}
          loading={loading}
          emptyIcon={<BookOpen className="w-7 h-7" />}
          emptyTitle="Nothing posted in this range"
          emptyMessage="Widen the dates, or post a voucher first."
          title={<span className="font-semibold">{rows.length} lines</span>}
          headerRight={
            <span className="text-xs text-fp-text-secondary dark:text-slate-400">
              {formatDateOnly(from)} – {formatDateOnly(to)}
            </span>
          }
          maxHeight="70vh"
          stickyHeader
          footer={
            rows.length > 0 ? (
              <div className="flex items-center justify-end gap-6 px-4 py-3 text-xs sm:text-sm font-bold text-fp-text-primary dark:text-white">
                <span className="text-fp-text-secondary dark:text-slate-400 font-semibold">Total</span>
                <span className="tabular-nums w-32 text-right">{amount(totals.dr)}</span>
                <span className="tabular-nums w-32 text-right">{amount(totals.cr)}</span>
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}

export default function DayBookPage() {
  return (
    <PagePermissionGuard permission="accounting.reports.view" moduleName="Day Book">
      <DayBookContent />
    </PagePermissionGuard>
  );
}
