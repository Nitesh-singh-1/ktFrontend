"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, RefreshCw } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import DatePicker from "@/app/components/ui/DatePicker";
import CustomSelect from "@/app/components/ui/CustomSelect";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import type { AccountDto, AccountLedgerDto, LedgerLineDto } from "@/types/accounting";
import { amount, formatDateOnly, startOfMonth, today, voucherTypeLabel } from "@/utils/accounting";

function LedgerContent() {
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [accountId, setAccountId] = useState<number | "">("");
  const [from, setFrom] = useState<string>(startOfMonth());
  const [to, setTo] = useState<string>(today());
  const [data, setData] = useState<AccountLedgerDto | null>(null);
  const [loading, setLoading] = useState(false);

  // Only postable accounts belong here: a group account is a heading, it carries no lines.
  useEffect(() => {
    (async () => {
      try {
        const all = await accountingService.getAccounts();
        setAccounts(all.filter((a) => !a.isGroup));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not load the account list.");
      }
    })();
  }, []);

  const load = useCallback(async (id: number, f: string, t: string) => {
    setLoading(true);
    try {
      setData(await accountingService.getLedger(id, f, t));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the ledger.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (accountId === "") return;
    void load(Number(accountId), from, to);
  }, [accountId, from, to, load]);

  const columns: DataTableColumn<LedgerLineDto>[] = [
    { key: "date", header: "Date", width: "w-28", render: (r) => formatDateOnly(r.date) },
    {
      key: "voucherNo",
      header: "Voucher",
      width: "min-w-[150px]",
      render: (r) => (
        <div className="min-w-0">
          <p className="font-mono text-xs truncate">{r.voucherNo}</p>
          <p className="text-[11px] text-fp-text-secondary dark:text-slate-400">{voucherTypeLabel(r.voucherType)}</p>
        </div>
      ),
    },
    {
      key: "narration",
      header: "Narration",
      cellClassName: "text-xs text-fp-text-secondary dark:text-slate-400",
      render: (r) => <span className="line-clamp-2">{r.narration || "—"}</span>,
    },
    { key: "dr", header: "Debit", align: "right", width: "w-32", cellClassName: "tabular-nums", render: (r) => amount(r.dr, { blankZero: true }) },
    { key: "cr", header: "Credit", align: "right", width: "w-32", cellClassName: "tabular-nums", render: (r) => amount(r.cr, { blankZero: true }) },
    {
      key: "runningBalance",
      header: "Balance",
      align: "right",
      width: "w-36",
      cellClassName: "tabular-nums font-semibold",
      // The sign carries the side, so it is spelled out rather than left as a minus.
      render: (r) => (
        <span>
          {amount(Math.abs(r.runningBalance))}{" "}
          <span className="text-[11px] font-normal text-fp-text-secondary dark:text-slate-400">
            {r.runningBalance < 0 ? "Cr" : "Dr"}
          </span>
        </span>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-fp-primary" />
            Account Ledger
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Every movement on one account, with a running balance.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-full sm:w-80">
            <CustomSelect
              label="Account"
              value={accountId}
              onChange={(v) => setAccountId(v === "" ? "" : Number(v))}
              searchable
              size="sm"
              placeholder="Choose an account"
              options={accounts.map((a) => ({ value: a.id, label: `${a.code} · ${a.name}`, description: a.accountType }))}
            />
          </div>
          <DatePicker value={from} onChange={setFrom} label="From" size="sm" maxDate={to} />
          <DatePicker value={to} onChange={setTo} label="To" size="sm" minDate={from} />
          <button
            disabled={accountId === ""}
            onClick={() => accountId !== "" && void load(Number(accountId), from, to)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </header>

      {accountId === "" ? (
        <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <FileText className="w-7 h-7 mx-auto text-fp-text-muted" />
          <p className="mt-3 text-sm font-semibold text-fp-text-primary dark:text-white">Choose an account</p>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Pick one above to see its opening balance, movements and closing balance.
          </p>
        </div>
      ) : (
        <>
          {data && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Opening balance</p>
                <p className="text-lg font-bold text-fp-text-primary dark:text-white tabular-nums mt-1">
                  {amount(data.openingDr || data.openingCr)}{" "}
                  <span className="text-xs font-medium text-fp-text-secondary dark:text-slate-400">
                    {data.openingCr > 0 ? "Cr" : "Dr"}
                  </span>
                </p>
              </div>
              <div className="rounded-2xl border border-fp-border dark:border-slate-800 bg-fp-primary-soft dark:bg-slate-900 p-4">
                <p className="text-xs font-semibold text-fp-primary-dark dark:text-teal-300">Closing balance</p>
                <p className="text-lg font-bold text-fp-text-primary dark:text-white tabular-nums mt-1">
                  {amount(data.closingDr || data.closingCr)}{" "}
                  <span className="text-xs font-medium text-fp-text-secondary dark:text-slate-400">
                    {data.closingCr > 0 ? "Cr" : "Dr"}
                  </span>
                </p>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <DataTable<LedgerLineDto>
              columns={columns}
              data={data?.lines ?? []}
              rowKey={(_, i) => i}
              loading={loading}
              emptyIcon={<FileText className="w-7 h-7" />}
              emptyTitle="No movement in this range"
              emptyMessage="This account was not touched between these dates."
              title={
                <span className="font-semibold">
                  {data ? `${data.accountCode} · ${data.accountName}` : "Ledger"}
                </span>
              }
              headerRight={
                <span className="text-xs text-fp-text-secondary dark:text-slate-400">
                  {formatDateOnly(from)} – {formatDateOnly(to)}
                </span>
              }
              maxHeight="70vh"
              stickyHeader
            />
          </div>
        </>
      )}
    </div>
  );
}

export default function LedgerPage() {
  return (
    <PagePermissionGuard permission="accounting.reports.view" moduleName="Account Ledger">
      <LedgerContent />
    </PagePermissionGuard>
  );
}
