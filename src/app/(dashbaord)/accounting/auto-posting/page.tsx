"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, RotateCw, Save, Workflow } from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import TablePagination from "@/app/components/ui/TablePagination";
import CustomSelect from "@/app/components/ui/CustomSelect";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import { useNavigation } from "@/context/NavigationContext";
import type { AccountDto, AutoPostingQueueItemDto, AutoPostingSettingsDto } from "@/types/accounting";
import { formatDateOnly } from "@/utils/accounting";

const STATUS_DOT: Record<string, string> = {
  Pending: "bg-amber-500",
  Processed: "bg-fp-primary",
  Failed: "bg-rose-500",
  Deferred: "bg-slate-400",
};

function statusTone(status: string): string {
  if (status === "Processed") return "text-fp-primary-dark dark:text-teal-400";
  if (status === "Failed") return "text-rose-700 dark:text-rose-400";
  if (status === "Pending") return "text-amber-700 dark:text-amber-400";
  return "text-slate-600 dark:text-slate-400";
}

function AutoPostingContent() {
  const { hasPermission } = useNavigation();
  const canManage = hasPermission("accounting.autoposting.manage");

  const [settings, setSettings] = useState<AutoPostingSettingsDto | null>(null);
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [bankAccountId, setBankAccountId] = useState<number | "">("");
  const [savingSettings, setSavingSettings] = useState(false);

  const [rows, setRows] = useState<AutoPostingQueueItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<number | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const s = await accountingService.getAutoPostingSettings();
      setSettings(s);
      setEnabled(s.autoPostingEnabled);
      setBankAccountId(s.defaultBankAccountId ?? "");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the auto-posting settings.");
    }
  }, []);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await accountingService.getAutoPostingQueue({ status: status || undefined, page, pageSize });
      setRows(res.items);
      setTotalCount(res.totalCount);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the queue.");
      setRows([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [status, page, pageSize]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    setPage(1);
  }, [status, pageSize]);

  useEffect(() => {
    if (!canManage) return;
    (async () => {
      try {
        const all = await accountingService.getAccounts();
        // The default bank account has to be a real postable asset ledger.
        setAccounts(all.filter((a) => !a.isGroup && a.isActive && a.accountType === "Asset"));
      } catch {
        // Leaving the picker empty is better than blocking the page.
      }
    })();
  }, [canManage]);

  const saveSettings = async () => {
    if (enabled && bankAccountId === "") {
      await sweetAlert.error({
        title: "Pick a default bank account",
        message: "Auto-posting needs one bank ledger to post receipts and payments against.",
      });
      return;
    }
    setSavingSettings(true);
    try {
      const s = await accountingService.updateAutoPostingSettings({
        autoPostingEnabled: enabled,
        defaultBankAccountId: bankAccountId === "" ? null : Number(bankAccountId),
      });
      setSettings(s);
      toast.success(s.autoPostingEnabled ? "Auto-posting is on." : "Auto-posting is off.");
    } catch (e) {
      await sweetAlert.error({
        title: "Could not save the settings",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const retry = async (item: AutoPostingQueueItemDto) => {
    setRetryingId(item.id);
    try {
      await accountingService.retryQueueItem(item.id);
      toast.success("Queued for another attempt.");
      await loadQueue();
    } catch (e) {
      await sweetAlert.error({
        title: "Could not retry this item",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setRetryingId(null);
    }
  };

  const dirty =
    settings !== null &&
    (enabled !== settings.autoPostingEnabled ||
      (bankAccountId === "" ? null : Number(bankAccountId)) !== settings.defaultBankAccountId);

  const columns: DataTableColumn<AutoPostingQueueItemDto>[] = [
    {
      key: "source",
      header: "Source",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-slate-700 dark:text-slate-300">{r.sourceType}</p>
          <p className="font-mono text-[11px] text-fp-text-secondary dark:text-slate-400">#{r.sourceId} · {r.operation}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "w-32",
      render: (r) => (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusTone(r.status)}`}>
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[r.status] ?? "bg-slate-400"}`} />
          <span>{r.status}</span>
        </span>
      ),
    },
    { key: "attempts", header: "Tries", align: "center", width: "w-20" },
    {
      key: "lastError",
      header: "Last error",
      cellClassName: "text-xs text-rose-700 dark:text-rose-400",
      render: (r) => <span className="line-clamp-2">{r.lastError || "—"}</span>,
    },
    { key: "enqueuedAt", header: "Queued", width: "w-28", render: (r) => formatDateOnly(r.enqueuedAt) },
    {
      key: "voucher",
      header: "Voucher",
      width: "w-24",
      cellClassName: "font-mono text-xs",
      render: (r) => (r.linkedVoucherId ? `#${r.linkedVoucherId}` : "—"),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      width: "w-24",
      render: (r) =>
        canManage && r.status === "Failed" ? (
          <button
            onClick={() => void retry(r)}
            disabled={retryingId === r.id}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-fp-border-light dark:border-slate-800 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 disabled:opacity-50 transition"
          >
            {retryingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCw className="w-3.5 h-3.5" />}
            Retry
          </button>
        ) : null,
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header>
        <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
          <Workflow className="w-5 h-5 text-fp-primary" />
          Auto-posting
        </h1>
        <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
          Turns operational documents into vouchers on their own, and shows anything that did not go through.
        </p>
      </header>

      <section className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-fp-text-primary dark:text-white">Post vouchers automatically</p>
            <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
              While this is off, documents still queue up — nothing is lost, and they post once you turn it on.
            </p>
          </div>
          <label className="inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={enabled}
              disabled={!canManage}
              onChange={(e) => setEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <span className="relative w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer-checked:bg-fp-primary transition peer-disabled:opacity-50 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CustomSelect
            label="Default bank account"
            value={bankAccountId}
            onChange={(v) => setBankAccountId(v === "" ? "" : Number(v))}
            searchable
            disabled={!canManage}
            placeholder="Choose an asset ledger"
            options={[
              { value: "", label: "Not set" },
              ...accounts.map((a) => ({ value: a.id, label: `${a.code} · ${a.name}` })),
            ]}
          />
        </div>

        {canManage && (
          <div className="flex justify-end">
            <button
              onClick={() => void saveSettings()}
              disabled={savingSettings || !dirty}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingSettings ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save settings
            </button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-end gap-2">
        <div className="w-44">
          <CustomSelect
            label="Queue status"
            value={status}
            onChange={(v) => setStatus(String(v || ""))}
            size="sm"
            placeholder="All"
            options={[
              { value: "", label: "All" },
              { value: "Pending", label: "Pending" },
              { value: "Processed", label: "Processed" },
              { value: "Failed", label: "Failed" },
              { value: "Deferred", label: "Deferred" },
            ]}
          />
        </div>
        <button
          onClick={() => void loadQueue()}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="overflow-x-auto">
        <DataTable<AutoPostingQueueItemDto>
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyIcon={<Workflow className="w-7 h-7" />}
          emptyTitle="The queue is empty"
          emptyMessage="Nothing is waiting to be posted."
          title={<span className="font-semibold">{totalCount} items</span>}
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
    </div>
  );
}

export default function AutoPostingPage() {
  return (
    <PagePermissionGuard permission="accounting.autoposting.view" moduleName="Auto-posting">
      <AutoPostingContent />
    </PagePermissionGuard>
  );
}
