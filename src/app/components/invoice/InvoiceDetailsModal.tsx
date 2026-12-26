"use client";

import React, { useState, useEffect } from "react";
import { Invoice, InvoicePaymentStatus } from "@/types/shipment";
import { invoiceService } from "services/invoiceService";
import { FileText, Printer, X, CreditCard } from "lucide-react";

interface InvoiceDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: number | null;
  onRecordPayment?: (inv: Invoice) => void;
}

export default function InvoiceDetailsModal({
  isOpen,
  onClose,
  invoiceId,
  onRecordPayment,
}: InvoiceDetailsModalProps) {
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && invoiceId) {
      fetchInvoice(invoiceId);
    } else {
      setInvoice(null);
    }
  }, [isOpen, invoiceId]);

  const fetchInvoice = async (id: number) => {
    try {
      setLoading(true);
      setError("");
      const res = await invoiceService.getInvoiceById(id);
      setInvoice(res);
    } catch (err: any) {
      console.error("Fetch invoice details error:", err);
      setError(err?.message || "Failed to load invoice details.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-fp-surface rounded-2xl shadow-2xl border border-fp-border-light w-full max-w-3xl overflow-hidden my-6 animate-in fade-in zoom-in duration-200">
        {/* Top Modal Bar */}
        <div className="px-6 py-4 border-b border-fp-border-light flex items-center justify-between bg-fp-background">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-fp-primary-soft flex items-center justify-center text-fp-primary">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-fp-text-primary">
                Invoice Breakdown: <span className="font-mono text-fp-primary">{invoice?.invoiceNo || "Loading..."}</span>
              </h2>
              <p className="text-xs text-fp-text-secondary">Official Freight Bill & Accounts Receivable Breakdown</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-fp-surface border border-fp-border hover:bg-fp-primary-soft text-fp-primary-dark font-bold rounded-lg text-xs transition cursor-pointer flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="text-fp-text-muted hover:text-fp-text-primary p-1.5 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {loading ? (
            <div className="p-16 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-fp-primary mx-auto mb-3" />
              <p className="text-xs text-fp-text-secondary font-medium">Loading invoice details...</p>
            </div>
          ) : error ? (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-fp-error text-xs font-semibold">
              {error}
            </div>
          ) : invoice ? (
            <>
              {/* Header Info */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-fp-background rounded-xl border border-fp-border-light text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-fp-text-secondary">Billed To (Customer):</p>
                  <p className="font-bold text-fp-text-primary text-sm mt-0.5">{invoice.partyName || invoice.party?.name}</p>
                  <p className="text-fp-text-secondary mt-0.5">
                    GSTIN: <span className="font-mono font-semibold">{invoice.partyGstNo || invoice.party?.gstNo || "N/A"}</span>
                  </p>
                  <p className="text-fp-text-muted mt-0.5">{invoice.partyAddress || invoice.party?.address || "—"}</p>
                </div>

                <div className="text-right space-y-1">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-fp-text-secondary mr-2">Status:</span>
                    <span
                      className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded-md ${
                        getStatusBadge(invoice.paymentStatus).class
                      }`}
                    >
                      {getStatusBadge(invoice.paymentStatus).text}
                    </span>
                  </div>
                  <p className="text-fp-text-secondary">
                    Invoice Date: <span className="font-bold text-fp-text-primary">{invoice.invoiceDate ? invoice.invoiceDate.split("T")[0] : "—"}</span>
                  </p>
                  {invoice.dueDate && (
                    <p className="text-fp-text-secondary">
                      Due Date: <span className="font-bold text-fp-text-primary">{invoice.dueDate.split("T")[0]}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Line Items Table */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary mb-2">
                  Invoice Items
                </h3>
                <div className="border border-fp-border-light rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-fp-background border-b border-fp-border-light text-[10px] font-bold text-fp-text-secondary uppercase tracking-wider">
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3">Shipment Ref</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Rate</th>
                        <th className="py-2.5 px-3 text-right">Tax Rate</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-fp-border-light">
                      {(invoice.items && invoice.items.length > 0) ? (
                        invoice.items.map((it, idx) => (
                          <tr key={idx} className="hover:bg-fp-primary-wash">
                            <td className="py-2.5 px-3 font-semibold text-fp-text-primary">{it.description}</td>
                            <td className="py-2.5 px-3 font-mono text-fp-primary">{it.shipmentNo || "—"}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-fp-text-primary">{it.quantity}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-fp-text-primary">₹{it.rate}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-fp-text-secondary">{it.taxRate ? `${it.taxRate}%` : "—"}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-fp-text-primary">
                              ₹{(it.quantity * it.rate).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="py-4 text-center text-fp-text-muted">
                            Standard Freight Charges
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial Ledger Breakdown */}
              <div className="p-4 bg-fp-background rounded-xl border border-fp-border-light flex justify-end">
                <div className="w-64 space-y-2 text-xs">
                  <div className="flex justify-between text-fp-text-secondary">
                    <span>Subtotal:</span>
                    <span className="font-mono font-bold text-fp-text-primary">₹{invoice.subTotal}</span>
                  </div>
                  <div className="flex justify-between text-fp-text-secondary">
                    <span>GST ({invoice.taxRate}%):</span>
                    <span className="font-mono font-bold text-fp-text-primary">₹{invoice.taxAmount}</span>
                  </div>
                  {invoice.otherCharges > 0 && (
                    <div className="flex justify-between text-fp-text-secondary">
                      <span>Other Charges:</span>
                      <span className="font-mono font-bold text-fp-text-primary">₹{invoice.otherCharges}</span>
                    </div>
                  )}
                  {invoice.discount > 0 && (
                    <div className="flex justify-between text-fp-text-secondary">
                      <span>Discount:</span>
                      <span className="font-mono font-bold text-fp-success">- ₹{invoice.discount}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-fp-border-light flex justify-between font-black text-fp-text-primary text-sm">
                    <span>Grand Total:</span>
                    <span className="font-mono text-fp-primary">₹{invoice.grandTotal}</span>
                  </div>
                  <div className="flex justify-between text-fp-text-secondary pt-1">
                    <span>Paid Amount:</span>
                    <span className="font-mono font-bold text-fp-success">₹{invoice.paidAmount}</span>
                  </div>
                  <div className="flex justify-between font-bold text-fp-accent">
                    <span>Outstanding Balance:</span>
                    <span className="font-mono">₹{invoice.balanceAmount}</span>
                  </div>
                </div>
              </div>

              {/* Payments Ledger Trail */}
              {invoice.payments && invoice.payments.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary mb-2">
                    Payment Receipts Log
                  </h3>
                  <div className="border border-fp-border-light rounded-xl overflow-hidden divide-y divide-fp-border-light text-xs">
                    {invoice.payments.map((pmt) => (
                      <div key={pmt.id} className="p-3 bg-fp-primary-soft/50 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-fp-text-primary">{pmt.paymentMode}</p>
                          <p className="text-[10px] text-fp-text-secondary">
                            {pmt.paymentDate ? pmt.paymentDate.split("T")[0] : ""} {pmt.referenceNo ? `• Ref: ${pmt.referenceNo}` : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-fp-success text-sm">+ ₹{pmt.amount}</p>
                          <p className="text-[10px] text-fp-text-muted">{pmt.createdByName || "Cashier"}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-fp-border-light flex items-center justify-between bg-fp-background">
          {invoice && invoice.balanceAmount > 0 && onRecordPayment ? (
            <button
              onClick={() => {
                onClose();
                onRecordPayment(invoice);
              }}
              className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Record Payment (₹{invoice.balanceAmount} due)</span>
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={onClose}
            className="px-4 py-2 bg-fp-surface border border-fp-border hover:bg-fp-primary-soft text-fp-primary-dark font-bold rounded-lg text-xs transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
