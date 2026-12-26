"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { TripDto, TripStatus, TripExpenseType, PaymentTerm } from "@/types/tms";
import { tripService } from "services/tripService";
import { shipmentService } from "services/shipmentService";
import { Truck, Send, Flag, Fuel, Printer, X, FileText } from "lucide-react";
import { getTenantPrintProfile } from "@/utils/print/tenantProfile";

interface TripDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tripId: number | null;
  onUpdated: () => void;
  initialShowPrint?: boolean;
}

export default function TripDetailsModal({
  isOpen,
  onClose,
  tripId,
  onUpdated,
  initialShowPrint = false,
}: TripDetailsModalProps) {
  const [trip, setTrip] = useState<TripDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Expense form state
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseType, setExpenseType] = useState<TripExpenseType>(TripExpenseType.Fuel);
  const [expenseAmount, setExpenseAmount] = useState<number>(0);
  const [receiptNo, setReceiptNo] = useState("");
  const [expenseRemarks, setExpenseRemarks] = useState("");

  // Print Challan View
  const [showPrintView, setShowPrintView] = useState(false);

  useEffect(() => {
    if (isOpen && tripId) {
      loadTrip(tripId);
      if (initialShowPrint) {
        setShowPrintView(true);
      }
    } else {
      setTrip(null);
      setShowPrintView(false);
    }
  }, [isOpen, tripId, initialShowPrint]);

  const loadTrip = async (id: number) => {
    try {
      setLoading(true);
      setError("");
      const res = await tripService.getTripById(id);
      if (res && res.shipments && res.shipments.length > 0) {
        // Hydrate any shipment that might be missing consignee or payment term info
        const enrichedShipments = await Promise.all(
          res.shipments.map(async (shp) => {
            if ((!shp.consigneeName || shp.paymentTerm === undefined) && shp.shipmentId) {
              try {
                const fullRes = await shipmentService.getShipmentById(shp.shipmentId);
                const fullShipment = fullRes?.data;
                if (fullShipment) {
                  return {
                    ...shp,
                    consigneeName: fullShipment.consigneeName || shp.consigneeName,
                    consignorName: fullShipment.consignorName || shp.consignorName,
                    paymentTerm: fullShipment.paymentTerm !== undefined ? (fullShipment.paymentTerm as any) : shp.paymentTerm,
                    paymentTermName: (fullShipment as any).paymentTermName || shp.paymentTermName,
                    fromLocation: fullShipment.fromLocation || shp.fromLocation,
                    toLocation: fullShipment.toLocation || shp.toLocation,
                  };
                }
              } catch (e) {
                console.warn("Could not fetch bilty details for shipment", shp.shipmentId, e);
              }
            }
            return shp;
          })
        );
        res.shipments = enrichedShipments;
      }
      setTrip(res);
    } catch (err: any) {
      console.error("Load trip error:", err);
      setError(err?.message || "Failed to load LR / Truck Challan.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleDispatch = async () => {
    if (!trip) return;
    if (!confirm(`Dispatch Truck Challan ${trip.tripNo}? All loaded consignments will automatically transition to "In Transit".`)) return;

    try {
      setActionLoading(true);
      await tripService.dispatchTrip(trip.id);
      loadTrip(trip.id);
      onUpdated();
    } catch (err: any) {
      alert(err?.message || "Failed to dispatch trip.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleArrive = async () => {
    if (!trip) return;
    const endOdo = prompt("Enter ending odometer reading (Km):", trip.startOdometer?.toString() || "0");
    if (endOdo === null) return;

    try {
      setActionLoading(true);
      await tripService.arriveTrip(trip.id, parseFloat(endOdo) || undefined);
      loadTrip(trip.id);
      onUpdated();
    } catch (err: any) {
      alert(err?.message || "Failed to record arrival.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip || !expenseAmount || expenseAmount <= 0) return;

    try {
      setActionLoading(true);
      await tripService.addExpense(trip.id, {
        expenseType,
        amount: Number(expenseAmount),
        receiptNo: receiptNo.trim() || undefined,
        remarks: expenseRemarks.trim() || undefined,
      });
      setShowExpenseForm(false);
      setExpenseAmount(0);
      setReceiptNo("");
      setExpenseRemarks("");
      loadTrip(trip.id);
      onUpdated();
    } catch (err: any) {
      alert(err?.message || "Failed to record on-road expense.");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: TripStatus) => {
    switch (status) {
      case TripStatus.Dispatched:
      case TripStatus.InTransit:
        return { text: "IN TRANSIT", class: "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-fp-info/30" };
      case TripStatus.Arrived:
        return { text: "ARRIVED", class: "bg-fp-primary-soft text-fp-primary-dark border-fp-primary/30" };
      case TripStatus.Completed:
        return { text: "COMPLETED", class: "bg-fp-primary-soft text-fp-success border-fp-success/30" };
      case TripStatus.Cancelled:
        return { text: "CANCELLED", class: "bg-red-50 dark:bg-red-950/30 text-fp-error border-fp-error/30" };
      default:
        return { text: "LOADING / DRAFT", class: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-fp-accent/30" };
    }
  };

  const totalLoadedPackages = trip?.shipments?.reduce((sum, s) => sum + (s.loadedPackages || 1), 0) || trip?.totalPackages || 0;
  const totalFreight = trip?.shipments?.reduce((sum, s) => sum + (Number(s.freightAmount) || 0), 0) || trip?.totalFreightRevenue || 0;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto ${
        showPrintView
          ? "print:static print:block print:p-0 print:m-0 print:w-full print:bg-white print:overflow-visible"
          : ""
      }`}
    >
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-fp-border dark:border-slate-800 w-full max-w-4xl overflow-hidden my-6 animate-in fade-in zoom-in duration-200 ${
          showPrintView ? "print:hidden" : ""
        }`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="p-1.5 bg-fp-primary-soft text-fp-primary rounded-lg">
              <Truck className="w-5 h-5 text-fp-primary" />
            </span>
            <div>
              <h2 className="text-base font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
                <span>Manifest & Truck Challan:</span>
                <span className="font-mono text-fp-primary font-black">
                  {trip?.tripNo || "Loading..."}
                </span>
              </h2>
              <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
                Route: <span className="font-semibold">{trip?.originLocationName || "Origin"}</span> →{" "}
                <span className="font-semibold">{trip?.destinationLocationName || "Destination"}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-fp-text-muted hover:text-fp-text-primary dark:hover:text-white p-1.5 rounded-lg hover:bg-fp-background dark:hover:bg-slate-800 transition cursor-pointer font-bold"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {loading ? (
            <div className="p-16 text-center text-fp-text-muted text-xs">Loading truck challan...</div>
          ) : error ? (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 text-fp-error text-xs font-semibold rounded-xl border border-red-200 dark:border-red-800/40">{error}</div>
          ) : trip ? (
            <>
              {/* Overview Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-fp-background dark:bg-slate-800/40 rounded-xl border border-fp-border-light dark:border-slate-700 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-fp-text-muted">Assigned Lorry</p>
                  <p className="font-mono font-black text-fp-text-primary dark:text-white text-sm mt-0.5">
                    {trip.vehicleNo}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-fp-text-muted">Driver & Crew</p>
                  <p className="font-bold text-fp-text-primary dark:text-slate-200 mt-0.5">
                    {trip.driverName || "—"}
                  </p>
                  {trip.driverMobile && (
                    <p className="text-[10px] text-fp-text-muted font-mono">{trip.driverMobile}</p>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-fp-text-muted">Dispatch Status</p>
                  <span
                    className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded-md mt-0.5 ${
                      getStatusBadge(trip.status).class
                    }`}
                  >
                    {getStatusBadge(trip.status).text}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-fp-text-muted">Net Profit Margin</p>
                  <p className="font-mono font-black text-fp-success text-sm mt-0.5">
                    ₹
                    {trip.netProfitMargin?.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    }) || "0.00"}
                  </p>
                </div>
              </div>

              {/* Action Buttons Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 rounded-xl shadow-2xs">
                <div className="flex flex-wrap items-center gap-2">
                  {trip.status === TripStatus.Draft || trip.status === TripStatus.Loading ? (
                    <button
                      onClick={handleDispatch}
                      disabled={actionLoading}
                      className="btn-primary"
                    >
                      <Send className="w-4 h-4" />
                      <span>Dispatch Truck (Mark In Transit)</span>
                    </button>
                  ) : null}

                  {trip.status === TripStatus.Dispatched || trip.status === TripStatus.InTransit ? (
                    <button
                      onClick={handleArrive}
                      disabled={actionLoading}
                      className="btn-primary"
                    >
                      <Flag className="w-4 h-4" />
                      <span>Mark Hub Arrival (Out For Delivery)</span>
                    </button>
                  ) : null}

                  <button
                    onClick={() => setShowExpenseForm(!showExpenseForm)}
                    className="btn-secondary"
                  >
                    <Fuel className="w-4 h-4 text-fp-primary" />
                    <span>+ Record Expense</span>
                  </button>
                </div>

                {/* Print Pink Challan Button */}
                <button
                  type="button"
                  onClick={() => setShowPrintView(true)}
                  className="px-4 py-2 bg-pink-100 hover:bg-pink-200 text-pink-900 border border-pink-300 font-bold rounded-lg text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Pink Truck Challan</span>
                </button>
              </div>

              {/* Expense Logging Form */}
              {showExpenseForm && (
                <form
                  onSubmit={handleAddExpense}
                  className="p-4 bg-blue-50/50 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 rounded-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                      Record On-Road Expense (Fuel, Toll, Allowance)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowExpenseForm(false)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Expense Type
                      </label>
                      <select
                        value={expenseType}
                        onChange={(e) => setExpenseType(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold"
                      >
                        <option value={TripExpenseType.Fuel}>Fuel / Diesel</option>
                        <option value={TripExpenseType.Toll}>Toll Tax / Fastag</option>
                        <option value={TripExpenseType.DriverAllowance}>Driver Daily Allowance</option>
                        <option value={TripExpenseType.PoliceKharcha}>Police / Road Kharcha</option>
                        <option value={TripExpenseType.VehicleRepair}>Vehicle Repair / Tyre</option>
                        <option value={TripExpenseType.LoadingCharges}>Loading / Hamali</option>
                        <option value={TripExpenseType.UnloadingCharges}>Unloading</option>
                        <option value={TripExpenseType.Misc}>Miscellaneous</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        step="any"
                        min="1"
                        placeholder="0.00"
                        value={expenseAmount === 0 ? "" : expenseAmount}
                        onChange={(e) => setExpenseAmount(parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Receipt / Bill Ref
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. PUMP-892"
                        value={receiptNo}
                        onChange={(e) => setReceiptNo(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Remarks
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 50L diesel at Varanasi"
                        value={expenseRemarks}
                        onChange={(e) => setExpenseRemarks(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="btn-primary h-9 min-w-[120px] text-xs"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              {/* Loaded Bilties Table */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300 mb-2 flex items-center justify-between">
                  <span>Loaded Bilties on Truck ({trip.shipments?.length || 0})</span>
                  <span className="font-mono text-fp-primary">
                    Total Packages: {totalLoadedPackages} | Freight: ₹{totalFreight.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </h3>
                <div className="border border-fp-border-light dark:border-slate-700 rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-fp-background dark:bg-slate-800 border-b border-fp-border-light dark:border-slate-700 text-[10px] font-bold text-fp-text-secondary dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-2.5 px-3">Bilty / GR No</th>
                        <th className="py-2.5 px-3">Consignee</th>
                        <th className="py-2.5 px-3 text-center">Type</th>
                        <th className="py-2.5 px-3">Loaded Weight</th>
                        <th className="py-2.5 px-3">Packages</th>
                        <th className="py-2.5 px-3 text-right">Freight (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                      {trip.shipments && trip.shipments.length > 0 ? (
                        trip.shipments.map((shp) => (
                          <tr key={shp.id} className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-3 font-mono font-bold text-fp-primary">
                              {shp.shipmentNo}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-fp-text-primary dark:text-slate-200">
                              {shp.consigneeName || "—"}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-[10px]">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {shp.paymentTermName || (Number(shp.freightAmount) > 0 ? "ToPay" : "Paid")}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-semibold">{shp.loadedWeight} Kg</td>
                            <td className="py-2.5 px-3">{shp.loadedPackages} PKGS</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-fp-text-primary dark:text-white">
                              ₹{(Number(shp.freightAmount) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="py-4 text-center text-fp-text-muted">
                            No Bilties loaded on this Challan yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* On-Road Expenses Ledger */}
              {trip.expenses && trip.expenses.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300 mb-2">
                    On-Road Expense Audit Trail
                  </h3>
                  <div className="border border-fp-border-light dark:border-slate-700 rounded-xl overflow-hidden divide-y divide-fp-border-light dark:divide-slate-800 text-xs">
                    {trip.expenses.map((exp) => (
                      <div
                        key={exp.id}
                        className="p-3 bg-fp-background dark:bg-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-bold text-fp-text-primary dark:text-white">
                            {exp.expenseTypeName || "Expense"}
                          </p>
                          <p className="text-[10px] text-fp-text-secondary">
                            {exp.expenseDate ? exp.expenseDate.split("T")[0] : ""}{" "}
                            {exp.receiptNo ? `• Ref: ${exp.receiptNo}` : ""}{" "}
                            {exp.remarks ? `• ${exp.remarks}` : ""}
                          </p>
                        </div>
                        <div className="text-right font-mono font-bold text-fp-error text-sm">
                          - ₹{exp.amount}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-fp-border-light dark:border-slate-800 flex justify-between items-center bg-white dark:bg-slate-900">
          <div className="text-xs text-fp-text-secondary">
            Created: {trip?.tripDate ? trip.tripDate.split("T")[0] : ""}
          </div>
          <button
            onClick={onClose}
            className="btn-secondary"
          >
            Close
          </button>
        </div>
      </div>

      {/* Printable Pink Truck Challan Modal (Portaled directly to document.body for clean print isolation) */}
      {mounted && showPrintView && trip && createPortal(
        <div
          id="challan-print-portal"
          data-print-portal="true"
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs overflow-y-auto print:static print:block print:p-0 print:m-0 print:w-full print:bg-white print:overflow-visible"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-4xl w-full p-6 text-slate-900 dark:text-slate-100 space-y-4 max-h-[92vh] overflow-y-auto print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:rounded-none print:block">
            {/* Global Print Styles for Perfect Top-of-Page A4 Rendering */}
            <style jsx global>{`
              @media print {
                @page {
                  size: A4 portrait;
                  margin: 6mm 8mm;
                }

                /* HIDE ALL OTHER ELEMENTS IN DOCUMENT BODY EXCEPT THE CHALLAN PRINT PORTAL */
                body > *:not(#challan-print-portal) {
                  display: none !important;
                }

                html, body {
                  margin: 0 !important;
                  padding: 0 !important;
                  background: #ffffff !important;
                  height: auto !important;
                  min-height: 0 !important;
                  overflow: visible !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }

                #challan-print-portal {
                  position: static !important;
                  display: block !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  width: 100% !important;
                  background: #ffffff !important;
                  overflow: visible !important;
                }

                #challan-print-portal > div {
                  max-height: none !important;
                  overflow: visible !important;
                  border: none !important;
                  box-shadow: none !important;
                  padding: 0 !important;
                  margin: 0 !important;
                  width: 100% !important;
                  border-radius: 0 !important;
                }

                .pink-challan-slip {
                  width: 100% !important;
                  max-width: 100% !important;
                  margin: 0 !important;
                  box-sizing: border-box !important;
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                  background: #ffffff !important;
                  color: #000000 !important;
                  border: 2px solid #000000 !important;
                }

                /* High contrast print optimization: crisp deep black text, borders & clean white background */
                .pink-challan-slip * {
                  color: #000000 !important;
                  border-color: #000000 !important;
                }

                .pink-challan-slip table {
                  background: #ffffff !important;
                  border: 1px solid #000000 !important;
                }

                .pink-challan-slip thead tr {
                  background: #f1f5f9 !important;
                  border-bottom: 2px solid #000000 !important;
                }

                .pink-challan-slip tfoot tr {
                  background: #f1f5f9 !important;
                  border-top: 2px solid #000000 !important;
                }

                .pink-challan-slip .bg-white\/80,
                .pink-challan-slip .bg-white\/70,
                .pink-challan-slip .bg-rose-200\/50,
                .pink-challan-slip .bg-rose-100 dark:bg-rose-950/40\/70,
                .pink-challan-slip .bg-rose-200\/90,
                .pink-challan-slip .bg-rose-200\/80 {
                  background: #ffffff !important;
                }
              }
            `}</style>

            {/* Top Toolbar */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 print:hidden">
              <span className="font-bold text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-rose-600" /> Print Preview: Authentic Pink Truck Challan Slip
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary h-9 min-w-[120px] text-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Challan Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintView(false)}
                  className="btn-secondary h-9 min-w-[80px] text-xs flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Pink Challan Slip Layout (Dynamic Client Branding) */}
            {(() => {
              const profile = getTenantPrintProfile();

              const getPaymentTermLabel = (term?: PaymentTerm | number | string, termName?: string, freight?: number) => {
                if (term === PaymentTerm.TBB || termName === "TBB" || term === 2 || term === "2") return "TBB";
                if (term === PaymentTerm.Paid || termName === "Paid" || term === 1 || term === "1") return "PAID";
                if (term === PaymentTerm.ToPay || termName === "ToPay" || term === 0 || term === "0") return "TO PAY";
                return (Number(freight) || 0) > 0 ? "TO PAY" : "PAID";
              };

              const tbbShipments = trip.shipments?.filter(s => getPaymentTermLabel(s.paymentTerm, s.paymentTermName, s.freightAmount) === "TBB") || [];
              const toPayShipments = trip.shipments?.filter(s => getPaymentTermLabel(s.paymentTerm, s.paymentTermName, s.freightAmount) === "TO PAY") || [];
              const paidShipments = trip.shipments?.filter(s => getPaymentTermLabel(s.paymentTerm, s.paymentTermName, s.freightAmount) === "PAID") || [];

              const tbbCount = tbbShipments.length;
              const tbbTotal = tbbShipments.reduce((sum, s) => sum + (Number(s.freightAmount) || 0), 0);

              const toPayCount = toPayShipments.length;
              const toPayTotal = toPayShipments.reduce((sum, s) => sum + (Number(s.freightAmount) || 0), 0);

              const paidCount = paidShipments.length;
              const paidTotal = paidShipments.reduce((sum, s) => sum + (Number(s.freightAmount) || 0), 0);

              return (
                <div className="pink-challan-slip bg-[#ffe4e6] border-2 border-rose-400 p-6 rounded-xl space-y-4 font-sans text-rose-950 print:p-4 print:border-2 print:rounded-none">
                  {/* Slip Header with Top-Left Organization Logo (just like Bilty) */}
                  <div className="border-b-2 border-rose-400 pb-3 flex items-start justify-between gap-4">
                    {/* Top Left: Logo & Company Branding */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      {profile.logoUrl ? (
                        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-fp-surface border-2 border-rose-300 rounded-xl flex items-center justify-center p-1.5 overflow-hidden shrink-0 shadow-2xs">
                          <img
                            src={profile.logoUrl}
                            alt="Logo"
                            className="max-w-full max-h-full object-contain"
                            onError={(e) => {
                              (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                            }}
                          />
                        </div>
                      ) : null}
                      <div className="text-left">
                        <span className="inline-block px-2 py-0.5 bg-rose-200/90 text-rose-950 font-black text-[10px] tracking-wider rounded border border-rose-400 uppercase mb-1">
                          TRUCK CHALLAN / LORRY DISPATCH MANIFEST
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-black text-rose-900 tracking-tight leading-tight">
                          {profile.companyName || "KESHRI TRANSPORT"}
                        </h2>
                        {profile.tagline && (
                          <p className="text-xs font-bold text-rose-800">
                            {profile.tagline}
                          </p>
                        )}
                        <p className="text-xs font-semibold text-rose-800 mt-0.5">
                          {profile.address || "ZERO MILE, PAHARI, PATNA-7"}
                          {profile.phone ? ` • Ph: ${profile.phone}` : ""}
                          {profile.panNumber ? ` • PAN: ${profile.panNumber}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Top Right: Challan Quick Meta */}
                    <div className="text-right shrink-0 bg-white/80 border border-rose-300 px-3 py-2 rounded-lg">
                      <div className="text-[10px] font-bold text-rose-700 uppercase">CHALLAN NUMBER</div>
                      <div className="font-mono font-black text-base text-rose-950">{trip.tripNo}</div>
                      <div className="text-[11px] font-bold text-rose-800 mt-0.5">
                        Date: {trip.tripDate ? trip.tripDate.split("T")[0] : ""}
                      </div>
                    </div>
                  </div>

                  {/* Challan Meta Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b-2 border-rose-300 pb-3">
                    <div>
                      <span className="font-bold text-rose-800">Challan No: </span>
                      <span className="font-mono font-black text-sm">{trip.tripNo}</span>
                    </div>
                    <div>
                      <span className="font-bold text-rose-800">Date: </span>
                      <span className="font-bold">{trip.tripDate ? trip.tripDate.split("T")[0] : ""}</span>
                    </div>
                    <div>
                      <span className="font-bold text-rose-800">Lorry No: </span>
                      <span className="font-mono font-black text-sm">{trip.vehicleNo}</span>
                    </div>
                    <div>
                      <span className="font-bold text-rose-800">Driver Name: </span>
                      <span className="font-bold">{trip.driverName || "—"}</span>
                    </div>

                    <div className="col-span-2">
                      <span className="font-bold text-rose-800">From Hub: </span>
                      <span className="font-bold">{trip.originLocationName || profile.address || "Zero Mile, Pahari"}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="font-bold text-rose-800">Destination Route To: </span>
                      <span className="font-bold">{trip.destinationLocationName || "—"}</span>
                    </div>
                  </div>

                  {/* Bilties Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse border border-rose-400 bg-white/70">
                      <thead>
                        <tr className="bg-rose-200/80 border-b border-rose-400 text-rose-950 font-black text-[11px]">
                          <th className="py-2 px-2 border-r border-rose-300 w-8 text-center">Sl.</th>
                          <th className="py-2 px-3 border-r border-rose-300 min-w-[90px]">Bill No.</th>
                          <th className="py-2 px-2 border-r border-rose-300 text-center w-14">Qty.</th>
                          <th className="py-2 px-3 border-r border-rose-300 min-w-[90px]">From</th>
                          <th className="py-2 px-3 border-r border-rose-300 text-right min-w-[90px]">Freight</th>
                          <th className="py-2 px-3 border-r border-rose-300 text-center min-w-[90px]">Freight Paid</th>
                          <th className="py-2 px-3 border-r border-rose-300 min-w-[140px]">Consignee Name</th>
                          <th className="py-2 px-3 min-w-[100px]">Remark</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-300">
                        {trip.shipments && trip.shipments.length > 0 ? (
                          trip.shipments.map((shp, idx) => {
                            const termLabel = getPaymentTermLabel(shp.paymentTerm, shp.paymentTermName, shp.freightAmount);
                            return (
                              <tr key={shp.id} className="hover:bg-white transition">
                                <td className="py-1.5 px-2 text-center font-bold border-r border-rose-300">{idx + 1}</td>
                                <td className="py-1.5 px-3 font-mono font-bold border-r border-rose-300">{shp.shipmentNo}</td>
                                <td className="py-1.5 px-2 text-center font-bold border-r border-rose-300">{shp.loadedPackages || 1}</td>
                                <td className="py-1.5 px-3 border-r border-rose-300">{shp.fromLocation || trip.originLocationName || "Pahari"}</td>
                                <td className="py-1.5 px-3 text-right font-mono font-bold border-r border-rose-300">
                                  ₹{(Number(shp.freightAmount) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </td>
                                <td className="py-1.5 px-3 text-center border-r border-rose-300 font-bold text-[10px]">
                                  <span className={
                                    termLabel === "TBB"
                                      ? "text-blue-900 font-extrabold"
                                      : termLabel === "PAID"
                                      ? "text-emerald-900 font-extrabold"
                                      : "text-rose-950 font-extrabold"
                                  }>
                                    {termLabel}
                                  </span>
                                </td>
                                <td className="py-1.5 px-3 font-bold border-r border-rose-300 truncate max-w-[180px]">
                                  {shp.consigneeName || "—"}
                                </td>
                                <td className="py-1.5 px-3 text-slate-700">
                                  {shp.remarks || ""}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={8} className="py-4 text-center text-rose-400">
                              No Bilties listed
                            </td>
                          </tr>
                        )}
                      </tbody>
                      {/* Grand Total Row */}
                      <tfoot>
                        <tr className="bg-rose-200/90 font-black border-t-2 border-rose-400 text-rose-950">
                          <td className="py-2 px-2 text-center border-r border-rose-300"></td>
                          <td className="py-2 px-3 border-r border-rose-300 uppercase tracking-wider font-black">
                            Grand Total
                          </td>
                          <td className="py-2 px-2 text-center font-mono border-r border-rose-300 font-black">
                            {totalLoadedPackages}
                          </td>
                          <td className="py-2 px-3 border-r border-rose-300"></td>
                          <td className="py-2 px-3 text-right font-mono border-r border-rose-300 font-black text-rose-950">
                            ₹{totalFreight.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-2 px-3 border-r border-rose-300"></td>
                          <td className="py-2 px-3 border-r border-rose-300"></td>
                          <td className="py-2 px-3"></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Challan Footer & Signature Blocks (Cash & Fuel Advance + TBB, ToPay, Paid Breakdowns) */}
                  <div className="pt-3 border-t-2 border-rose-400 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs font-bold text-rose-900 bg-rose-200/50 p-2.5 rounded-lg border border-rose-300">
                      <div>
                        <span className="text-rose-700 block text-[10px] uppercase">Total Packages</span>
                        <span className="font-mono text-sm font-black">{totalLoadedPackages} PKGS</span>
                      </div>
                      <div>
                        <span className="text-rose-700 block text-[10px] uppercase">Cash Advance</span>
                        <span className="font-mono text-sm font-black">₹{(trip.driverAdvanceCash || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div>
                        <span className="text-rose-700 block text-[10px] uppercase">Fuel / Diesel Advance</span>
                        <span className="font-mono text-sm font-black">₹{(trip.driverAdvanceFuel || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="bg-rose-100/70 dark:bg-rose-950/40 p-1.5 rounded border border-rose-300">
                        <span className="text-rose-800 block text-[10px] uppercase font-bold">TBB</span>
                        <span className="font-mono text-sm font-black text-rose-950 block mt-0.5">
                          ₹{tbbTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="bg-rose-100/70 dark:bg-rose-950/40 p-1.5 rounded border border-rose-300">
                        <span className="text-rose-800 block text-[10px] uppercase font-bold">ToPay</span>
                        <span className="font-mono text-sm font-black text-rose-950 block mt-0.5">
                          ₹{toPayTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="bg-rose-100/70 dark:bg-rose-950/40 p-1.5 rounded border border-rose-300">
                        <span className="text-rose-800 block text-[10px] uppercase font-bold">Paid</span>
                        <span className="font-mono text-sm font-black text-rose-950 block mt-0.5">
                          ₹{paidTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 pt-8 text-xs font-bold text-center">
                      <div className="border-t border-rose-800 mx-6 pt-1">
                        Driver Signature / Thumb Impression
                      </div>
                      <div className="border-t border-rose-800 mx-6 pt-1">
                        For {profile.companyName || "Keshri Transport"} (Booking Incharge)
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
