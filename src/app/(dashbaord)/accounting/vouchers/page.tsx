"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import TablePagination from "@/app/components/ui/TablePagination";
import DatePicker from "@/app/components/ui/DatePicker";
import CustomSelect from "@/app/components/ui/CustomSelect";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import { useNavigation } from "@/context/NavigationContext";
import type { AccountDto, DrCr, VoucherDto, VoucherListItemDto, VoucherType } from "@/types/accounting";
import { VOUCHER_TYPES } from "@/types/accounting";
import {
  amount,
  formatDateOnly,
  isBalanced,
  startOfMonth,
  today,
  voucherTypeLabel,
  VOUCHER_STATUS_DOT,
  VOUCHER_STATUS_TONE,
} from "@/utils/accounting";

interface DraftLine {
  key: number;
  accountId: number | "";
  drCr: DrCr;
  value: string;
  lineNarration: string;
}

let lineSeq = 0;
const newLine = (drCr: DrCr = "DR"): DraftLine => ({
  key: ++lineSeq,
  accountId: "",
  drCr,
  value: "",
  lineNarration: "",
});

function parseAmount(v: string): number {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function VouchersContent() {
  const { hasPermission } = useNavigation();
  const canCreate = hasPermission("accounting.vouchers.create");
  const canReverse = hasPermission("accounting.vouchers.delete");

  const [rows, setRows] = useState<VoucherListItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);

  const [from, setFrom] = useState(startOfMonth());
  const [to, setTo] = useState(today());
  const [type, setType] = useState<VoucherType | "">("");
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({
    voucherType: "Journal" as VoucherType,
    date: today(),
    narration: "",
    lines: [newLine("DR"), newLine("CR")],
  });

  const [detail, setDetail] = useState<VoucherDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await accountingService.getVouchers({
        from,
        to,
        type: type || undefined,
        search: searchTerm || undefined,
        page,
        pageSize,
      });
      setRows(res.items);
      setTotalCount(res.totalCount);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load vouchers.");
      setRows([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [from, to, type, searchTerm, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  // Any filter change invalidates the page number — page 7 of the old result set is meaningless.
  useEffect(() => {
    setPage(1);
  }, [from, to, type, searchTerm, pageSize]);

  useEffect(() => {
    if (!canCreate) return;
    (async () => {
      try {
        const all = await accountingService.getAccounts();
        setAccounts(all.filter((a) => !a.isGroup && a.isActive));
      } catch {
        // The picker simply stays empty; the list itself still works.
      }
    })();
  }, [canCreate]);

  const totals = useMemo(() => {
    let dr = 0;
    let cr = 0;
    for (const l of draft.lines) {
      const n = parseAmount(l.value);
      if (l.drCr === "DR") dr += n;
      else cr += n;
    }
    return { dr, cr, balanced: isBalanced(dr, cr) && dr > 0 };
  }, [draft.lines]);

  const setLine = (key: number, patch: Partial<DraftLine>) =>
    setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) }));

  const openCreate = () => {
    setDraft({ voucherType: "Journal", date: today(), narration: "", lines: [newLine("DR"), newLine("CR")] });
    setShowForm(true);
  };

  const save = async () => {
    const lines = draft.lines
      .filter((l) => l.accountId !== "" && parseAmount(l.value) > 0)
      .map((l) => ({
        accountId: Number(l.accountId),
        drCr: l.drCr,
        amount: parseAmount(l.value),
        lineNarration: l.lineNarration.trim() || null,
      }));

    if (lines.length < 2) {
      await sweetAlert.error({
        title: "At least two lines",
        message: "A voucher needs one account to debit and one to credit, each with an amount.",
      });
      return;
    }
    if (!totals.balanced) {
      await sweetAlert.error({
        title: "Debit and credit do not match",
        message: `Debit ${amount(totals.dr)} against credit ${amount(totals.cr)}. The two sides must be equal.`,
      });
      return;
    }

    setSaving(true);
    try {
      const created = await accountingService.createVoucher({
        voucherType: draft.voucherType,
        date: draft.date,
        narration: draft.narration.trim() || null,
        lines,
      });
      toast.success(`Voucher ${created.voucherNo} posted.`);
      setShowForm(false);
      await load();
    } catch (e) {
      await sweetAlert.error({
        title: "Could not post the voucher",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      setDetail(await accountingService.getVoucher(id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open the voucher.");
    } finally {
      setDetailLoading(false);
    }
  };

  const reverse = async (v: VoucherDto) => {
    const ok = await sweetAlert.confirm({
      title: `Reverse ${v.voucherNo}?`,
      message:
        "Posted entries are never deleted. This writes an equal and opposite voucher, leaving both on the record.",
      confirmText: "Post reversal",
      danger: true,
    });
    if (!ok) return;
    try {
      const rev = await accountingService.reverseVoucher(v.id, {});
      toast.success(`Reversal ${rev.voucherNo} posted.`);
      setDetail(null);
      await load();
    } catch (e) {
      await sweetAlert.error({
        title: "Could not reverse the voucher",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  const columns: DataTableColumn<VoucherListItemDto>[] = [
    { key: "date", header: "Date", width: "w-28", render: (r) => formatDateOnly(r.date) },
    { key: "voucherNo", header: "Number", width: "w-36", cellClassName: "font-mono text-xs" },
    { key: "voucherType", header: "Type", width: "w-28", render: (r) => voucherTypeLabel(r.voucherType) },
    {
      key: "narration",
      header: "Narration",
      cellClassName: "text-xs text-fp-text-secondary dark:text-slate-400",
      render: (r) => <span className="line-clamp-2">{r.narration || "—"}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "w-28",
      render: (r) => (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${VOUCHER_STATUS_TONE[r.status]}`}>
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${VOUCHER_STATUS_DOT[r.status]}`} />
          <span>{r.status}</span>
        </span>
      ),
    },
    { key: "amount", header: "Amount", align: "right", width: "w-32", cellClassName: "tabular-nums font-semibold", render: (r) => amount(r.amount) },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <Receipt className="w-5 h-5 text-fp-primary" />
            Vouchers
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Every journal entry, manual or auto-posted.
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
              New voucher
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-2">
        <DatePicker value={from} onChange={setFrom} label="From" size="sm" maxDate={to} />
        <DatePicker value={to} onChange={setTo} label="To" size="sm" minDate={from} />
        <div className="w-44">
          <CustomSelect
            label="Type"
            value={type}
            onChange={(v) => setType((v || "") as VoucherType | "")}
            size="sm"
            placeholder="All types"
            options={[{ value: "", label: "All types" }, ...VOUCHER_TYPES.map((t) => ({ value: t, label: voucherTypeLabel(t) }))]}
          />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearchTerm(search.trim());
          }}
          className="relative flex-1 min-w-[180px]"
        >
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fp-text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onBlur={() => setSearchTerm(search.trim())}
            placeholder="Search number or narration"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
          />
        </form>
      </div>

      <div className="overflow-x-auto">
        <DataTable<VoucherListItemDto>
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          onRowClick={(r) => void openDetail(r.id)}
          emptyIcon={<Receipt className="w-7 h-7" />}
          emptyTitle="No vouchers in this range"
          emptyMessage="Widen the dates, clear the filters, or post the first voucher."
          title={<span className="font-semibold">{totalCount} vouchers</span>}
          footer={
            <TablePagination
              page={page}
              pageSize={pageSize}
              totalCount={totalCount}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          }
        />
      </div>

      {/* ---------------- create ---------------- */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-fp-border-light dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
              <h2 className="font-bold text-fp-text-primary dark:text-white">New voucher</h2>
              <button onClick={() => setShowForm(false)} className="p-1 rounded-lg text-fp-text-secondary hover:bg-fp-background dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomSelect
                  label="Voucher type"
                  value={draft.voucherType}
                  onChange={(v) => setDraft((d) => ({ ...d, voucherType: v as VoucherType }))}
                  options={VOUCHER_TYPES.map((t) => ({ value: t, label: voucherTypeLabel(t) }))}
                />
                <DatePicker value={draft.date} onChange={(v) => setDraft((d) => ({ ...d, date: v }))} label="Date" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1.5">Narration</label>
                <input
                  value={draft.narration}
                  onChange={(e) => setDraft((d) => ({ ...d, narration: e.target.value }))}
                  placeholder="What this entry is for"
                  className="w-full h-10 px-3 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Lines</p>
                  <button
                    onClick={() => setDraft((d) => ({ ...d, lines: [...d.lines, newLine(totals.dr > totals.cr ? "CR" : "DR")] }))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-fp-primary hover:text-fp-primary-dark"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add line
                  </button>
                </div>

                {draft.lines.map((l) => (
                  <div key={l.key} className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-12 sm:col-span-5">
                      <CustomSelect
                        value={l.accountId}
                        onChange={(v) => setLine(l.key, { accountId: v === "" ? "" : Number(v) })}
                        searchable
                        size="sm"
                        placeholder="Account"
                        options={accounts.map((a) => ({ value: a.id, label: `${a.code} · ${a.name}`, description: a.accountType }))}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <select
                        value={l.drCr}
                        onChange={(e) => setLine(l.key, { drCr: e.target.value as DrCr })}
                        className="w-full h-9 px-2 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-xs text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
                      >
                        <option value="DR">Debit</option>
                        <option value="CR">Credit</option>
                      </select>
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <input
                        inputMode="decimal"
                        value={l.value}
                        placeholder="0.00"
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
                          setLine(l.key, { value: v });
                        }}
                        className="w-full h-9 px-2 text-right tabular-nums rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-2 flex justify-end">
                      <button
                        onClick={() => setDraft((d) => ({ ...d, lines: d.lines.filter((x) => x.key !== l.key) }))}
                        disabled={draft.lines.length <= 2}
                        title={draft.lines.length <= 2 ? "A voucher needs at least two lines" : "Remove line"}
                        className="p-2 rounded-lg text-fp-text-secondary hover:text-rose-600 hover:bg-rose-50 dark:bg-rose-950/30 dark:hover:bg-rose-500/10 disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div
                className={`rounded-xl border p-3 flex items-center gap-2.5 text-xs ${
                  totals.balanced
                    ? "border-fp-border dark:border-slate-800 bg-fp-primary-soft dark:bg-slate-800/60"
                    : "border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10"
                }`}
              >
                {totals.balanced ? (
                  <CheckCircle2 className="w-4 h-4 text-fp-primary shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span className="text-slate-600 dark:text-slate-300">
                  Debit <strong className="tabular-nums">{amount(totals.dr)}</strong> · Credit{" "}
                  <strong className="tabular-nums">{amount(totals.cr)}</strong>
                  {!totals.balanced && totals.dr + totals.cr > 0 && (
                    <> · out by <strong className="tabular-nums">{amount(Math.abs(totals.dr - totals.cr))}</strong></>
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-fp-border-light dark:border-slate-800 sticky bottom-0 bg-white dark:bg-slate-900">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-background dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => void save()}
                disabled={saving || !totals.balanced}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Post voucher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- detail ---------------- */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 shadow-xl max-h-[90vh] overflow-y-auto">
            {detailLoading || !detail ? (
              <div className="p-10 flex items-center justify-center gap-2 text-sm text-fp-text-secondary dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading voucher…
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between px-5 py-4 border-b border-fp-border-light dark:border-slate-800">
                  <div>
                    <h2 className="font-bold text-fp-text-primary dark:text-white font-mono">{detail.voucherNo}</h2>
                    <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
                      {voucherTypeLabel(detail.voucherType)} · {formatDateOnly(detail.date)}
                      {detail.sourceType && <> · auto-posted from {detail.sourceType}</>}
                    </p>
                  </div>
                  <button onClick={() => setDetail(null)} className="p-1 rounded-lg text-fp-text-secondary hover:bg-fp-background dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className={`inline-flex items-center gap-1.5 font-medium ${VOUCHER_STATUS_TONE[detail.status]}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${VOUCHER_STATUS_DOT[detail.status]}`} />
                      {detail.status}
                    </span>
                    {detail.reversalOfId && (
                      <span className="text-fp-text-secondary dark:text-slate-400">Reverses voucher #{detail.reversalOfId}</span>
                    )}
                  </div>

                  {detail.narration && (
                    <p className="text-sm text-slate-700 dark:text-slate-300 bg-fp-background dark:bg-slate-800/60 rounded-xl p-3">
                      {detail.narration}
                    </p>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-sm">
                      <thead className="bg-fp-background dark:bg-slate-800/60 text-xs text-fp-text-secondary dark:text-slate-400">
                        <tr>
                          <th className="text-left font-semibold px-3 py-2">Account</th>
                          <th className="text-right font-semibold px-3 py-2 w-32">Debit</th>
                          <th className="text-right font-semibold px-3 py-2 w-32">Credit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.lines.map((l) => (
                          <tr key={l.id} className="border-b border-fp-primary-wash dark:border-slate-800/60 last:border-0">
                            <td className="px-3 py-2">
                              <p className="text-slate-700 dark:text-slate-300">{l.accountName}</p>
                              <p className="font-mono text-[11px] text-fp-text-secondary dark:text-slate-400">{l.accountCode}</p>
                              {l.lineNarration && (
                                <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 italic mt-0.5">{l.lineNarration}</p>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{l.drCr === "DR" ? amount(l.amount) : ""}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{l.drCr === "CR" ? amount(l.amount) : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-bold text-fp-text-primary dark:text-white">
                          <td className="px-3 py-2 text-right text-xs text-fp-text-secondary dark:text-slate-400">Total</td>
                          <td className="px-3 py-2 text-right tabular-nums">{amount(detail.totalDebit)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{amount(detail.totalCredit)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-fp-border-light dark:border-slate-800">
                  {canReverse && detail.status === "Posted" && (
                    <button
                      onClick={() => void reverse(detail)}
                      className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl border border-rose-300 dark:border-rose-500/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:bg-rose-950/30 dark:hover:bg-rose-500/10"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Reverse
                    </button>
                  )}
                  <button
                    onClick={() => setDetail(null)}
                    className="px-4 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-background dark:hover:bg-slate-800"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function VouchersPage() {
  return (
    <PagePermissionGuard permission="accounting.vouchers.view" moduleName="Vouchers">
      <VouchersContent />
    </PagePermissionGuard>
  );
}
