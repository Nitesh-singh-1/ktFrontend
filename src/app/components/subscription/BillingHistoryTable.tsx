"use client";

import React, { useState } from "react";
import { Receipt, Copy, Check, Download, Loader2 } from "lucide-react";
import { billingService } from "services/billingService";
import { printReceipt } from "@/utils/print/printReceipt";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import { DataTable, DataTableColumn } from "@/app/components/ui/DataTable";
import { BillingOrder } from "@/types/billing";
import { formatCurrency, formatDate } from "@/utils/configFormatter";

// TASK-008 — billing history (orders ledger). Read-only; reuses the shared
// <DataTable> so the card chrome, empty state, and mobile overflow are consistent.

function StatusCell({ status }: { status: string }) {
  const s = (status || "").toLowerCase();
  const map: Record<string, { cls: string; dot: string }> = {
    paid: { cls: "text-fp-primary-dark dark:text-teal-400", dot: "bg-fp-primary" },
    created: { cls: "text-amber-700 dark:text-amber-400", dot: "bg-amber-500 dark:bg-amber-400" },
    failed: { cls: "text-fp-error", dot: "bg-fp-error" },
    expired: { cls: "text-fp-text-muted dark:text-slate-400", dot: "bg-fp-text-muted" },
  };
  const v = map[s] || map.expired;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${v.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${v.dot}`} />
      <span>{status}</span>
    </span>
  );
}

/** Gateway order id, truncated for the table but copyable in full. */
function OrderRefCell({ id }: { id: string }) {
  const [copied, setCopied] = React.useState(false);

  if (!id) return <span className="text-fp-text-muted dark:text-slate-500">—</span>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked (insecure origin / denied) — the title attribute still shows it in full */
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={`${id} — click to copy`}
      className="group inline-flex items-center gap-1.5 font-mono text-[10px] text-fp-text-secondary dark:text-slate-400 hover:text-fp-primary dark:hover:text-teal-400 transition cursor-pointer max-w-[140px]"
    >
      <span className="truncate">{id}</span>
      {copied ? (
        <Check className="w-3 h-3 shrink-0 text-fp-primary" />
      ) : (
        <Copy className="w-3 h-3 shrink-0 opacity-0 group-hover:opacity-100 transition" />
      )}
    </button>
  );
}

const PURPOSE_LABEL: Record<string, string> = {
  PlanSubscribe: "New subscription",
  PlanRenew: "Renewal",
  PlanUpgrade: "Plan change",
};

/**
 * Fetches the receipt when pressed rather than with the table: a history page can list
 * dozens of orders, and pre-fetching every receipt would be that many calls for documents
 * nobody opened.
 */
function ReceiptCell({ orderId }: { orderId: number }) {
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      printReceipt(await billingService.getReceipt(orderId));
    } catch (err) {
      sweetAlert.error({
        title: "Receipt unavailable",
        message: err instanceof Error ? err.message : "Could not fetch the receipt for this order.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={busy}
      title="Download receipt"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-fp-primary-dark hover:text-fp-primary hover:underline disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      <span>{busy ? "Preparing…" : "Download"}</span>
    </button>
  );
}

export function BillingHistoryTable({ orders, loading }: { orders: BillingOrder[]; loading: boolean }) {
  const columns: DataTableColumn<BillingOrder>[] = [
    {
      key: "createdAt",
      header: "Date",
      render: (o) => <span className="text-fp-text-primary dark:text-slate-200">{formatDate(o.createdAt)}</span>,
    },
    {
      key: "planName",
      header: "Plan",
      render: (o) => <span className="font-semibold text-fp-text-primary dark:text-white">{o.planName || "—"}</span>,
    },
    {
      key: "purpose",
      header: "Type",
      render: (o) => (
        <span className="text-fp-text-secondary dark:text-slate-400">{PURPOSE_LABEL[o.purpose] || o.purpose}</span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (o) => (
        <span className="font-semibold text-fp-text-primary dark:text-white tabular-nums">{formatCurrency(o.amount)}</span>
      ),
    },
    { key: "status", header: "Status", render: (o) => <StatusCell status={o.status} /> },
    {
      key: "paidAt",
      header: "Paid on",
      render: (o) => (
        <span className="text-fp-text-secondary dark:text-slate-400">{o.paidAt ? formatDate(o.paidAt) : "—"}</span>
      ),
    },
    {
      // The gateway id is what support and the Razorpay dashboard both key on, so it has to be
      // readable and copyable from here — otherwise reconciling a disputed charge means a DB query.
      key: "razorpayOrderId",
      header: "Reference",
      render: (o) => <OrderRefCell id={o.razorpayOrderId} />,
    },
    {
      // A receipt exists only for a captured payment. Rendering a disabled control on the
      // other rows would imply one is coming; a dash is the honest state.
      key: "receipt",
      header: "Receipt",
      render: (o) =>
        o.status === "Paid" ? (
          <ReceiptCell orderId={o.id} />
        ) : (
          <span className="text-fp-text-muted">—</span>
        ),
    },
  ];

  return (
    <DataTable<BillingOrder>
      title="Billing history"
      columns={columns}
      data={orders}
      rowKey={(o) => o.id}
      loading={loading}
      loadingText="Loading billing history…"
      emptyIcon={<Receipt className="w-6 h-6" />}
      emptyTitle="No billing history yet"
      emptyMessage="Your subscription payments will appear here once you renew or upgrade."
    />
  );
}

export default BillingHistoryTable;
