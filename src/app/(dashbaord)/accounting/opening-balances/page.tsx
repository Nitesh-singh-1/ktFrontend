"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Save, Scale3d } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import CustomSelect from "@/app/components/ui/CustomSelect";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import { useNavigation } from "@/context/NavigationContext";
import type { AccountDto, DrCr, FinancialPeriodDto, OpeningBalanceLineInput } from "@/types/accounting";
import { ACCOUNT_TYPE_DOT, amount, isBalanced } from "@/utils/accounting";

/** One editable row. The amount stays a string while typing so a half-typed "12." survives. */
interface Row {
  accountId: number;
  code: string;
  name: string;
  accountType: AccountDto["accountType"];
  drCr: DrCr;
  value: string;
}

function parseAmount(v: string): number {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function OpeningBalancesContent() {
  const { hasPermission } = useNavigation();
  const canEdit = hasPermission("accounting.accounts.edit");

  const [periods, setPeriods] = useState<FinancialPeriodDto[]>([]);
  const [periodId, setPeriodId] = useState<number | "">("");
  const [periodStatus, setPeriodStatus] = useState<string>("Open");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const ps = await accountingService.getPeriods();
        setPeriods(ps);
        const open = ps.find((p) => p.status === "Open") ?? ps[0];
        if (open) setPeriodId(open.id);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not load the financial years.");
      }
    })();
  }, []);

  const load = useCallback(async (pid: number) => {
    setLoading(true);
    try {
      // Every postable account must be listed, not only those that already carry a figure —
      // otherwise there is no way to add the first opening balance for an account.
      const [accounts, set] = await Promise.all([
        accountingService.getAccounts(),
        accountingService.getOpeningBalances(pid),
      ]);
      const existing = new Map(set.rows.map((r) => [r.accountId, r]));
      setPeriodStatus(set.periodStatus);
      setRows(
        accounts
          .filter((a) => !a.isGroup && a.isActive)
          .map((a) => {
            const hit = existing.get(a.id);
            return {
              accountId: a.id,
              code: a.code,
              name: a.name,
              accountType: a.accountType,
              drCr: hit?.drCr ?? a.nature,
              value: hit && hit.amount > 0 ? String(hit.amount) : "",
            };
          }),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the opening balances.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (periodId === "") return;
    void load(Number(periodId));
  }, [periodId, load]);

  const totals = useMemo(() => {
    let dr = 0;
    let cr = 0;
    for (const r of rows) {
      const n = parseAmount(r.value);
      if (n === 0) continue;
      if (r.drCr === "DR") dr += n;
      else cr += n;
    }
    return { dr, cr, balanced: isBalanced(dr, cr) };
  }, [rows]);

  const filled = rows.filter((r) => parseAmount(r.value) > 0).length;
  const locked = periodStatus === "Closed" || !canEdit;

  const setRow = (accountId: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.accountId === accountId ? { ...r, ...patch } : r)));

  const save = async () => {
    if (periodId === "") return;
    if (!totals.balanced) {
      await sweetAlert.error({
        title: "Opening balances do not balance",
        message: `Debit ${amount(totals.dr)} against credit ${amount(totals.cr)}. The two sides must match before this can be saved.`,
      });
      return;
    }
    const lines: OpeningBalanceLineInput[] = rows
      .map((r) => ({ accountId: r.accountId, drCr: r.drCr, amount: parseAmount(r.value) }))
      .filter((l) => l.amount > 0);

    const ok = await sweetAlert.confirm({
      title: "Replace the opening balances?",
      message: `This replaces every opening figure for this year with the ${lines.length} line${
        lines.length === 1 ? "" : "s"
      } entered here. Anything left blank is cleared.`,
      confirmText: "Save balances",
    });
    if (!ok) return;

    setSaving(true);
    try {
      await accountingService.setOpeningBalances({ periodId: Number(periodId), lines });
      toast.success("Opening balances saved.");
      await load(Number(periodId));
    } catch (e) {
      await sweetAlert.error({
        title: "Could not save the opening balances",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <Scale3d className="w-5 h-5 text-fp-primary" />
            Opening Balances
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            What each account carried into the year, before any voucher was posted.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-48">
            <CustomSelect
              label="Financial year"
              value={periodId}
              onChange={(v) => setPeriodId(v === "" ? "" : Number(v))}
              size="sm"
              placeholder="Choose a year"
              options={periods.map((p) => ({ value: p.id, label: p.fyLabel, description: p.status }))}
            />
          </div>
          <button
            onClick={() => periodId !== "" && void load(Number(periodId))}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {!locked && (
            <button
              onClick={() => void save()}
              disabled={saving || rows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold disabled:opacity-50 transition"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save balances
            </button>
          )}
        </div>
      </header>

      {periodStatus === "Closed" && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-200">
            This year is closed, so its opening balances are read-only. Reopen it from Financial Years to make changes.
          </p>
        </div>
      )}

      <div
        className={`rounded-2xl border p-4 flex items-start gap-3 ${
          totals.balanced
            ? "border-fp-border dark:border-slate-800 bg-fp-primary-soft dark:bg-slate-900"
            : "border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10"
        }`}
      >
        {totals.balanced ? (
          <CheckCircle2 className="w-5 h-5 text-fp-primary shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        )}
        <div className="text-xs sm:text-sm">
          <p className={`font-semibold ${totals.balanced ? "text-fp-primary-dark dark:text-teal-300" : "text-rose-700 dark:text-rose-300"}`}>
            {totals.balanced ? "Balanced" : `Out by ${amount(Math.abs(totals.dr - totals.cr))}`}
          </p>
          <p className="text-slate-600 dark:text-slate-300 mt-0.5">
            Debit <strong className="tabular-nums">{amount(totals.dr)}</strong> · Credit{" "}
            <strong className="tabular-nums">{amount(totals.cr)}</strong> · {filled} account{filled === 1 ? "" : "s"} with a figure
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-fp-background dark:bg-slate-800/60 text-xs text-fp-text-secondary dark:text-slate-400">
              <tr>
                <th className="text-left font-semibold px-4 py-2.5 w-24">Code</th>
                <th className="text-left font-semibold px-4 py-2.5">Account</th>
                <th className="text-left font-semibold px-4 py-2.5 w-32">Side</th>
                <th className="text-right font-semibold px-4 py-2.5 w-44">Amount</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-fp-text-secondary dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                    Loading accounts…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-fp-text-secondary dark:text-slate-400">
                    No postable accounts yet. Build the chart of accounts first.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.accountId} className="border-b border-fp-primary-wash dark:border-slate-800/60 last:border-0">
                    <td className="px-4 py-2 font-mono text-xs text-fp-text-secondary dark:text-slate-400">{r.code}</td>
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ACCOUNT_TYPE_DOT[r.accountType]}`} />
                        <span className="truncate text-slate-700 dark:text-slate-300">{r.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <select
                        value={r.drCr}
                        disabled={locked}
                        onChange={(e) => setRow(r.accountId, { drCr: e.target.value as DrCr })}
                        className="h-8 px-2 rounded-lg bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-xs text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30 disabled:opacity-60"
                      >
                        <option value="DR">Debit</option>
                        <option value="CR">Credit</option>
                      </select>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        inputMode="decimal"
                        value={r.value}
                        disabled={locked}
                        placeholder="0.00"
                        onChange={(e) => {
                          // Digits and one dot only — a stray letter would silently become NaN.
                          const v = e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
                          setRow(r.accountId, { value: v });
                        }}
                        className="w-36 h-8 px-2 text-right tabular-nums rounded-lg bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30 disabled:opacity-60"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function OpeningBalancesPage() {
  return (
    <PagePermissionGuard permission="accounting.accounts.view" moduleName="Opening Balances">
      <OpeningBalancesContent />
    </PagePermissionGuard>
  );
}
