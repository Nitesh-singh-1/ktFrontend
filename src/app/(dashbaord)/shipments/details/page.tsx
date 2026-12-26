"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Shipment,
  TaxTreatment,
  PaymentTerm,
  ConsignmentInvoiceReference,
} from "@/types/shipment";
import { shipmentService } from "services/shipmentService";
import { filesService } from "services/filesService";
import { paymentsService } from "services/paymentsService";
import { ShipmentPayment } from "@/types/payment";
import { useNavigation } from "@/context/NavigationContext";
import { toast } from "@/context/ToastContext";
import ShipmentStatusBadge from "@/app/components/shipment/ShipmentStatusBadge";
import TrackingTimeline from "@/app/components/shipment/TrackingTimeline";
import StatusTransitionModal from "@/app/components/shipment/StatusTransitionModal";
import WhatsAppShareMenu from "@/app/components/shipment/WhatsAppShareMenu";
import { printShipment } from "@/utils/print/printShipment";
import PrintOptionsModal from "@/app/components/print/PrintOptionsModal";
import { numberToWords } from "@/utils/numberToWords";
import {
  AlertTriangle,
  ArrowLeft,
  Send,
  Printer,
  Edit,
  ArrowRight,
  Upload,
  Download,
  Calendar,
  Truck,
  FileText,
  IndianRupee,
  Layers,
  Eye,
  Lock,
  Receipt,
  RotateCcw,
  Wallet,
  X
} from "lucide-react";

function ShipmentDetailsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const idParam = searchParams.get("id");
  const id = idParam ? Number(idParam) : null;

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [docView, setDocView] = useState<{ url: string; isImage: boolean; title: string } | null>(null);
  const [docLoadingId, setDocLoadingId] = useState<number | null>(null);

  const { hasPermission } = useNavigation();
  const canReversePayments = hasPermission("consignments.create.edit") || hasPermission("consignments.all.edit");
  const [payments, setPayments] = useState<ShipmentPayment[]>([]);
  const [reverseTarget, setReverseTarget] = useState<ShipmentPayment | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reversing, setReversing] = useState(false);

  useEffect(() => {
    if (id && !isNaN(id)) {
      fetchShipmentDetails(id);
      fetchPayments(id);
    } else {
      setLoading(false);
      setError("No valid consignment ID provided in URL.");
    }
  }, [id]);

  const fetchPayments = async (shipmentId: number) => {
    try {
      const rows = await paymentsService.getForShipment(shipmentId);
      setPayments(Array.isArray(rows) ? rows : []);
    } catch {
      // Payment history is non-critical to the page; fail quietly.
      setPayments([]);
    }
  };

  const fetchShipmentDetails = async (shipmentId: number) => {
    try {
      setLoading(true);
      setError(null);
      const res = await shipmentService.getShipmentById(shipmentId);
      if (res.success && res.data) {
        setShipment(res.data);
      } else {
        setError(res.message || "Failed to load consignment details.");
      }
    } catch (err: any) {
      console.error("Error loading consignment:", err);
      setError(err?.message || "Failed to fetch consignment data.");
    } finally {
      setLoading(false);
    }
  };

  const getTaxLabel = (tax: TaxTreatment) => {
    switch (tax) {
      case TaxTreatment.GST_Regular:
        return "GST Regular (Tax Invoice)";
      case TaxTreatment.NonTaxable:
        return "Non-Taxable / Without GST";
      case TaxTreatment.GST_RCM:
        return "GST Reverse Charge (RCM)";
      case TaxTreatment.Exempt:
        return "Exempt Commodity";
      case TaxTreatment.CustomTax:
        return "Custom Tax Rate";
      default:
        return "Standard";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3" />
          <p className="text-slate-500 dark:text-slate-400 font-medium text-xs">Loading consignment details...</p>
        </div>
      </div>
    );
  }

  if (error || !shipment) {
    return (
      <div className="p-8 max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">Consignment Not Found</h2>
        <p className="text-xs text-red-600 dark:text-red-400">{error || "Could not retrieve consignment data."}</p>
        <div className="flex justify-center gap-3 pt-2">
          {id ? (
            <button
              onClick={() => fetchShipmentDetails(id)}
              className="btn-primary"
            >
              Retry
            </button>
          ) : null}
          <Link
            href="/shipments"
            className="btn-secondary"
          >
            Back to List
          </Link>
        </div>
      </div>
    );
  }

  // A bilty with money received (full or partial) or already settled is financially
  // locked — the backend rejects edits, so we don't offer the Edit action either.
  const isPaymentLocked = (shipment.paidAmount || 0) > 0 || !!shipment.isSettled;

  const viewDocument = async (inv: ConsignmentInvoiceReference) => {
    const title = `Customer Bill ${inv.customerInvoiceNo || ""}`.trim();
    // Legacy base64 data-URI rows render directly.
    if (inv.documentUrl && inv.documentUrl.startsWith("data:")) {
      setDocView({ url: inv.documentUrl, isImage: inv.documentUrl.startsWith("data:image"), title });
      return;
    }
    // Stored object: fetch with auth into a blob (the serve endpoint is tenant-private),
    // then view inline — never a forced download.
    if (inv.documentPath) {
      try {
        setDocLoadingId(inv.id ?? -1);
        const fetched = await filesService.fetchObjectUrl(inv.documentPath);
        setDocView({ url: fetched.url, isImage: fetched.isImage, title });
      } finally {
        setDocLoadingId(null);
      }
    }
  };

  const closeDocView = () => {
    setDocView((cur) => {
      if (cur && cur.url.startsWith("blob:")) {
        try { URL.revokeObjectURL(cur.url); } catch { /* noop */ }
      }
      return null;
    });
  };

  const submitReverse = async () => {
    if (!reverseTarget) return;
    if (!reverseReason.trim()) {
      toast.error("Please enter a reason for the reversal.");
      return;
    }
    try {
      setReversing(true);
      const res = await paymentsService.reverse(reverseTarget.id, reverseReason.trim());
      if (res?.success) {
        toast.success(res.message || "Payment reversed.");
        setReverseTarget(null);
        setReverseReason("");
        if (id) {
          await fetchPayments(id);
          await fetchShipmentDetails(id); // refresh paid/due + the Edit lock
        }
      } else {
        toast.error(res?.message || "Could not reverse the payment.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not reverse the payment.");
    } finally {
      setReversing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-fp-surface rounded-2xl p-6 border border-fp-border-light shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Link
              href="/shipments"
              className="p-1.5 text-fp-text-secondary hover:text-fp-text-primary hover:bg-fp-background rounded-lg transition"
              title="Back to consignments"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold text-fp-text-primary font-mono">
                  {shipment.shipmentNo}
                </h1>
                <ShipmentStatusBadge status={shipment.status} />
              </div>
              <p className="text-xs text-fp-text-secondary mt-0.5">
                Booked on {new Date(shipment.shipmentDate || shipment.createdAt).toLocaleDateString('en-IN', {
                  dateStyle: "full",
                })} • {getTaxLabel(shipment.taxTreatment)}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsStatusModalOpen(true)}
            className="px-4 py-2.5 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Update Status</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPrintModalOpen(true)}
            className="px-4 py-2.5 bg-fp-surface hover:bg-fp-primary-soft text-fp-primary-dark font-bold rounded-xl text-xs border border-fp-border transition flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          {isPaymentLocked ? (
            <span
              className="px-4 py-2.5 bg-fp-background text-fp-text-muted font-bold rounded-xl text-xs border border-fp-border-light flex items-center gap-1.5 cursor-not-allowed select-none"
              title="Payment has been received against this bilty — editing is locked. Reverse the receipt/settlement to edit."
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Edit Locked</span>
            </span>
          ) : (
            <Link
              href={`/shipments/create?id=${shipment.id}`}
              className="px-4 py-2.5 bg-fp-surface hover:bg-fp-primary-soft text-fp-primary-dark font-bold rounded-xl text-xs transition border border-fp-border flex items-center gap-1.5"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit</span>
            </Link>
          )}

          <WhatsAppShareMenu shipmentId={Number(shipment.id)} />
        </div>
      </div>

      {/* Movement & Route Ribbon */}
      <div className="bg-fp-surface border border-fp-border-light p-5 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[10px] text-fp-text-secondary uppercase tracking-widest font-bold">Origin</div>
            <div className="text-base font-bold text-fp-text-primary">{shipment.fromLocation}</div>
          </div>
          <ArrowRight className="w-5 h-5 text-fp-info shrink-0" />
          <div>
            <div className="text-[10px] text-fp-text-secondary uppercase tracking-widest font-bold">Destination</div>
            <div className="text-base font-bold text-fp-text-primary">{shipment.toLocation}</div>
          </div>
        </div>

        <div className="flex items-center gap-6 text-xs">
          <div>
            <div className="text-[10px] text-fp-text-secondary uppercase font-bold">Assigned Vehicle</div>
            <div className="font-mono font-bold text-fp-text-primary">{shipment.truckNo || "NOT ASSIGNED"}</div>
          </div>
          <div>
            <div className="text-[10px] text-fp-text-secondary uppercase font-bold">Invoice Ref</div>
            <div className="font-semibold text-fp-text-primary">{shipment.invoiceNo || "—"}</div>
          </div>
          <div>
            <div className="text-[10px] text-fp-text-secondary uppercase font-bold">Payment Terms</div>
            <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-bold border ${
              shipment.paymentTerm === PaymentTerm.Paid
                ? "bg-fp-primary-soft text-fp-success border-fp-primary-border"
                : shipment.paymentTerm === PaymentTerm.TBB
                ? "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-blue-200 dark:border-blue-800/40"
                : "bg-amber-50 dark:bg-amber-950/30 text-fp-accent border-amber-200 dark:border-amber-800/40"
            }`}>
              {shipment.paymentTerm === PaymentTerm.Paid ? "PAID" : shipment.paymentTerm === PaymentTerm.TBB ? "TO BE BILLED" : "TO PAY"}
            </span>
          </div>
        </div>
      </div>

      {/* Tracking Timeline Component */}
      <TrackingTimeline
        currentStatus={shipment.status}
        statusHistory={shipment.statusHistory || []}
      />

      {/* Sender & Receiver Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Consignor */}
        <div className="bg-fp-surface rounded-xl border border-fp-border-light p-5 shadow-xs space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary border-b border-fp-border-light pb-2 flex justify-between">
            <span>Consignor (Sender)</span>
            <span className="text-fp-primary font-semibold flex items-center gap-1">
              <Upload className="w-3 h-3" /> Origin
            </span>
          </div>
          <div className="text-base font-bold text-fp-text-primary">{shipment.consignorName}</div>
          {shipment.consignorGstNo && (
            <div className="text-xs text-fp-text-secondary">
              <strong className="text-fp-text-primary">GSTIN:</strong> <span className="font-mono font-bold text-fp-text-primary">{shipment.consignorGstNo}</span>
            </div>
          )}
          <div className="text-xs text-fp-text-secondary">
            <strong className="text-fp-text-primary">Mobile:</strong> {shipment.consignorMobile || "—"}
          </div>
          <div className="text-xs text-fp-text-secondary">
            <strong className="text-fp-text-primary">Address:</strong> {shipment.consignorAddress || "—"}
          </div>
        </div>

        {/* Consignee */}
        <div className="bg-fp-surface rounded-xl border border-fp-border-light p-5 shadow-xs space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary border-b border-fp-border-light pb-2 flex justify-between">
            <span>Consignee (Receiver)</span>
            <span className="text-fp-info font-semibold flex items-center gap-1">
              <Download className="w-3 h-3" /> Destination
            </span>
          </div>
          <div className="text-base font-bold text-fp-text-primary">{shipment.consigneeName}</div>
          {shipment.consigneeGstNo && (
            <div className="text-xs text-fp-text-secondary">
              <strong className="text-fp-text-primary">GSTIN:</strong> <span className="font-mono font-bold text-fp-text-primary">{shipment.consigneeGstNo}</span>
            </div>
          )}
          <div className="text-xs text-fp-text-secondary">
            <strong className="text-fp-text-primary">Mobile:</strong> {shipment.consigneeMobile || "—"}
          </div>
          <div className="text-xs text-fp-text-secondary">
            <strong className="text-fp-text-primary">Address:</strong> {shipment.consigneeAddress || "—"}
          </div>
        </div>
      </div>

      {/* Cargo Items Table */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-fp-background border-b border-fp-border-light text-fp-text-primary text-xs font-bold uppercase tracking-wider">
          Attached Cargo Goods ({shipment.items?.length || 0})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-fp-background border-b border-fp-border-light text-fp-text-secondary font-bold uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3 text-center w-12">#</th>
                <th className="px-4 py-3">Article / Package</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Weight (KG)</th>
                <th className="px-4 py-3 text-right">Rate (₹)</th>
                <th className="px-4 py-3 text-center">Quantity</th>
                <th className="px-4 py-3 text-right">Row Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fp-border-light">
              {shipment.items && shipment.items.length > 0 ? (
                shipment.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-fp-primary-wash">
                    <td className="px-4 py-2.5 text-center font-bold text-fp-text-muted">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-semibold text-fp-text-primary">{item.article || "—"}</td>
                    <td className="px-4 py-2.5 text-fp-text-secondary">{item.description || "—"}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-fp-text-primary">{item.weight || 0}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-fp-text-primary">₹{(item.rate || 0).toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-center font-medium text-fp-text-primary">{item.quantity || 1}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-fp-text-primary">
                      ₹{(item.totalAmount || 0).toFixed(2)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-fp-text-muted">
                    No cargo line items specified
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Invoices & Attached Documents */}
      <div className="bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 p-5 rounded-2xl shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary flex items-center gap-2 border-b border-fp-border-light dark:border-slate-800 pb-3 mb-3">
          <Receipt className="w-4 h-4 text-fp-primary" />
          Customer Invoices &amp; Documents ({shipment.invoiceReferences?.length || 0})
        </h3>
        {shipment.invoiceReferences && shipment.invoiceReferences.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase text-fp-text-secondary text-left">
                  <th className="py-2 px-2 font-bold">Invoice No</th>
                  <th className="py-2 px-2 font-bold">Date</th>
                  <th className="py-2 px-2 font-bold">Goods Value</th>
                  <th className="py-2 px-2 font-bold">E-Way Bill</th>
                  <th className="py-2 px-2 font-bold">Type</th>
                  <th className="py-2 px-2 font-bold text-center">Document</th>
                </tr>
              </thead>
              <tbody>
                {shipment.invoiceReferences.map((inv, idx) => {
                  const rowKey = inv.id ?? -(idx + 1);
                  const hasDoc = !!(inv.documentPath || inv.documentUrl);
                  return (
                    <tr key={rowKey} className="border-t border-fp-primary-wash dark:border-slate-800">
                      <td className="py-2 px-2 font-bold text-fp-text-primary dark:text-white">{inv.customerInvoiceNo || "—"}</td>
                      <td className="py-2 px-2 text-fp-text-secondary">{inv.customerInvoiceDate ? String(inv.customerInvoiceDate).split("T")[0] : "—"}</td>
                      <td className="py-2 px-2 font-mono text-fp-text-primary dark:text-slate-200">₹{Number(inv.declaredGoodsValue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-2 text-fp-text-secondary">{inv.ewayBillNo || "—"}</td>
                      <td className="py-2 px-2 text-fp-text-secondary">{inv.documentType || "—"}</td>
                      <td className="py-2 px-2 text-center">
                        {hasDoc ? (
                          <button
                            type="button"
                            onClick={() => viewDocument(inv)}
                            disabled={docLoadingId === rowKey}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 bg-fp-primary-soft dark:bg-slate-800 hover:bg-fp-border dark:hover:bg-slate-700 border border-fp-border dark:border-slate-700 rounded-lg text-fp-primary-dark dark:text-fp-primary text-xs font-bold transition cursor-pointer disabled:opacity-50"
                            title="View attached document"
                          >
                            {docLoadingId === rowKey ? (
                              <span className="w-3.5 h-3.5 rounded-full border-2 border-fp-primary border-b-transparent animate-spin" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                            <span>View</span>
                          </button>
                        ) : (
                          <span className="text-fp-text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-fp-text-muted">No customer invoices attached to this bilty.</div>
        )}
      </div>

      {/* Financial Ledger & Dynamic Charges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Dynamic Charges List */}
        <div className="bg-fp-surface rounded-xl border border-fp-border-light p-5 shadow-xs space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary border-b border-fp-border-light pb-2 flex justify-between">
            <span>Ancillary Charges & Line Items</span>
            <span className="text-fp-primary font-semibold">{shipment.chargeItems?.length || 0} Added</span>
          </div>

          {shipment.chargeItems && shipment.chargeItems.length > 0 ? (
            <div className="divide-y divide-fp-border-light text-xs">
              {shipment.chargeItems.map((c, i) => (
                <div key={i} className="py-2.5 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-fp-text-primary">{c.chargeName}</span>
                    {c.isTaxable && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-fp-primary-soft text-fp-primary-dark font-bold border border-fp-border">
                        Taxable
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-bold text-fp-text-primary">₹{(c.amount || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-fp-text-muted py-4 text-center">No extra charges attached.</div>
          )}

          {shipment.remarks && (
            <div className="mt-3 p-3 bg-fp-background rounded-lg border border-fp-border-light text-xs text-fp-text-secondary">
              <strong className="text-fp-text-primary">Operational Notes:</strong> {shipment.remarks}
            </div>
          )}
        </div>

        {/* Grand Total Ledger */}
        <div className="bg-fp-background rounded-2xl p-5 border border-fp-border-light shadow-xs space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary border-b border-fp-border-light pb-2 flex justify-between">
            <span>Financial Breakdown</span>
            <span>INR (₹)</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-fp-text-secondary">
              <span>Base Freight:</span>
              <span className="font-mono font-bold text-fp-text-primary">₹{(shipment.totalFreight || 0).toFixed(2)}</span>
            </div>

            <div className="flex justify-between text-fp-text-secondary">
              <span>Other Charges Subtotal:</span>
              <span className="font-mono font-bold text-fp-text-primary">₹{(shipment.totalOtherCharges || 0).toFixed(2)}</span>
            </div>

            {shipment.totalTaxAmount ? (
              <div className="flex justify-between text-fp-text-secondary">
                <span>Total GST / Tax:</span>
                <span className="font-mono font-bold text-fp-success">₹{(shipment.totalTaxAmount || 0).toFixed(2)}</span>
              </div>
            ) : null}

            <div className="pt-2 border-t border-fp-border flex justify-between items-center text-sm font-bold">
              <span className="text-fp-text-primary">Grand Total:</span>
              <span className="font-mono text-xl text-fp-primary">
                ₹{(shipment.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex justify-between text-xs text-fp-text-secondary pt-1">
              <span>Paid Amount:</span>
              <span className="font-mono text-fp-success font-semibold">₹{(shipment.paidAmount || 0).toFixed(2)}</span>
            </div>

            <div className="flex justify-between text-xs font-bold pt-1 border-t border-fp-border-light text-fp-accent">
              <span>Balance Due:</span>
              <span className="font-mono text-sm">₹{(shipment.dueAmount || 0).toFixed(2)}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-fp-border-light text-[11px] text-fp-text-secondary">
            <span className="font-semibold text-fp-text-primary">Amount in Words: </span>
            <span className="italic text-fp-text-secondary">{numberToWords(shipment.grandTotal || 0)}</span>
          </div>
        </div>
      </div>

      {/* Payments received (ledger) */}
      <div className="bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 p-5 rounded-2xl shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary flex items-center gap-2 border-b border-fp-border-light dark:border-slate-800 pb-3 mb-3">
          <Wallet className="w-4 h-4 text-fp-primary" />
          Payments Received — <span className="font-mono text-fp-primary">{shipment.shipmentNo}</span>
        </h3>
        {payments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase text-fp-text-secondary text-left">
                  <th className="py-2 px-2 font-bold">Date</th>
                  <th className="py-2 px-2 font-bold">Amount</th>
                  <th className="py-2 px-2 font-bold">Mode</th>
                  <th className="py-2 px-2 font-bold">Received via</th>
                  <th className="py-2 px-2 font-bold">Status</th>
                  <th className="py-2 px-2 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className={`border-t border-fp-primary-wash dark:border-slate-800 ${p.isReversed ? "opacity-60" : ""}`}>
                    <td className="py-2 px-2 text-fp-text-secondary">{p.paymentDate ? String(p.paymentDate).split("T")[0] : "—"}</td>
                    <td className={`py-2 px-2 font-mono font-bold ${p.isReversed ? "line-through text-fp-text-muted" : "text-fp-text-primary dark:text-white"}`}>
                      ₹{Number(p.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-2 text-fp-text-secondary">{p.paymentMode || "—"}</td>
                    <td className="py-2 px-2 text-fp-text-secondary">
                      {p.sourceLabel}
                      {p.referenceNo ? <span className="text-fp-text-muted"> · {p.referenceNo}</span> : null}
                    </td>
                    <td className="py-2 px-2">
                      {p.isReversed ? (
                        <span className="inline-flex flex-col">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-fp-text-muted">
                            <span className="w-1.5 h-1.5 rounded-full bg-fp-text-muted shrink-0" />
                            Reversed
                          </span>
                          {p.reversalReason ? (
                            <span className="text-[10px] text-fp-text-muted italic">
                              {p.reversalReason}{p.reversedAt ? ` · ${String(p.reversedAt).split("T")[0]}` : ""}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-fp-primary-dark dark:text-teal-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-fp-primary shrink-0" />
                          Received
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right">
                      {p.isReversed ? (
                        <span className="text-fp-text-muted">—</span>
                      ) : p.canReverseHere ? (
                        canReversePayments ? (
                          <button
                            type="button"
                            onClick={() => { setReverseTarget(p); setReverseReason(""); }}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/30 text-fp-error border border-fp-border-light dark:border-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                            title="Reverse this payment"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reverse</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-fp-text-muted">No edit access</span>
                        )
                      ) : (
                        <span className="text-[10px] text-fp-text-muted italic">reverse via the bill</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-fp-text-muted">No payments received against this GR yet.</div>
        )}
      </div>

      {/* Reverse Payment confirm — GR number shown so the user knows exactly what they're reversing */}
      {reverseTarget && (
        <div
          className="fixed inset-0 z-[1100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget && !reversing) setReverseTarget(null); }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 border border-fp-border-light dark:border-slate-800">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-rose-100 dark:bg-rose-500/15">
                <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6 text-fp-error" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white leading-snug">Reverse payment?</h2>
                <p className="mt-1 text-sm text-fp-text-secondary dark:text-slate-400 leading-relaxed">
                  Reversing <span className="font-bold text-fp-text-primary dark:text-white">₹{Number(reverseTarget.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>{" "}
                  ({reverseTarget.sourceLabel}) on GR <span className="font-mono font-bold text-fp-primary">{shipment.shipmentNo}</span>.
                  This restores the amount as due and may unlock the bilty for editing.
                </p>
              </div>
            </div>

            <label className="block text-xs font-bold text-fp-text-secondary mt-4 mb-1">Reason <span className="text-fp-error">*</span></label>
            <textarea
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              rows={2}
              placeholder="e.g. wrong amount entered, duplicate receipt…"
              className="w-full px-3 py-2 text-sm bg-fp-background dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-fp-primary focus:border-fp-primary text-fp-text-primary dark:text-white placeholder:text-fp-text-muted resize-none"
            />

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
              <button
                type="button"
                disabled={reversing}
                onClick={() => setReverseTarget(null)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm font-semibold text-center text-fp-text-secondary dark:text-slate-300 bg-transparent hover:bg-fp-background dark:hover:bg-slate-800 border border-fp-border-light dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reversing}
                onClick={submitReverse}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm font-semibold text-center text-white bg-fp-error hover:bg-red-600 dark:bg-red-400 rounded-lg transition cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
              >
                {reversing ? <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-b-transparent animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                <span>{reversing ? "Reversing…" : "Reverse payment"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Transition Modal */}
      {isStatusModalOpen && (
        <StatusTransitionModal
          shipment={shipment}
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          onSuccess={(updated) => {
            setShipment((prev) => (prev ? { ...prev, ...updated } : updated));
            fetchShipmentDetails(shipment.id);
          }}
        />
      )}

      {/* Print Options Modal */}
      <PrintOptionsModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        onPrint={(opts) => printShipment(shipment, opts)}
        title={`Print Bilty ${shipment.shipmentNo}`}
        subtitle="Pick which copies to print and how to arrange them."
      />

      {/* Attached Document Viewer — inline view (image or PDF), never a forced download */}
      {docView && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={closeDocView}
        >
          <div
            className="relative bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                <span className="font-bold text-xs text-slate-800 dark:text-white">{docView.title || "Attached Document"}</span>
              </div>
              <button
                type="button"
                onClick={closeDocView}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-950 min-h-[300px]">
              {docView.isImage ? (
                <img src={docView.url} alt={docView.title} className="max-h-[75vh] max-w-full object-contain rounded shadow-lg" />
              ) : (
                <iframe src={docView.url} title={docView.title} className="w-full h-[75vh] rounded bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShipmentDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-20">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-fp-primary mx-auto mb-3" />
            <p className="text-fp-text-secondary font-medium text-xs">Loading consignment...</p>
          </div>
        </div>
      }
    >
      <ShipmentDetailsContent />
    </Suspense>
  );
}
