"use client";

import React, { useState, useEffect } from "react";
import { Invoice, InvoicePaymentStatus } from "@/types/shipment";
import { invoiceService } from "services/invoiceService";
import InvoiceModal from "@/app/components/invoice/InvoiceModal";
import PaymentRecordModal from "@/app/components/invoice/PaymentRecordModal";
import InvoiceDetailsModal from "@/app/components/invoice/InvoiceDetailsModal";
import { Plus, Search, AlertTriangle, FileText, Receipt, X, CreditCard, Eye, Ban } from "lucide-react";
import { DataTable } from "@/app/components/ui/DataTable";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";

function BillingContent() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedForPayment, setSelectedForPayment] = useState<Invoice | null>(null);
  const [selectedForDetails, setSelectedForDetails] = useState<number | null>(null);

  useEffect(() => {
    fetchInvoices();
  }, [statusFilter]);

  const fetchInvoices = async (searchTerm = search) => {
    try {
      setLoading(true);
      setError(null);
      const res = await invoiceService.getInvoices({
        search: searchTerm || undefined,
        paymentStatus: statusFilter !== "" ? Number(statusFilter) : undefined,
      });
      setInvoices(res || []);
    } catch (err: any) {
      console.error("Error fetching invoices:", err);
      setError(err?.message || "Failed to load freight invoices.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchInvoices(search);
  };

  const handleCancelInvoice = async (invoice: Invoice) => {
    if (!confirm(`Are you sure you want to void / cancel Invoice ${invoice.invoiceNo}?`)) {
      return;
    }
    try {
      await invoiceService.deleteInvoice(invoice.id);
      fetchInvoices();
    } catch (err: any) {
      console.error("Cancel invoice error:", err);
      alert(err?.message || "Failed to cancel invoice.");
    }
  };

  // Financial KPIs
  const totalInvoiced = invoices.reduce((sum, inv) => sum + (Number(inv.grandTotal) || 0), 0);
  const totalCollected = invoices.reduce((sum, inv) => sum + (Number(inv.paidAmount) || 0), 0);
  const totalOutstanding = invoices.reduce((sum, inv) => sum + (Number(inv.balanceAmount) || 0), 0);
  const unpaidCount = invoices.filter((inv) => inv.paymentStatus === InvoicePaymentStatus.Unpaid || inv.paymentStatus === InvoicePaymentStatus.PartiallyPaid).length;

  const getStatusBadge = (status: InvoicePaymentStatus) => {
    switch (status) {
      case InvoicePaymentStatus.Paid:
        return { text: "PAID", class: "bg-fp-primary-soft text-fp-success border-fp-success/30" };
      case InvoicePaymentStatus.PartiallyPaid:
        return { text: "PARTIALLY PAID", class: "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-blue-200 dark:border-blue-800/40" };
      case InvoicePaymentStatus.Cancelled:
        return { text: "CANCELLED", class: "bg-red-50 dark:bg-red-950/30 text-fp-error border-red-200 dark:border-red-800/40" };
      default:
        return { text: "UNPAID", class: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-fp-accent/30" };
    }
  };

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Header Banner */}
      <div className="bg-fp-surface rounded-xl p-6 border border-fp-border-light shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-fp-text-primary tracking-tight">
              Freight Invoicing & AR Ledger
            </h1>
            <span className="text-xs font-bold px-2.5 py-0.5 bg-fp-primary-soft text-fp-primary-dark border border-fp-border rounded-full">
              Commercial Billing
            </span>
          </div>
          <p className="text-xs text-fp-text-secondary mt-1">
            Generate GST freight bills, link multiple consignments (waybills), track payment receipts, and balance outstanding receivables.
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Invoice</span>
        </button>
      </div>

      {/* KPI Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-2xs">
          <p className="text-xs font-semibold text-fp-text-secondary">Total Invoiced (Billed)</p>
          <p className="text-xl font-black text-fp-text-primary font-mono mt-1">
            ₹{totalInvoiced.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-fp-text-muted mt-1">Across all registered bills</p>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-2xs">
          <p className="text-xs font-semibold text-fp-text-secondary">Collected Receipts</p>
          <p className="text-xl font-black text-fp-success font-mono mt-1">
            ₹{totalCollected.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-fp-success mt-1">Settled & deposited</p>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-2xs">
          <p className="text-xs font-semibold text-fp-text-secondary">Outstanding Receivables</p>
          <p className="text-xl font-black text-fp-info font-mono mt-1">
            ₹{totalOutstanding.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-fp-info mt-1">Due balance from parties</p>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-2xs">
          <p className="text-xs font-semibold text-fp-text-secondary">Pending Invoices</p>
          <p className="text-xl font-black text-fp-accent mt-1">{unpaidCount}</p>
          <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-1">Awaiting full payment</p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="Search invoice no, party name, GST..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-20 py-2 bg-fp-surface border border-fp-border rounded-lg text-xs font-medium text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
          />
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-fp-text-muted" />
          <button
            type="submit"
            className="absolute right-1.5 top-1 px-3 py-1 bg-fp-background border border-fp-border hover:bg-fp-primary-soft text-fp-primary-dark font-bold rounded-md text-[11px] transition cursor-pointer"
          >
            Search
          </button>
        </form>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {[
            { label: "All Invoices", value: "" },
            { label: "Unpaid", value: InvoicePaymentStatus.Unpaid.toString() },
            { label: "Partially Paid", value: InvoicePaymentStatus.PartiallyPaid.toString() },
            { label: "Paid", value: InvoicePaymentStatus.Paid.toString() },
            { label: "Cancelled", value: InvoicePaymentStatus.Cancelled.toString() },
          ].map((tab) => {
            const isSelected = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? "bg-fp-primary text-white shadow-xs"
                    : "bg-fp-surface text-fp-text-secondary hover:bg-fp-primary-soft border border-fp-border-light"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-fp-error text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Invoices Table */}
      <DataTable<Invoice>
        data={invoices}
        loading={loading}
        loadingText="Loading freight invoices & ledger…"
        rowKey={(inv) => inv.id}
        emptyIcon={<Receipt className="w-8 h-8" />}
        emptyTitle="No Invoices Found"
        emptyMessage="Generate your first freight invoice to bill customers, link consignments, and balance receipts."
        emptyAction={
          <button onClick={() => setIsCreateOpen(true)} className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-lg text-xs transition cursor-pointer inline-flex items-center gap-2">
            <Plus className="w-4 h-4" /> Create Invoice
          </button>
        }
        columns={[
          {
            key: "invoiceNo",
            header: "Invoice No",
            render: (inv) => (
              <button onClick={() => setSelectedForDetails(inv.id)} className="font-mono font-bold text-fp-primary hover:underline cursor-pointer">{inv.invoiceNo}</button>
            ),
          },
          {
            key: "invoiceDate",
            header: "Invoice Date",
            render: (inv) => <span className="font-medium text-fp-text-primary dark:text-slate-200 whitespace-nowrap">{inv.invoiceDate ? inv.invoiceDate.split("T")[0] : "—"}</span>,
          },
          {
            key: "party",
            header: "Billed Customer (Party)",
            render: (inv) => (
              <div>
                <div className="font-bold text-fp-text-primary dark:text-white">{inv.partyName || inv.party?.name || "Customer"}</div>
                {inv.partyGstNo && <div className="text-[10px] font-mono text-fp-text-muted">GST: {inv.partyGstNo}</div>}
              </div>
            ),
          },
          {
            key: "grandTotal",
            header: "Grand Total (₹)",
            align: "right",
            render: (inv) => <span className="font-mono font-bold text-fp-text-primary dark:text-white whitespace-nowrap">₹{(inv.grandTotal || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>,
          },
          {
            key: "paid",
            header: "Paid (₹)",
            align: "right",
            render: (inv) => <span className="font-mono font-bold text-fp-success whitespace-nowrap">₹{(inv.paidAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>,
          },
          {
            key: "balance",
            header: "Balance Due (₹)",
            align: "right",
            render: (inv) => <span className="font-mono font-bold text-fp-info whitespace-nowrap">₹{(inv.balanceAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>,
          },
          {
            key: "status",
            header: "Status",
            align: "center",
            render: (inv) => {
              const badge = getStatusBadge(inv.paymentStatus);
              return <span className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded-md ${badge.class}`}>{badge.text}</span>;
            },
          },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (inv) => {
              const isSettled = inv.paymentStatus === InvoicePaymentStatus.Paid || inv.balanceAmount <= 0;
              return (
                <div className="flex items-center justify-end gap-2">
                  <button onClick={() => setSelectedForDetails(inv.id)} className="px-2.5 py-1 bg-fp-surface border border-fp-border hover:bg-fp-primary-soft text-fp-primary-dark font-bold rounded-lg text-xs transition cursor-pointer inline-flex items-center gap-1" title="View Invoice Breakdown">
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  {!isSettled && inv.paymentStatus !== InvoicePaymentStatus.Cancelled && (
                    <button onClick={() => setSelectedForPayment(inv)} className="px-2.5 py-1 bg-fp-primary-soft hover:bg-fp-success text-fp-success hover:text-white border border-fp-success/30 font-bold rounded-lg text-xs transition cursor-pointer inline-flex items-center gap-1" title="Record Payment Receipt">
                      <CreditCard className="w-3.5 h-3.5" /> Receive
                    </button>
                  )}
                  {inv.paymentStatus !== InvoicePaymentStatus.Cancelled && (
                    <button onClick={() => handleCancelInvoice(inv)} className="p-1.5 text-fp-text-muted hover:text-fp-error rounded-lg transition cursor-pointer" title="Cancel / Void Invoice">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            },
          },
        ]}
      />

      {/* Create Invoice Modal */}
      <InvoiceModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSaved={fetchInvoices}
      />

      {/* Record Payment Modal */}
      <PaymentRecordModal
        isOpen={!!selectedForPayment}
        onClose={() => setSelectedForPayment(null)}
        onSaved={fetchInvoices}
        invoice={selectedForPayment}
      />

      {/* Invoice Details & Print Modal */}
      <InvoiceDetailsModal
        isOpen={!!selectedForDetails}
        onClose={() => setSelectedForDetails(null)}
        invoiceId={selectedForDetails}
        onRecordPayment={(inv) => setSelectedForPayment(inv)}
      />
    </div>
  );
}

export default function BillingPage() {
  return (
    <PagePermissionGuard permission="billing.invoices.view" moduleName="Freight Invoices">
      <BillingContent />
    </PagePermissionGuard>
  );
}
