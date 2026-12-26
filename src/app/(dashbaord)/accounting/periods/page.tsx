"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarRange, Loader2, Lock, LockOpen, Plus, RefreshCw, X } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import DatePicker from "@/app/components/ui/DatePicker";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import { useNavigation } from "@/context/NavigationContext";
import type { FinancialPeriodDto } from "@/types/accounting";
import { formatDateOnly } from "@/utils/accounting";

const FY_PATTERN = /^\d{4}-\d{2}$/;

/** "2026-27" → 1 Apr 2026 / 31 Mar 2027, the Indian financial year the server also assumes. */
function defaultDatesFor(fy: string): { startDate: string; endDate: string } | null {
  if (!FY_PATTERN.test(fy)) return null;
  const start = Number(fy.slice(0, 4));
  return { startDate: `${start}-04-01`, endDate: `${start + 1}-03-31` };
}

function PeriodsContent() {
  const { hasPermission } = useNavigation();
  const canCreate = hasPermission("accounting.periods.create");
  const canEdit = hasPermission("accounting.periods.edit");

  const [rows, setRows] = useState<FinancialPeriodDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fyLabel, setFyLabel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await accountingService.getPeriods());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the financial years.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    const now = new Date();
    // Before April the current FY still belongs to last calendar year.
    const startYear = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    const fy = `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
    const d = defaultDatesFor(fy)!;
    setFyLabel(fy);
    setStartDate(d.startDate);
    setEndDate(d.endDate);
    setShowForm(true);
  };

  const onFyChange = (value: string) => {
    setFyLabel(value);
    const d = defaultDatesFor(value);
    if (d) {
      setStartDate(d.startDate);
      setEndDate(d.endDate);
    }
  };

  const save = async () => {
    if (!FY_PATTERN.test(fyLabel)) {
      await sweetAlert.error({
        title: "Check the year label",
        message: 'It must look like "2026-27" — four digits, a hyphen, then two digits.',
      });
      return;
    }
    if (startDate && endDate && startDate >= endDate) {
      await sweetAlert.error({ title: "Check the dates", message: "The start date must fall before the end date." });
      return;
    }
    setSaving(true);
    try {
      await accountingService.createPeriod({ fyLabel, startDate: startDate || null, endDate: endDate || null });
      toast.success(`Financial year ${fyLabel} created.`);
      setShowForm(false);
      await load();
    } catch (e) {
      await sweetAlert.error({
        title: "Could not create the financial year",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (p: FinancialPeriodDto) => {
    const closing = p.status === "Open";
    const ok = await sweetAlert.confirm({
      title: closing ? `Close ${p.fyLabel}?` : `Reopen ${p.fyLabel}?`,
      message: closing
        ? "While a year is closed, no voucher can be posted with a date inside it. You can reopen it later."
        : "Reopening lets vouchers be posted into this year again.",
      confirmText: closing ? "Close year" : "Reopen year",
      danger: closing,
    });
    if (!ok) return;
    setBusyId(p.id);
    try {
      if (closing) await accountingService.closePeriod(p.id);
      else await accountingService.reopenPeriod(p.id);
      toast.success(closing ? `${p.fyLabel} closed.` : `${p.fyLabel} reopened.`);
      await load();
    } catch (e) {
      await sweetAlert.error({
        title: closing ? "Could not close the year" : "Could not reopen the year",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const columns: DataTableColumn<FinancialPeriodDto>[] = [
    { key: "fyLabel", header: "Financial year", width: "w-36", cellClassName: "font-semibold" },
    { key: "startDate", header: "From", width: "w-36", render: (r) => formatDateOnly(r.startDate) },
    { key: "endDate", header: "To", width: "w-36", render: (r) => formatDateOnly(r.endDate) },
    {
      key: "status",
      header: "Status",
      width: "w-32",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            r.status === "Open" ? "text-fp-primary-dark dark:text-teal-400" : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${r.status === "Open" ? "bg-fp-primary" : "bg-slate-400"}`} />
          <span>{r.status}</span>
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      width: "w-32",
      render: (r) =>
        canEdit ? (
          <button
            onClick={() => void toggleStatus(r)}
            disabled={busyId === r.id}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-fp-border-light dark:border-slate-800 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 disabled:opacity-50 transition"
          >
            {busyId === r.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : r.status === "Open" ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <LockOpen className="w-3.5 h-3.5" />
            )}
            {r.status === "Open" ? "Close" : "Reopen"}
          </button>
        ) : null,
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-fp-primary" />
            Financial Years
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Every voucher lands in a year. Closing one freezes its postings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {canCreate && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              New year
            </button>
          )}
        </div>
      </header>

      <div className="overflow-x-auto">
        <DataTable<FinancialPeriodDto>
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyIcon={<CalendarRange className="w-7 h-7" />}
          emptyTitle="No financial year yet"
          emptyMessage="Create one before posting any voucher — a voucher must fall inside an open year."
          title={<span className="font-semibold">{rows.length} years</span>}
        />
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-fp-border-light dark:border-slate-800">
              <h2 className="font-bold text-fp-text-primary dark:text-white">New financial year</h2>
              <button onClick={() => setShowForm(false)} className="p-1 rounded-lg text-fp-text-secondary hover:bg-fp-background dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1.5">Year label</label>
                <input
                  value={fyLabel}
                  onChange={(e) => onFyChange(e.target.value)}
                  placeholder="2026-27"
                  className="w-full h-10 px-3 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
                />
                <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-1">
                  Dates default to 1 April – 31 March. Change them below if your year runs differently.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DatePicker value={startDate} onChange={setStartDate} label="Starts" />
                <DatePicker value={endDate} onChange={setEndDate} label="Ends" minDate={startDate || undefined} />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-fp-border-light dark:border-slate-800">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-background dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Create year
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PeriodsPage() {
  return (
    <PagePermissionGuard permission="accounting.periods.view" moduleName="Financial Years">
      <PeriodsContent />
    </PagePermissionGuard>
  );
}
