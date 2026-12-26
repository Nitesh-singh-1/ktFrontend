"use client";

import React, { useState, useEffect } from "react";
import { ShipmentChargeItem, PaymentTerm, TaxTreatment } from "@/types/shipment";
import { numberToWords } from "@/utils/numberToWords";
import { IndianRupee, Zap, X, Building2, MapPin, CheckCircle2, FileText, Plus, Clock } from "lucide-react";

interface DynamicChargesTableProps {
  totalFreight: number;
  onTotalFreightChange: (val: number) => void;
  chargeItems: ShipmentChargeItem[];
  onChargeItemsChange: (items: ShipmentChargeItem[]) => void;
  taxTreatment: TaxTreatment;
  totalTaxAmount: number;
  onTotalTaxAmountChange: (val: number) => void;
  paymentTerm: PaymentTerm;
  onPaymentTermChange: (val: PaymentTerm) => void;
  paidAmount: number;
  onPaidAmountChange: (val: number) => void;
  isSpotPayment?: boolean;
  onIsSpotPaymentChange?: (val: boolean) => void;
  paymentMode?: string;
  onPaymentModeChange?: (val: string) => void;
  paymentReference?: string;
  onPaymentReferenceChange?: (val: string) => void;
  fromLocation?: string;
  toLocation?: string;
  // Used for intra- vs inter-state decision. First 2 chars of a GSTIN = GST
  // state code per Indian GST law. Falls back to intra when either is missing.
  consignorGstNo?: string;
  consigneeGstNo?: string;
  // Authoritative supplier state code — resolved from the Booking Location's
  // GST Registration. When this is a valid 2-char code it OVERRIDES the
  // consignor-GSTIN prefix as the supplier side of the intra/inter decision,
  // because the bilty is issued under this registration's GSTIN regardless
  // of what GSTIN the consignor party happens to carry.
  supplierStateCode?: string;
  disabled?: boolean;
}

const COMMON_PRESETS = [
  { name: "Hamali", defaultAmount: 100, isTaxable: false },
  { name: "D.D. Char (Door Delivery)", defaultAmount: 150, isTaxable: false },
  { name: "St. Char (Stationery)", defaultAmount: 20, isTaxable: false },
  { name: "S. Char (Surcharge)", defaultAmount: 50, isTaxable: false },
  { name: "Unloading Charge", defaultAmount: 0, isTaxable: false },
  { name: "FOV / Insurance", defaultAmount: 0, isTaxable: true },
];

const GST_RATES = [
  { rate: 0, label: "0% (Exempt)" },
  { rate: 5, label: "5% (GTA Standard)" },
  { rate: 12, label: "12% (With ITC)" },
  { rate: 18, label: "18% (Courier/Express)" },
];

export default function DynamicChargesTable({
  totalFreight,
  onTotalFreightChange,
  chargeItems,
  onChargeItemsChange,
  taxTreatment,
  totalTaxAmount,
  onTotalTaxAmountChange,
  paymentTerm,
  onPaymentTermChange,
  paidAmount,
  onPaidAmountChange,
  isSpotPayment = true,
  onIsSpotPaymentChange,
  paymentMode = "Cash",
  onPaymentModeChange,
  paymentReference = "",
  onPaymentReferenceChange,
  fromLocation = "",
  toLocation = "",
  consignorGstNo = "",
  consigneeGstNo = "",
  supplierStateCode = "",
  disabled = false,
}: DynamicChargesTableProps) {
  const [selectedGstRate, setSelectedGstRate] = useState<number | null>(5);
  const [customGstRate, setCustomGstRate] = useState<string>("5");
  const [chargeAmountInputs, setChargeAmountInputs] = useState<Record<number, string>>({});
  const [paidAmountInput, setPaidAmountInput] = useState<string>(
    paidAmount > 0 ? paidAmount.toString() : ""
  );
  const [taxAmountInput, setTaxAmountInput] = useState<string>(
    totalTaxAmount > 0 ? totalTaxAmount.toString() : ""
  );
  const [baseFreightInput, setBaseFreightInput] = useState<string>(
    totalFreight > 0 ? totalFreight.toString() : ""
  );

  useEffect(() => {
    if (totalFreight !== parseFloat(baseFreightInput) && !isNaN(totalFreight)) {
      setBaseFreightInput(totalFreight > 0 ? totalFreight.toString() : "");
    }
  }, [totalFreight]);

  useEffect(() => {
    if (paidAmount !== parseFloat(paidAmountInput) && !isNaN(paidAmount)) {
      setPaidAmountInput(paidAmount > 0 ? paidAmount.toString() : "");
    }
  }, [paidAmount]);

  useEffect(() => {
    if (totalTaxAmount !== parseFloat(taxAmountInput) && !isNaN(totalTaxAmount)) {
      setTaxAmountInput(totalTaxAmount > 0 ? totalTaxAmount.toString() : "");
    }
  }, [totalTaxAmount]);

  const handleAddCharge = (name = "", amount = 0, isTaxable = false) => {
    const newCharge: ShipmentChargeItem = {
      chargeName: name,
      amount,
      isTaxable,
    };
    onChargeItemsChange([...chargeItems, newCharge]);
  };

  const handleAddPreset = (preset: { name: string; defaultAmount: number; isTaxable: boolean }) => {
    const exists = chargeItems.some((c) => c.chargeName.toLowerCase() === preset.name.toLowerCase());
    if (exists) {
      alert(`"${preset.name}" is already added.`);
      return;
    }
    handleAddCharge(preset.name, preset.defaultAmount, preset.isTaxable);
  };

  const handleRemoveCharge = (index: number) => {
    const updated = chargeItems.filter((_, i) => i !== index);
    onChargeItemsChange(updated);
    setChargeAmountInputs({});
  };

  const handleFieldChange = (index: number, field: keyof ShipmentChargeItem, value: any) => {
    const updated = [...chargeItems];
    updated[index] = { ...updated[index], [field]: value };
    onChargeItemsChange(updated);
  };

  const handleChargeAmountChange = (idx: number, val: string) => {
    if (val !== "" && !/^\d*\.?\d*$/.test(val)) return;
    setChargeAmountInputs((prev) => ({ ...prev, [idx]: val }));
    const parsed = parseFloat(val) || 0;
    handleFieldChange(idx, "amount", parsed);
  };

  const handlePaidAmountTextChange = (val: string) => {
    if (val !== "" && !/^\d*\.?\d*$/.test(val)) return;
    setPaidAmountInput(val);
    const parsed = parseFloat(val) || 0;
    onPaidAmountChange(parsed);
  };

  const handleTaxAmountTextChange = (val: string) => {
    if (val !== "" && !/^\d*\.?\d*$/.test(val)) return;
    setTaxAmountInput(val);
    const parsed = parseFloat(val) || 0;
    onTotalTaxAmountChange(parsed);
  };

  const handleBaseFreightTextChange = (val: string) => {
    // Only allow clean decimal numbers
    const clean = val.replace(/[^0-9.]/g, "");
    setBaseFreightInput(clean);
    const num = parseFloat(clean) || 0;
    onTotalFreightChange(num);

    // If GST rate is selected, auto calculate tax
    if (taxTreatment === TaxTreatment.GST_Regular && selectedGstRate !== null) {
      recalculateTax(num, chargeItems, selectedGstRate);
    }
  };

  const recalculateTax = (freight: number, charges: ShipmentChargeItem[], rate: number) => {
    const taxableCharges = charges
      .filter((c) => c.isTaxable)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    const taxableTotal = freight + taxableCharges;
    const computedTax = Math.round(taxableTotal * (rate / 100) * 100) / 100;
    onTotalTaxAmountChange(computedTax);
  };

  const handleGstRateSelect = (rate: number) => {
    setSelectedGstRate(rate);
    setCustomGstRate(rate.toString());
    recalculateTax(totalFreight, chargeItems, rate);
  };

  const handleCustomGstRateChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, "");
    setCustomGstRate(clean);
    const rateNum = parseFloat(clean) || 0;
    setSelectedGstRate(rateNum);
    recalculateTax(totalFreight, chargeItems, rateNum);
  };

  // Financial Computations
  const totalOtherCharges = chargeItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const subtotalBeforeTax = Number(totalFreight) + totalOtherCharges;
  const isTaxApplicable = taxTreatment === TaxTreatment.GST_Regular || taxTreatment === TaxTreatment.CustomTax;

  const grandTotal = Math.round((subtotalBeforeTax + (isTaxApplicable ? Number(totalTaxAmount) : 0)) * 100) / 100;
  const dueAmount = Math.max(0, Math.round((grandTotal - Number(paidAmount)) * 100) / 100);

  // Determine Inter-state vs Intra-state from authoritative state codes.
  //
  // Supplier side (preferred order):
  //   1. `supplierStateCode` prop — the Booking Location's linked GST
  //      Registration state code. This is authoritative because the bilty
  //      is issued under that GSTIN regardless of what the consignor party's
  //      own GSTIN says.
  //   2. First 2 chars of `consignorGstNo` — fallback when booking location
  //      isn't linked yet (migration-era data).
  //
  // POS side:
  //   First 2 chars of `consigneeGstNo` (per Indian GST law, GSTIN starts
  //   with the 2-digit state code).
  //
  // Fallback: when the POS state code is missing, default to INTRA (safer
  // for walk-in cash customers whose consignee GSTIN is blank). The operator
  // can override via the Tax Treatment picker when inter-state is intended.
  //
  // What we do NOT do: compare free-text fromLocation/toLocation. "Kalyan
  // Maharashtra" vs "Mumbai Central" are different strings but both state
  // code 27 → intra. Text comparison was the pre-fix bug.
  const supplier = (supplierStateCode || "").trim();
  const consignorFromGstin = (consignorGstNo || "").trim().substring(0, 2);
  const supplierState = supplier.length === 2 ? supplier : consignorFromGstin;
  const posState = (consigneeGstNo || "").trim().substring(0, 2);
  const isInterState =
    supplierState.length === 2 &&
    posState.length === 2 &&
    supplierState !== posState;
  // fromLocation / toLocation retained in props for display-only usage
  // (route label on the charges card). They do NOT drive the tax decision.
  void fromLocation;
  void toLocation;

  const handleSpotPaymentToggle = (val: boolean) => {
    onIsSpotPaymentChange?.(val);
    if (val) {
      onPaidAmountChange(grandTotal);
    } else {
      onPaidAmountChange(0);
    }
  };

  const handlePaymentTermSelect = (term: PaymentTerm) => {
    onPaymentTermChange(term);
    if (term === PaymentTerm.Paid) {
      if (isSpotPayment) {
        onPaidAmountChange(grandTotal);
      } else {
        onPaidAmountChange(0);
      }
    } else if (term === PaymentTerm.ToPay || term === PaymentTerm.TBB) {
      onPaidAmountChange(0);
    }
  };

  // Keep paidAmount in sync whenever grandTotal updates if Paid (Prepaid) is chosen and spot payment is active
  useEffect(() => {
    if (paymentTerm === PaymentTerm.Paid && isSpotPayment && grandTotal > 0 && paidAmount !== grandTotal) {
      onPaidAmountChange(grandTotal);
    }
  }, [grandTotal, paymentTerm, paidAmount, onPaidAmountChange, isSpotPayment]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-fp-border-light dark:border-slate-800 shadow-xs overflow-hidden space-y-4">
      {/* Header */}
      <div className="px-5 py-3.5 bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-800 text-fp-text-primary dark:text-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-fp-primary" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300">
            5. Freight & Charges
          </h3>
        </div>
        <span className="text-[11px] text-fp-text-secondary font-medium">Auto-calculated</span>
      </div>

      <div className="p-5 space-y-6">
        {/* Base Freight & Charge Presets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Base Freight Input (Text field without scroll/spinner bugs) */}
          <div className="lg:col-span-4 p-4 bg-fp-background dark:bg-slate-800/40 rounded-xl border border-fp-border-light dark:border-slate-700">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300">
                Base Freight Amount (₹) *
              </label>
              <span className="text-[10px] text-fp-text-muted font-semibold">Direct Input</span>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-fp-text-muted font-bold text-sm">
                ₹
              </span>
              <input
                type="text"
                inputMode="decimal"
                disabled={disabled}
                placeholder="0.00"
                value={baseFreightInput}
                onChange={(e) => handleBaseFreightTextChange(e.target.value)}
                className="w-full h-10 pl-8 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-sm font-bold text-fp-text-primary dark:text-white focus:ring-1 focus:ring-fp-primary focus:border-fp-primary focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-1.5">
              Standard haulage & transportation tariff
            </p>
          </div>

          {/* Preset Buttons */}
          <div className="lg:col-span-8 p-4 bg-fp-background dark:bg-slate-800/40 rounded-xl border border-fp-border-light dark:border-slate-700 flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300 mb-2 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-fp-accent" />
                <span>Quick Add Common Fee Line-Items:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {COMMON_PRESETS.map((preset) => {
                  const isAdded = chargeItems.some((c) => c.chargeName.toLowerCase() === preset.name.toLowerCase());
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      disabled={disabled || isAdded}
                      onClick={() => handleAddPreset(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border flex items-center gap-1 ${
                        isAdded
                          ? "bg-slate-100 dark:bg-slate-700 text-fp-text-muted border-fp-border-light dark:border-slate-600 cursor-not-allowed"
                          : "bg-white dark:bg-slate-900 hover:bg-fp-primary-soft dark:hover:bg-slate-800 text-fp-primary-dark dark:text-fp-primary border-fp-border dark:border-slate-700 shadow-2xs cursor-pointer"
                      }`}
                    >
                      {isAdded && <CheckCircle2 className="w-3 h-3 text-fp-text-muted" />}
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {!disabled && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleAddCharge("", 0, false)}
                  className="text-xs font-bold text-fp-primary hover:text-fp-primary-dark flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom Other Fee</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Charges Table */}
        {chargeItems.length > 0 && (
          <div className="border border-fp-border-light dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 py-2 bg-fp-background dark:bg-slate-800 text-xs font-bold text-fp-text-primary dark:text-slate-300 uppercase tracking-wider flex justify-between">
              <span>Attached Charges ({chargeItems.length})</span>
              <span className="font-mono">Subtotal: ₹{totalOtherCharges.toFixed(2)}</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-700 text-fp-text-secondary dark:text-slate-400 font-semibold">
                <tr>
                  <th className="px-4 py-2 w-12 text-center">#</th>
                  <th className="px-4 py-2">Description</th>
                  <th className="px-4 py-2 w-44 text-right">Amount (₹)</th>
                  {!disabled && <th className="px-3 py-2 w-12 text-center">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                {chargeItems.map((charge, idx) => (
                  <tr key={idx} className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/40 transition">
                    <td className="px-4 py-2 text-center text-fp-text-muted font-bold">{idx + 1}</td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        disabled={disabled}
                        placeholder="e.g. Loading / Hamali, Delivery Surcharge"
                        value={charge.chargeName}
                        onChange={(e) => handleFieldChange(idx, "chargeName", e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={disabled}
                        placeholder="0.00"
                        value={
                          chargeAmountInputs[idx] !== undefined
                            ? chargeAmountInputs[idx]
                            : charge.amount > 0
                            ? charge.amount.toString()
                            : ""
                        }
                        onChange={(e) => handleChargeAmountChange(idx, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-right bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-bold font-mono text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
                      />
                    </td>
                    {!disabled && (
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveCharge(idx)}
                          className="p-1 text-fp-text-muted hover:text-fp-error transition cursor-pointer"
                          title="Remove charge"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* GST Rate Preset Selector for Regular Tax Invoice */}
        {taxTreatment === TaxTreatment.GST_Regular && (
          <div className="bg-fp-background dark:bg-slate-800/60 p-4 rounded-xl border border-fp-border-light dark:border-slate-700 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-fp-primary" />
                <span className="text-xs font-bold text-fp-text-primary dark:text-white uppercase tracking-wide">
                  GST Rate & Tax Split Matrix (GTA Regime)
                </span>
              </div>
              <span className="text-[11px] text-fp-info font-semibold">
                {isInterState ? "Inter-State Route: IGST Applicable" : "Intra-State Route: CGST + SGST Applicable"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {GST_RATES.map((g) => {
                const isSelected = selectedGstRate === g.rate;
                return (
                  <button
                    key={g.rate}
                    type="button"
                    onClick={() => handleGstRateSelect(g.rate)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center cursor-pointer ${
                      isSelected
                        ? "bg-fp-primary text-white border-fp-primary shadow-xs"
                        : "bg-white dark:bg-slate-900 text-fp-text-secondary dark:text-slate-300 border-fp-border dark:border-slate-700 hover:bg-fp-primary-wash"
                    }`}
                  >
                    <span>{g.label}</span>
                    <span className="text-[10px] opacity-80 mt-0.5">
                      {g.rate === 0
                        ? "Nil GST"
                        : isInterState
                        ? `IGST ${g.rate}%`
                        : `CGST ${g.rate / 2}% + SGST ${g.rate / 2}%`}
                    </span>
                  </button>
                );
              })}

              {/* Custom GST Rate Input */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-xl px-2.5 py-1">
                <span className="text-xs font-bold text-fp-text-secondary">Custom:</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="%"
                  value={customGstRate}
                  onChange={(e) => handleCustomGstRateChange(e.target.value)}
                  className="w-12 text-xs font-mono font-bold text-fp-text-primary dark:text-white focus:outline-none"
                />
                <span className="text-xs font-bold text-fp-text-secondary">%</span>
              </div>
            </div>
          </div>
        )}

        {/* Tax, Payment Terms & Totals Summary Panel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-fp-border-light dark:border-slate-800">
          {/* Left: Payment Terms & Settlement */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300 mb-2">
                Freight Payment Term *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { term: PaymentTerm.ToPay, label: "To Pay (Dest)", icon: MapPin },
                  { term: PaymentTerm.Paid, label: "Paid (Origin)", icon: CheckCircle2 },
                  { term: PaymentTerm.TBB, label: "To Be Billed", icon: FileText },
                ].map(({ term, label, icon: IconComponent }) => (
                  <button
                    key={term}
                    type="button"
                    disabled={disabled}
                    onClick={() => handlePaymentTermSelect(term)}
                    className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      paymentTerm === term
                        ? "bg-fp-primary text-white border-fp-primary font-bold shadow-xs"
                        : "bg-white dark:bg-slate-900 hover:bg-fp-primary-wash dark:hover:bg-slate-800 text-fp-text-secondary dark:text-slate-300 border-fp-border dark:border-slate-700 font-medium"
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                    <span className="text-xs leading-tight">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Paid Amount Input */}
            <div className="p-3.5 bg-fp-background dark:bg-slate-800/40 rounded-xl border border-fp-border-light dark:border-slate-700">
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-bold text-fp-text-primary dark:text-slate-300 uppercase tracking-wider">
                  Advance / Paid Amount (₹)
                </label>
                {paymentTerm === PaymentTerm.Paid && (
                  <span className={`text-[11px] font-semibold ${isSpotPayment ? "text-fp-success" : "text-amber-600"}`}>
                    {isSpotPayment ? "Full Settlement (Prepaid)" : "Collection Pending"}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="decimal"
                disabled={disabled}
                value={paidAmountInput}
                onChange={(e) => handlePaidAmountTextChange(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-sm font-bold font-mono text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
              />
            </div>

            {/* Paid Bilty Collection Options */}
            {paymentTerm === PaymentTerm.Paid && (
              <div className="p-4 bg-teal-50/60 dark:bg-teal-950/20 rounded-xl border border-teal-200 dark:border-teal-800/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-fp-primary" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Payment Collection Status (Origin Hub)
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isSpotPayment
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                    }`}
                  >
                    {isSpotPayment ? "Spot Payment (Paid Now)" : "Payment Pending"}
                  </span>
                </div>

                {/* Spot vs Pending Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSpotPaymentToggle(true)}
                    className={`p-2.5 rounded-lg border text-left flex items-start gap-2.5 transition cursor-pointer ${
                      isSpotPayment
                        ? "bg-white dark:bg-slate-900 border-fp-primary shadow-xs"
                        : "bg-fp-background dark:bg-slate-800 border-transparent hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        isSpotPayment ? "border-fp-primary bg-fp-primary" : "border-slate-300"
                      }`}
                    >
                      {isSpotPayment && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Spot Payment</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Cash/UPI received now</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSpotPaymentToggle(false)}
                    className={`p-2.5 rounded-lg border text-left flex items-start gap-2.5 transition cursor-pointer ${
                      !isSpotPayment
                        ? "bg-white dark:bg-slate-900 border-amber-500 shadow-xs"
                        : "bg-fp-background dark:bg-slate-800 border-transparent hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        !isSpotPayment ? "border-amber-500 bg-amber-500" : "border-slate-300"
                      }`}
                    >
                      {!isSpotPayment && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Payment Pending</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Payment received later at origin</div>
                    </div>
                  </button>
                </div>

                {/* If Spot Payment: Mode selector & reference */}
                {isSpotPayment && (
                  <div className="space-y-2 pt-2 border-t border-teal-100 dark:border-teal-900/40">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                      Payment Mode *
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {["Cash", "UPI", "Cheque", "Bank Transfer"].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          disabled={disabled}
                          onClick={() => onPaymentModeChange?.(mode)}
                          className={`py-1.5 px-2 rounded-lg text-xs font-bold transition text-center cursor-pointer ${
                            paymentMode.toLowerCase() === mode.toLowerCase()
                              ? "bg-fp-primary text-white shadow-2xs"
                              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>

                    {paymentMode.toLowerCase() !== "cash" && (
                      <div className="pt-1.5">
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-1">
                          {paymentMode} Reference / UTR / Cheque No. (Optional)
                        </label>
                        <input
                          type="text"
                          disabled={disabled}
                          placeholder="e.g. UPI Ref, UTR 94829392, Cheque 102934"
                          value={paymentReference}
                          onChange={(e) => onPaymentReferenceChange?.(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Real-time Calculation Ledger */}
          <div className="bg-white dark:bg-slate-900 text-fp-text-primary dark:text-white p-5 rounded-xl border border-fp-border-light dark:border-slate-800 shadow-xs space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary border-b border-fp-border-light dark:border-slate-800 pb-2 flex justify-between">
              <span>Financial Ledger</span>
              <span>INR (₹)</span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-fp-text-secondary dark:text-slate-300">
                <span>Base Freight:</span>
                <span className="font-mono font-bold text-fp-text-primary dark:text-white">₹{totalFreight.toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-fp-text-secondary dark:text-slate-300">
                <span>Total Other Charges:</span>
                <span className="font-mono font-bold text-fp-text-primary dark:text-white">₹{totalOtherCharges.toFixed(2)}</span>
              </div>

              {/* Tax Line */}
              {isTaxApplicable && (
                <div className="flex justify-between items-center py-1 text-fp-text-secondary dark:text-slate-300 border-t border-fp-border-light dark:border-slate-800/80">
                  <div>
                    <span>GST / Tax ({selectedGstRate ?? 5}%):</span>
                    {totalTaxAmount > 0 && (
                      <span className="block text-[10px] text-fp-info font-mono">
                        {isInterState
                          ? `IGST (${selectedGstRate ?? 5}%): ₹${totalTaxAmount.toFixed(2)}`
                          : `CGST (${((selectedGstRate ?? 5) / 2).toFixed(1)}%): ₹${(totalTaxAmount / 2).toFixed(2)} + SGST (${((selectedGstRate ?? 5) / 2).toFixed(1)}%): ₹${(totalTaxAmount / 2).toFixed(2)}`}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-fp-text-muted font-mono">₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={disabled}
                      value={taxAmountInput}
                      onChange={(e) => handleTaxAmountTextChange(e.target.value)}
                      placeholder="0.00"
                      className="w-24 px-2 py-0.5 text-right bg-fp-background dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-fp-success focus:outline-none focus:border-fp-primary"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-fp-border-light dark:border-slate-800 flex justify-between items-center text-sm font-black">
                <span className="text-fp-primary">Grand Total (Total Freight):</span>
                <span className="font-mono text-lg text-fp-text-primary dark:text-white">
                  ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex justify-between text-xs text-fp-text-secondary dark:text-slate-400 pt-1">
                <span>Paid / Advance at Origin:</span>
                <span className="font-mono text-fp-text-primary dark:text-slate-200">₹{paidAmount.toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-xs font-bold pt-1 border-t border-fp-border-light dark:border-slate-800 text-fp-accent">
                <span>Balance Due (To Collect):</span>
                <span className="font-mono text-sm">₹{dueAmount.toFixed(2)}</span>
              </div>
            </div>

            {/* In Words */}
            <div className="pt-2 border-t border-fp-border-light dark:border-slate-800 text-[11px] text-fp-text-secondary dark:text-slate-300">
              <span className="font-semibold text-fp-text-muted">In Words: </span>
              <span className="italic text-fp-text-primary dark:text-slate-200">{numberToWords(grandTotal) || "Zero Rupees"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
