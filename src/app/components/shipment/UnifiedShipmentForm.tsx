"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Shipment,
  CreateShipmentRequest,
  CreateConsignmentInvoiceReferenceRequest,
  TaxTreatment,
  PaymentTerm,
  ShipmentItem,
  ShipmentChargeItem,
  PartyLookupItem,
  VehicleLookupItem,
  LocationLookupItem,
  LocationMaster,
  InvoiceLookupItem,
} from "@/types/shipment";
import CustomerInvoicesTable from "./CustomerInvoicesTable";
import CargoItemsTable from "./CargoItemsTable";
import DynamicChargesTable from "./DynamicChargesTable";
import SearchableSelect from "../ui/SearchableSelect";
import CustomSelect from "../ui/CustomSelect";
import { DatePicker } from "../ui/DatePicker";
import LocationPicker from "../fleet/LocationPicker";
import { shipmentService } from "services/shipmentService";
import { partyService } from "services/partyService";
import { fleetService } from "services/fleetService";
import { gstRegistrationService } from "services/gstRegistrationService";
import { invoiceService } from "services/invoiceService";
import { rateCardService } from "services/rateCardService";
import { authService } from "services/authService";
import { sanitizeMobile, validateMobile } from "@/utils/validation";
import { bookingLocationErrorMessage } from "@/utils/gstErrorMessages";
import { ApiError } from "services/baseservice";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import {
  Package,
  MapPin,
  Upload,
  Download,
  Receipt,
  Scale,
  Building2,
  FileText,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Zap,
  Tag,
  Check,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from "lucide-react";

interface UnifiedShipmentFormProps {
  initialId?: number;
  initialData?: Shipment;
}

const TAX_TREATMENT_OPTIONS = [
  { value: TaxTreatment.GST_Regular, label: "GST Regular (Tax Invoice)", icon: Building2, desc: "Standard 5%/12%/18% GST" },
  { value: TaxTreatment.NonTaxable, label: "Non-Taxable / Without GST", icon: FileText, desc: "Direct Non-GST Consignment" },
];

export default function UnifiedShipmentForm({ initialId, initialData }: UnifiedShipmentFormProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(!!initialId && !initialData);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Customer Paper Invoices / Bills
  const [customerInvoices, setCustomerInvoices] = useState<CreateConsignmentInvoiceReferenceRequest[]>([
    {
      customerInvoiceNo: "",
      customerInvoiceDate: new Date().toISOString().split("T")[0],
      declaredGoodsValue: 0,
      ewayBillNo: "",
      documentType: "TaxInvoice",
      packageCount: 1,
      weightKg: 0,
      commodityDescription: "",
      privateMarka: "",
      documentUrl: "",
    },
  ]);

  // Form State
  const [shipmentNo, setShipmentNo] = useState("");
  const [invoiceId, setInvoiceId] = useState<number | undefined>(undefined);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [shipmentDate, setShipmentDate] = useState(new Date().toISOString().split("T")[0]);
  const [invoiceDate, setInvoiceDate] = useState("");
  const [fromLocation, setFromLocation] = useState("");
  const [toLocation, setToLocation] = useState("");
  const [truckNo, setTruckNo] = useState("");
  // TASK-034 — Booking location drives the GSTIN this bilty is issued under.
  // Default to the authenticated user's homeLocationId when set.
  const [bookingLocationId, setBookingLocationId] = useState<number | null>(() => {
    try {
      const u = authService.getUser();
      const hl = u?.homeLocationId;
      return typeof hl === "number" ? hl : null;
    } catch {
      return null;
    }
  });
  const [bookingLocationError, setBookingLocationError] = useState<string | null>(null);
  // All active locations + GST registrations in the tenant — used to resolve
  // the booking location's state (so the intra-/inter-state tax decision in
  // DynamicChargesTable uses the supplier's actual 2-digit GST state code,
  // not a text comparison of free-form from/to location names).
  const [locationsList, setLocationsList] = useState<LocationMaster[]>([]);
  const [registrationsList, setRegistrationsList] = useState<Array<{ id: number; stateCode: string }>>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [locs, regs] = await Promise.all([
          fleetService.getLocations(),
          gstRegistrationService.list(),
        ]);
        if (!cancelled) {
          setLocationsList(locs as LocationMaster[]);
          setRegistrationsList(
            regs.map((r) => ({ id: r.id, stateCode: r.stateCode || "" })),
          );
        }
      } catch {
        if (!cancelled) {
          setLocationsList([]);
          setRegistrationsList([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  // Supplier state code (2-char Indian GST code) for the current booking
  // location: Location → gstRegistrationId → Registration.stateCode. Falls
  // back to "" when the Location is unlinked or the registration is the
  // backfill placeholder ("00"), so the tax decision defers safely to the
  // consignee GSTIN prefix instead.
  const bookingLocationStateCode = useMemo(() => {
    if (bookingLocationId == null) return "";
    const loc = locationsList.find((l) => l.id === bookingLocationId);
    const regId = loc?.gstRegistrationId;
    if (regId == null) return "";
    const reg = registrationsList.find((r) => r.id === regId);
    const code = (reg?.stateCode || "").trim();
    if (code.length !== 2 || code === "00") return "";
    return code;
  }, [bookingLocationId, locationsList, registrationsList]);
  const [taxTreatment, setTaxTreatment] = useState<TaxTreatment>(TaxTreatment.GST_Regular);
  const [gstPaidBy, setGstPaidBy] = useState("Consignee");

  // Consignor (Sender)
  const [consignorPartyId, setConsignorPartyId] = useState<number | undefined>(undefined);
  const [consignorName, setConsignorName] = useState("");
  const [consignorGstNo, setConsignorGstNo] = useState("");
  const [consignorMobile, setConsignorMobile] = useState("");
  const [consignorAddress, setConsignorAddress] = useState("");
  const [saveConsignorAsParty, setSaveConsignorAsParty] = useState(false);

  // Consignee (Receiver)
  const [consigneePartyId, setConsigneePartyId] = useState<number | undefined>(undefined);
  const [consigneeName, setConsigneeName] = useState("");
  const [consigneeGstNo, setConsigneeGstNo] = useState("");
  const [consigneeMobile, setConsigneeMobile] = useState("");
  const [consigneeAddress, setConsigneeAddress] = useState("");
  const [saveConsigneeAsParty, setSaveConsigneeAsParty] = useState(false);

  // Financials & Line Items
  const [goodsValue, setGoodsValue] = useState<number>(0);
  const [paymentTerm, setPaymentTerm] = useState<PaymentTerm>(PaymentTerm.ToPay);
  const [isPaymentTermExplicitlySet, setIsPaymentTermExplicitlySet] = useState(false);
  const [totalFreight, setTotalFreight] = useState<number>(0);
  const [totalTaxAmount, setTotalTaxAmount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [isSpotPayment, setIsSpotPayment] = useState<boolean>(true);
  const [paymentMode, setPaymentMode] = useState<string>("Cash");
  const [paymentReference, setPaymentReference] = useState<string>("");
  const [remarks, setRemarks] = useState("");
  const [bookingClerk, setBookingClerk] = useState("");

  const handlePaymentTermChange = (term: PaymentTerm) => {
    setIsPaymentTermExplicitlySet(true);
    setPaymentTerm(term);
    if (term === PaymentTerm.Paid) {
      const totalOther = chargeItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      const subtotal = Number(totalFreight) + totalOther;
      const tax = taxTreatment === TaxTreatment.GST_Regular || taxTreatment === TaxTreatment.CustomTax ? Number(totalTaxAmount) : 0;
      setPaidAmount(Math.round((subtotal + tax) * 100) / 100);
    } else {
      setPaidAmount(0);
    }
  };

  // Line Items
  const [items, setItems] = useState<ShipmentItem[]>([
    { article: "", description: "", weight: 0, rate: 0, quantity: 1, totalAmount: 0 },
  ]);
  const [chargeItems, setChargeItems] = useState<ShipmentChargeItem[]>([
    { chargeName: "St. Char", amount: 20, isTaxable: false },
  ]);

  useEffect(() => {
    if (initialData) {
      populateForm(initialData);
    } else if (initialId) {
      loadShipment(initialId);
    }
  }, [initialId, initialData]);

  const loadShipment = async (id: number) => {
    try {
      setInitialLoading(true);
      const res = await shipmentService.getShipmentById(id);
      if (res.success && res.data) {
        populateForm(res.data);
      } else {
        setError(res.message || "Failed to load consignment details.");
      }
    } catch (err: any) {
      console.error("Error loading shipment:", err);
      setError(err?.message || "Failed to load consignment data.");
    } finally {
      setInitialLoading(false);
    }
  };

  const populateForm = (data: Shipment) => {
    setShipmentNo(data.shipmentNo || "");
    setInvoiceId(data.invoiceId);
    setInvoiceNo(data.invoiceNo || "");
    setShipmentDate(data.shipmentDate ? data.shipmentDate.split("T")[0] : "");
    setInvoiceDate(data.invoiceDate ? data.invoiceDate.split("T")[0] : "");
    setFromLocation(data.fromLocation || "");
    setToLocation(data.toLocation || "");
    setTruckNo(data.truckNo || "");
    // TASK-034 non-regression: pre-migration rows carry bookingLocationId = null; keep the picker empty.
    setBookingLocationId(
      typeof (data as { bookingLocationId?: number | null }).bookingLocationId === "number"
        ? ((data as { bookingLocationId?: number | null }).bookingLocationId as number)
        : null,
    );
    setTaxTreatment(data.taxTreatment ?? TaxTreatment.GST_Regular);
    setGstPaidBy(data.gstPaidBy || "Consignee");

    setConsignorPartyId(data.consignorPartyId);
    setConsignorName(data.consignorName || "");
    setConsignorGstNo(data.consignorGstNo || "");
    setConsignorMobile(data.consignorMobile || "");
    setConsignorAddress(data.consignorAddress || "");

    setConsigneePartyId(data.consigneePartyId);
    setConsigneeName(data.consigneeName || "");
    setConsigneeGstNo(data.consigneeGstNo || "");
    setConsigneeMobile(data.consigneeMobile || "");
    setConsigneeAddress(data.consigneeAddress || "");

    setGoodsValue(data.goodsValue || 0);
    setPaymentTerm(data.paymentTerm ?? PaymentTerm.ToPay);
    setTotalFreight(data.totalFreight || 0);
    setTotalTaxAmount(data.totalTaxAmount || 0);
    setPaidAmount(data.paidAmount || 0);
    if (data.paymentTerm === PaymentTerm.Paid) {
      setIsSpotPayment(data.isSettled ?? ((data.paidAmount || 0) > 0));
      setPaymentMode(data.settledPaymentMode || "Cash");
      setPaymentReference(data.settlementReferenceNo || "");
    }
    setRemarks(data.remarks || "");
    setBookingClerk(data.bookingClerk || "");

    // Populate customer invoices
    if (data.invoiceReferences && data.invoiceReferences.length > 0) {
      setCustomerInvoices(
        data.invoiceReferences.map((ir) => ({
          customerInvoiceNo: ir.customerInvoiceNo || "",
          customerInvoiceDate: ir.customerInvoiceDate ? ir.customerInvoiceDate.split("T")[0] : "",
          declaredGoodsValue: ir.declaredGoodsValue || 0,
          ewayBillNo: ir.ewayBillNo || "",
          ewayBillDate: ir.ewayBillDate ? ir.ewayBillDate.split("T")[0] : undefined,
          ewayBillValidUpto: ir.ewayBillValidUpto,
          documentType: ir.documentType || "TaxInvoice",
          packageCount: ir.packageCount || 1,
          weightKg: ir.weightKg || 0,
          commodityDescription: ir.commodityDescription || "",
          privateMarka: ir.privateMarka || "",
          documentUrl: ir.documentUrl || "",
        }))
      );
    } else if (data.invoiceNo) {
      setCustomerInvoices([
        {
          customerInvoiceNo: data.invoiceNo,
          customerInvoiceDate: data.invoiceDate ? data.invoiceDate.split("T")[0] : data.shipmentDate ? data.shipmentDate.split("T")[0] : "",
          declaredGoodsValue: data.goodsValue || 0,
          ewayBillNo: data.ewayBillNo || "",
          documentType: "TaxInvoice",
          packageCount: 1,
          weightKg: 0,
          commodityDescription: "",
          privateMarka: "",
          documentUrl: "",
        },
      ]);
    }

    if (data.items && data.items.length > 0) {
      setItems(data.items);
    }
    if (data.chargeItems && data.chargeItems.length > 0) {
      setChargeItems(data.chargeItems);
    }
  };

  const handleCustomerInvoicesChange = (updated: CreateConsignmentInvoiceReferenceRequest[]) => {
    setCustomerInvoices(updated);

    // Auto-update declared goods value sum from all customer bills
    const totalVal = updated.reduce((sum, inv) => sum + (Number(inv.declaredGoodsValue) || 0), 0);
    setGoodsValue(totalVal);

    // Auto-populate single invoiceNo and invoiceDate
    const validInvs = updated.filter((i) => i.customerInvoiceNo.trim());
    if (validInvs.length > 0) {
      setInvoiceNo(validInvs.map((i) => i.customerInvoiceNo.trim()).join(", "));
      if (validInvs[0].customerInvoiceDate) {
        setInvoiceDate(validInvs[0].customerInvoiceDate);
      }
    }
  };

  const handleItemsChange = (newItems: ShipmentItem[]) => {
    setItems(newItems);
    const cargoTotal = newItems.reduce((sum, it) => sum + (Number(it.totalAmount) || 0), 0);
    if (cargoTotal > 0) {
      setTotalFreight(cargoTotal);
    }
  };

  const isGstRelevant =
    taxTreatment === TaxTreatment.GST_Regular ||
    taxTreatment === TaxTreatment.GST_RCM ||
    taxTreatment === TaxTreatment.CustomTax;

  // Handle party selection
  const handleSelectConsignor = (party: PartyLookupItem) => {
    setConsignorPartyId(party.id);
    setConsignorName(party.name);
    if (party.gstNo) setConsignorGstNo(party.gstNo);
    if (party.mobile) setConsignorMobile(party.mobile);
    if (party.address) {
      const fullAddr = [party.address, party.city, party.state, party.pincode].filter(Boolean).join(", ");
      setConsignorAddress(fullAddr);
    }
    // Only apply default payment term from party if the user hasn't explicitly chosen one
    if (!isPaymentTermExplicitlySet && party.defaultPaymentTerm !== undefined && party.defaultPaymentTerm !== null) {
      handlePaymentTermChange(party.defaultPaymentTerm);
    }
    setSaveConsignorAsParty(false);
  };

  const handleSelectConsignee = (party: PartyLookupItem) => {
    setConsigneePartyId(party.id);
    setConsigneeName(party.name);
    if (party.gstNo) setConsigneeGstNo(party.gstNo);
    if (party.mobile) setConsigneeMobile(party.mobile);
    if (party.address) {
      const fullAddr = [party.address, party.city, party.state, party.pincode].filter(Boolean).join(", ");
      setConsigneeAddress(fullAddr);
    }
    setSaveConsigneeAsParty(false);
  };

  const [calcLoading, setCalcLoading] = useState(false);
  const [calcResult, setCalcResult] = useState<string | null>(null);

  const handleAutoCalculateTariff = async () => {
    if (!fromLocation.trim() || !toLocation.trim()) {
      alert("Please enter Origin and Destination stations first.");
      return;
    }
    const totalWeight = items.reduce((sum, it) => sum + (Number(it.weight) || 0), 0);
    if (totalWeight <= 0) {
      alert("Please enter cargo weights in the items table to calculate freight tariff.");
      return;
    }

    try {
      setCalcLoading(true);
      const res = await rateCardService.calculateFreight({
        partyId: consignorPartyId,
        fromLocation,
        toLocation,
        weightKg: totalWeight,
        packagesCount: items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0),
        includeDoorDelivery: true,
        includeHamali: true,
      });

      if (res) {
        setTotalFreight(res.freightAmount || 0);
        setCalcResult(res.calculationBreakdown || `Auto-applied base freight: ₹${res.freightAmount}`);
      }
    } catch (err: any) {
      alert("Could not calculate tariff: " + (err?.message || "Check network"));
    } finally {
      setCalcLoading(false);
    }
  };

  const validate = (): string[] => {
    const errs: string[] = [];
    if (!fromLocation.trim()) errs.push("Origin / From Location is required.");
    if (!toLocation.trim()) errs.push("Destination / To Location is required.");
    if (!consignorName.trim()) errs.push("Consignor (Sender) Name is required.");
    if (!consigneeName.trim()) errs.push("Consignee (Receiver) Name is required.");

    if (items.length === 0) {
      errs.push("At least one cargo line-item is required.");
    } else {
      items.forEach((item, i) => {
        if (!item.article?.trim() && !item.description?.trim()) {
          errs.push(`Cargo row #${i + 1} requires an article or description.`);
        }
      });
    }

    const cnrErr = validateMobile(consignorMobile, "Sender mobile");
    if (cnrErr) errs.push(cnrErr);
    const cneErr = validateMobile(consigneeMobile, "Receiver mobile");
    if (cneErr) errs.push(cneErr);

    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const validationErrors = validate();
    if (validationErrors.length > 0) {
      // Centered, must-acknowledge modal so the user isn't left scrolling up to a
      // top-of-form banner to discover what went wrong.
      sweetAlert.error({
        title: "Please complete the required details",
        message: validationErrors.join("\n"),
      });
      return;
    }

    // Filter valid customer invoices
    const validCustomerInvoices = customerInvoices.filter(
      (ci) => ci.customerInvoiceNo && ci.customerInvoiceNo.trim().length > 0
    );

    const payload: CreateShipmentRequest = {
      shipmentNo: shipmentNo.trim() || undefined,
      invoiceId: invoiceId || undefined,
      invoiceNo: invoiceNo.trim() || undefined,
      shipmentDate: shipmentDate || undefined,
      invoiceDate: invoiceDate || (validCustomerInvoices.length > 0 ? validCustomerInvoices[0].customerInvoiceDate : undefined),
      fromLocation: fromLocation.trim(),
      toLocation: toLocation.trim(),
      truckNo: truckNo.trim() || undefined,
      taxTreatment,
      gstPaidBy: isGstRelevant ? gstPaidBy : undefined,
      
      // Consignor
      consignorPartyId: consignorPartyId || undefined,
      consignorName: consignorName.trim(),
      consignorGstNo: isGstRelevant ? consignorGstNo.trim() || undefined : undefined,
      consignorMobile: consignorMobile.trim() || undefined,
      consignorAddress: consignorAddress.trim() || undefined,
      saveConsignorAsParty: !consignorPartyId ? true : undefined,

      // Consignee
      consigneePartyId: consigneePartyId || undefined,
      consigneeName: consigneeName.trim(),
      consigneeGstNo: isGstRelevant ? consigneeGstNo.trim() || undefined : undefined,
      consigneeMobile: consigneeMobile.trim() || undefined,
      consigneeAddress: consigneeAddress.trim() || undefined,
      saveConsigneeAsParty: !consigneePartyId ? true : undefined,

      goodsValue: Number(goodsValue) || 0,
      paymentTerm,
      totalFreight: Number(totalFreight) || 0,
      totalTaxAmount: isGstRelevant ? Number(totalTaxAmount) || 0 : 0,
      paidAmount: Number(paidAmount) || 0,
      settledPaymentMode:
        paymentTerm === PaymentTerm.Paid && isSpotPayment
          ? paymentMode
          : paymentTerm === PaymentTerm.Paid && Number(paidAmount) > 0
          ? paymentMode
          : undefined,
      settlementReferenceNo:
        paymentTerm === PaymentTerm.Paid && paymentReference.trim()
          ? paymentReference.trim()
          : undefined,
      isSettled:
        paymentTerm === PaymentTerm.Paid ? isSpotPayment : undefined,
      remarks: remarks.trim() || undefined,
      bookingClerk: bookingClerk.trim() || undefined,
      // TASK-034 — Branch/office whose GstRegistration this bilty is issued under.
      bookingLocationId: bookingLocationId ?? null,
      customerInvoices: validCustomerInvoices.length > 0 ? validCustomerInvoices : undefined,
      items: items.map((it) => ({
        article: it.article || "",
        description: it.description || "",
        weight: Number(it.weight) || 0,
        rate: Number(it.rate) || 0,
        quantity: Number(it.quantity) || 1,
        totalAmount: Number(it.totalAmount) || 0,
      })),
      chargeItems: chargeItems.map((ch) => ({
        chargeName: ch.chargeName || "",
        amount: Number(ch.amount) || 0,
        isTaxable: !!ch.isTaxable,
      })),
    };

    // TASK-034 — reset the booking-location inline error on each submit.
    setBookingLocationError(null);
    try {
      setLoading(true);
      if (initialId) {
        const res = await shipmentService.updateShipment(initialId, payload);
        if (res.success) {
          setSuccess("Consignment updated successfully! Redirecting...");
          setTimeout(() => router.push(`/shipments/details?id=${initialId}`), 1000);
        } else {
          mapBookingLocationError((res as { code?: string }).code, res.message || "Failed to update consignment.");
        }
      } else {
        const res = await shipmentService.createShipment(payload);
        if (res.success) {
          setSuccess("Consignment booked successfully! Redirecting...");
          const newId = res.data?.id;
          setTimeout(() => {
            if (newId) {
              router.push(`/shipments/details?id=${newId}`);
            } else {
              router.push("/shipments");
            }
          }, 1000);
        } else {
          mapBookingLocationError((res as { code?: string }).code, res.message || "Failed to create consignment.");
        }
      }
    } catch (err: any) {
      console.error("Save shipment error:", err);
      const code = err instanceof ApiError ? err.code : undefined;
      mapBookingLocationError(code, err?.message || "Something went wrong while saving consignment.");
    } finally {
      setLoading(false);
    }
  };

  // TASK-034 — route BOOKING_LOCATION_* errors to the picker's inline slot
  // instead of surfacing a generic top-of-form toast.
  const mapBookingLocationError = (code: string | undefined, fallback: string) => {
    const inline = bookingLocationErrorMessage(code);
    if (inline) {
      // A field-targeted error stays inline next to the booking-location picker.
      setBookingLocationError(inline);
      setError("");
    } else {
      // Any other save failure (e.g. a paid bilty being edit-locked) goes to a
      // centered SweetAlert the user must acknowledge — no scrolling up required.
      setError("");
      sweetAlert.error({
        title: initialId ? "Couldn't update the bilty" : "Couldn't save the bilty",
        message: fallback,
      });
    }
  };

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center p-16">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-fp-primary mx-auto mb-3" />
          <p className="text-fp-text-secondary font-medium text-xs">Loading consignment data...</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Action Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-fp-primary-soft text-fp-primary rounded-lg text-sm font-bold shadow-2xs shrink-0">
              <Package className="w-5 h-5" />
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-fp-text-primary dark:text-slate-100 tracking-tight">
              {initialId ? `Edit Consignment #${shipmentNo || initialId}` : "Consignment Booking"}
            </h1>
          </div>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            Fill in booking route, parties, attach customer commercial invoices, cargo items, and review charges.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.back()}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Processing...</span>
              </>
            ) : (
              <span>{initialId ? "Update" : "Create"}</span>
            )}
          </button>
        </div>
      </div>

      {/* Alert Notices */}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* SECTION 1: Booking & Route */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-fp-border-light dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200 flex items-center gap-1.5 border-b border-fp-border-light dark:border-slate-800 pb-2.5">
          <MapPin className="w-4 h-4 text-fp-primary" />
          <span>1. Booking & Route</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

          {/* Shipment Date */}
          <div>
            <DatePicker
              value={shipmentDate}
              onChange={(val) => setShipmentDate(val)}
              label="Booking Date *"
              className="w-full"
            />
          </div>

          {/* TASK-034 — Booking Location (determines the GSTIN this bilty is issued under) */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              Booking Location (branch/office) *
            </label>
            <LocationPicker
              value={bookingLocationId}
              onChange={(id) => {
                setBookingLocationId(id);
                setBookingLocationError(null);
              }}
              onlyWithGstRegistration
              placeholder="— Pick booking branch —"
            />
            {bookingLocationError && (
              <div className="mt-1 text-[11px] font-semibold text-red-700 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-md px-2 py-1">
                {bookingLocationError}
              </div>
            )}
            <span className="text-[10px] text-fp-text-muted mt-0.5 block">
              Drives the GSTIN & tax scheme used on this bilty's calculation.
            </span>
          </div>

          {/* Origin Hub */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              From (Origin Hub / Point A) *
            </label>
            <SearchableSelect<LocationLookupItem>
              value={fromLocation}
              placeholder="Search station (e.g. Zero Mile, Pahari)..."
              onSearch={(q) => fleetService.lookupLocations(q)}
              getItemKey={(l) => l.id}
              getItemLabel={(l) => l.name}
              onChangeText={setFromLocation}
              onSelect={(l) => setFromLocation(l.name)}
              renderItem={(l) => (
                <div className="flex items-center justify-between w-full">
                  <span className="font-semibold text-slate-800">{l.name}</span>
                  {l.city && <span className="text-[10px] text-slate-400">{l.city}, {l.state}</span>}
                </div>
              )}
            />
          </div>

          {/* Destination City */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              To (Destination Station / Point B) *
            </label>
            <SearchableSelect<LocationLookupItem>
              value={toLocation}
              placeholder="Search destination (e.g. Gaya, Mumbai)..."
              onSearch={(q) => fleetService.lookupLocations(q)}
              getItemKey={(l) => l.id}
              getItemLabel={(l) => l.name}
              onChangeText={setToLocation}
              onSelect={(l) => setToLocation(l.name)}
              renderItem={(l) => (
                <div className="flex items-center justify-between w-full">
                  <span className="font-semibold text-slate-800">{l.name}</span>
                  {l.city && <span className="text-[10px] text-slate-400">{l.city}, {l.state}</span>}
                </div>
              )}
            />
          </div>

          {/* Payment Term */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              Freight Payment Term *
            </label>
            <CustomSelect
              value={paymentTerm.toString()}
              onChange={(val) => handlePaymentTermChange(Number(val) as PaymentTerm)}
              options={[
                { label: "To-Pay (Pay at Destination)", value: PaymentTerm.ToPay.toString() },
                { label: "Paid (Prepaid at Origin)", value: PaymentTerm.Paid.toString() },
                { label: "TBB (To Be Billed on Account)", value: PaymentTerm.TBB.toString() },
              ]}
              className="w-full"
            />
          </div>

          {/* Vehicle No */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              Direct Truck / Lorry No (Optional)
            </label>
            <SearchableSelect<VehicleLookupItem>
              value={truckNo}
              placeholder="Search truck or assign later in Challan..."
              onSearch={(q) => fleetService.lookupVehicles(q)}
              getItemKey={(v) => v.id}
              getItemLabel={(v) => v.vehicleNo}
              onChangeText={(t) => setTruckNo(t.toUpperCase())}
              onSelect={(v) => setTruckNo(v.vehicleNo)}
              renderItem={(v) => (
                <div className="flex items-center justify-between w-full">
                  <span className="font-mono font-bold text-slate-800">{v.vehicleNo}</span>
                  <span className="text-[10px] text-slate-400">{v.vehicleType || "Truck"} {v.driverName ? `• ${v.driverName}` : ""}</span>
                </div>
              )}
            />
          </div>

          {/* Declared Goods Value */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1 flex items-center justify-between">
              <span>Total Declared Value (₹)</span>
              <span className="text-[10px] text-fp-primary font-semibold flex items-center gap-1">
                <Lock className="w-3 h-3" /> Auto from Bills
              </span>
            </label>
            <input
              type="number"
              step="any"
              min="0"
              disabled={true}
              readOnly={true}
              placeholder="0.00"
              value={goodsValue === 0 ? "" : goodsValue}
              className="w-full px-3 py-2 bg-fp-background dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-black text-fp-text-primary dark:text-slate-200 font-mono cursor-not-allowed"
            />
            <span className="text-[10px] text-fp-text-muted mt-0.5 block">
              Auto-sum of all customer invoices entered below
            </span>
          </div>

          {/* Booking Operator */}
          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              Booking Clerk / Counter
            </label>
            <input
              type="text"
              placeholder="e.g. Counter 01"
              value={bookingClerk}
              onChange={(e) => setBookingClerk(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
            />
          </div>
        </div>
      </div>

      {/* SECTION 2: Consignor & Consignee Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Consignor (Sender) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-fp-border-light dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-fp-border-light dark:border-slate-800 pb-2">
            <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-fp-primary" /> 2.1 Consignor (Sender) *
            </div>
            {consignorPartyId && (
              <span className="text-[10px] font-bold px-2 py-0.5 bg-fp-primary-soft dark:bg-slate-800 text-fp-primary-dark dark:text-fp-primary border border-fp-border dark:border-slate-700 rounded">
                Linked Master Party #{consignorPartyId}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
              Consignor / Sender Name *
            </label>
            <SearchableSelect<PartyLookupItem>
              value={consignorName}
              placeholder="Search Sender (Customer A) or type new..."
              onSearch={(q) => partyService.lookupParties(q)}
              getItemKey={(p) => p.id}
              getItemLabel={(p) => p.name}
              onChangeText={(t) => {
                setConsignorName(t);
                setConsignorPartyId(undefined);
              }}
              onSelect={handleSelectConsignor}
              renderItem={(p) => (
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {p.gstNo ? `GST: ${p.gstNo}` : "Unregistered"} {p.city ? `• ${p.city}` : ""}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded">
                    {p.partyType === 0 ? "Consignor" : p.partyType === 1 ? "Consignee" : "Both"}
                  </span>
                </div>
              )}
            />
          </div>

          {!consignorPartyId && consignorName.trim().length > 2 && (
            <label className="flex items-center gap-2 text-[11px] font-medium text-fp-primary-dark dark:text-slate-300 bg-fp-primary-soft dark:bg-slate-800 p-2 rounded-lg border border-fp-border dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveConsignorAsParty}
                onChange={(e) => setSaveConsignorAsParty(e.target.checked)}
                className="rounded text-fp-primary focus:ring-fp-primary"
              />
              <span>Save &ldquo;{consignorName}&rdquo; as a reusable Master Party</span>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isGstRelevant && (
              <div>
                <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
                  Consignor GSTIN
                </label>
                <input
                  type="text"
                  maxLength={15}
                  placeholder="10AAAAA0000A1Z5"
                  value={consignorGstNo}
                  onChange={(e) => setConsignorGstNo(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
                />
              </div>
            )}

            <div className={!isGstRelevant ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
                Sender Mobile
              </label>
              <input
                type="tel"
                maxLength={10}
                inputMode="numeric"
                placeholder="9876543210"
                value={consignorMobile}
                onChange={(e) => setConsignorMobile(sanitizeMobile(e.target.value))}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
              Pickup / Sender Address
            </label>
            <textarea
              rows={2}
              placeholder="Sender address, warehouse, city, pin"
              value={consignorAddress}
              onChange={(e) => setConsignorAddress(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
            />
          </div>
        </div>

        {/* Consignee (Receiver) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-fp-border-light dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-fp-border-light dark:border-slate-800 pb-2">
            <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-fp-info" /> 2.2 Consignee (Receiver) *
            </div>
            {consigneePartyId && (
              <span className="text-[10px] font-bold px-2 py-0.5 bg-fp-primary-soft dark:bg-slate-800 text-fp-primary-dark dark:text-fp-primary border border-fp-border dark:border-slate-700 rounded">
                Linked Master Party #{consigneePartyId}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
              Consignee / Receiver Name *
            </label>
            <SearchableSelect<PartyLookupItem>
              value={consigneeName}
              placeholder="Search Receiver (Party B) or type new..."
              onSearch={(q) => partyService.lookupParties(q)}
              getItemKey={(p) => p.id}
              getItemLabel={(p) => p.name}
              onChangeText={(t) => {
                setConsigneeName(t);
                setConsigneePartyId(undefined);
              }}
              onSelect={handleSelectConsignee}
              renderItem={(p) => (
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {p.gstNo ? `GST: ${p.gstNo}` : "Unregistered"} {p.city ? `• ${p.city}` : ""}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded">
                    {p.partyType === 0 ? "Consignor" : p.partyType === 1 ? "Consignee" : "Both"}
                  </span>
                </div>
              )}
            />
          </div>

          {!consigneePartyId && consigneeName.trim().length > 2 && (
            <label className="flex items-center gap-2 text-[11px] font-medium text-fp-primary-dark dark:text-slate-300 bg-fp-primary-soft dark:bg-slate-800 p-2 rounded-lg border border-fp-border dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveConsigneeAsParty}
                onChange={(e) => setSaveConsigneeAsParty(e.target.checked)}
                className="rounded text-fp-primary focus:ring-fp-primary"
              />
              <span>Save &ldquo;{consigneeName}&rdquo; as a reusable Master Party</span>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isGstRelevant && (
              <div>
                <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
                  Consignee GSTIN
                </label>
                <input
                  type="text"
                  maxLength={15}
                  placeholder="10BBBBB0000B1Z6"
                  value={consigneeGstNo}
                  onChange={(e) => setConsigneeGstNo(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
                />
              </div>
            )}

            <div className={!isGstRelevant ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
                Receiver Contact Mobile
              </label>
              <input
                type="tel"
                maxLength={10}
                inputMode="numeric"
                placeholder="9876543210"
                value={consigneeMobile}
                onChange={(e) => setConsigneeMobile(sanitizeMobile(e.target.value))}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1">
              Destination Delivery Address
            </label>
            <textarea
              rows={2}
              placeholder="Recipient address in destination city, shop/godown number, pin"
              value={consigneeAddress}
              onChange={(e) => setConsigneeAddress(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: Customer Commercial Bill Intake & Photo Upload */}
      <CustomerInvoicesTable
        invoices={customerInvoices}
        onChange={handleCustomerInvoicesChange}
        disabled={loading}
      />

      {/* SECTION 4: Cargo Items Table */}
      <CargoItemsTable items={items} onChange={handleItemsChange} />

      {/* SECTION 5: Dynamic Charges Table & Real-time Ledger */}
      <DynamicChargesTable
        totalFreight={totalFreight}
        onTotalFreightChange={setTotalFreight}
        chargeItems={chargeItems}
        onChargeItemsChange={setChargeItems}
        taxTreatment={taxTreatment}
        totalTaxAmount={totalTaxAmount}
        onTotalTaxAmountChange={setTotalTaxAmount}
        paymentTerm={paymentTerm}
        onPaymentTermChange={handlePaymentTermChange}
        paidAmount={paidAmount}
        onPaidAmountChange={setPaidAmount}
        isSpotPayment={isSpotPayment}
        onIsSpotPaymentChange={setIsSpotPayment}
        paymentMode={paymentMode}
        onPaymentModeChange={setPaymentMode}
        paymentReference={paymentReference}
        onPaymentReferenceChange={setPaymentReference}
        fromLocation={fromLocation}
        toLocation={toLocation}
        consignorGstNo={consignorGstNo}
        consigneeGstNo={consigneeGstNo}
        supplierStateCode={bookingLocationStateCode}
      />

      {/* SECTION 6: Tax Treatment & GST Regime */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-fp-border-light dark:border-slate-800 p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-fp-border-light dark:border-slate-800 pb-2.5 gap-1">
          <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200 flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-fp-primary" /> 6. GST Treatment
          </div>
          <span className="text-[11px] text-fp-text-secondary font-medium">Controls GST calculation on freight</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TAX_TREATMENT_OPTIONS.map((opt) => {
            const isSelected = taxTreatment === opt.value;
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setTaxTreatment(opt.value);
                  if (opt.value === TaxTreatment.NonTaxable) {
                    setTotalTaxAmount(0);
                  }
                }}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? "bg-fp-primary-soft dark:bg-slate-800 border-fp-primary ring-1 ring-fp-primary/30"
                    : "bg-white dark:bg-slate-800 border-fp-border dark:border-slate-700 hover:bg-fp-primary-wash dark:hover:bg-slate-755"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 text-fp-primary" />
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-fp-primary" />
                  )}
                </div>
                <div>
                  <div className={`text-xs font-bold ${isSelected ? "text-fp-text-primary dark:text-white" : "text-fp-text-primary dark:text-slate-200"}`}>
                    {opt.label}
                  </div>
                  <div className="text-[10px] text-fp-text-secondary mt-0.5 leading-tight">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* GST Paid By */}
        {isGstRelevant && (
          <div className="p-3.5 bg-fp-background dark:bg-slate-800/60 rounded-lg border border-fp-border-light dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-3">
            <div className="text-xs font-bold text-fp-text-primary dark:text-slate-200 flex items-center gap-1.5 shrink-0">
              <Building2 className="w-4 h-4 text-fp-text-secondary dark:text-slate-300" /> GST Liability & Paid By:
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              {[
                { value: "Transporter", label: "Transporter" },
                { value: "Consignee", label: "Consignee" },
                { value: "Consignor", label: "Consignor" },
              ].map((opt) => {
                const s = (gstPaidBy || "").toLowerCase();
                const isChecked =
                  gstPaidBy === opt.value ||
                  (opt.value === "Transporter" && s.includes("trans")) ||
                  (opt.value === "Consignee" && s.includes("consignee")) ||
                  (opt.value === "Consignor" && (s.includes("consignor") || s.includes("consigner")));
                return (
                  <label key={opt.value} className="flex items-center gap-1.5 text-xs font-semibold text-fp-text-primary dark:text-slate-300 cursor-pointer">
                    <input
                      type="radio"
                      name="gstPaidBy"
                      checked={isChecked}
                      onChange={() => setGstPaidBy(opt.value)}
                      className="text-fp-primary focus:ring-fp-primary w-4 h-4 cursor-pointer"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 7: Delivery Remarks & Final Submit */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-fp-border-light dark:border-slate-800 p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1.5">
              Operational Remarks / Delivery Instructions
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Handle with care, deliver at godown, call receiver before delivery"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-1 focus:ring-fp-primary focus:border-fp-primary"
            />
          </div>
        </div>
      </div>

      {/* Standardized Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          disabled={loading}
          className="btn-secondary"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="btn-primary"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Submitting...</span>
            </>
          ) : initialId ? (
            "Update"
          ) : (
            "Create"
          )}
        </button>
      </div>
    </form>
  );
}
