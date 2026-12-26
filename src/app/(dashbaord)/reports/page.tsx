"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  TripProfitabilityReportDto,
  TaxSummaryReportDto,
  PartyOutstandingReportDto,
  VendorPayableReportDto,
  BookingRegisterReportDto,
} from "@/types/tms";
import { Shipment, ShipmentStatus, PaymentTerm, TaxTreatment } from "@/types/shipment";
import { reportService } from "services/reportService";
import { useNavigation } from "@/context/NavigationContext";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import { renderPrintHeaderHtml, PRINT_HEADER_CSS, openPrintWindow } from "@/utils/print/printHeader";
import { printShipment, printMultipleShipments } from "@/utils/print/printShipment";
import { BiltyPrintOptions } from "@/utils/print/shipmentPrintTemplate";
import PrintOptionsModal from "@/app/components/print/PrintOptionsModal";
import { DatePicker, CustomSelect } from "@/app/components/ui";
import TablePagination from "@/app/components/ui/TablePagination";
import { toast } from "@/context/ToastContext";
import {
  BarChart3,
  Printer,
  Download,
  TrendingUp,
  Landmark,
  Building2,
  Handshake,
  Package,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  CreditCard,
  Calendar,
  CheckSquare,
  Square,
  FileCheck2,
  Eye,
  CheckCircle2,
  ShieldCheck,
  Percent,
  AlertCircle,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/utils/configFormatter";

type ReportTab = "booking" | "vendorLedger" | "partyLedger" | "profitability" | "gst";

type BillTypeFilter = "ALL" | "PAID" | "TO_PAY" | "TBB";

type DueFilter = "ALL" | "RECEIVED" | "DUE";

function ReportsContent() {
  const searchParams = useSearchParams();
  const { menu, hasPermission, permissions } = useNavigation();

  const [activeTab, setActiveTab] = useState<ReportTab>("booking");
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [datePreset, setDatePreset] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [billTypeFilter, setBillTypeFilter] = useState<BillTypeFilter>("ALL");
  const [partyFilter, setPartyFilter] = useState<string>("ALL");
  const [dueFilter, setDueFilter] = useState<DueFilter>("ALL");

  // Selection for bulk actions (like printing multiple bilties)
  const [selectedShipmentIds, setSelectedShipmentIds] = useState<number[]>([]);

  // Print Modal State
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [shipmentsToPrint, setShipmentsToPrint] = useState<Shipment[]>([]);
  const [printModalTitle, setPrintModalTitle] = useState("Print Bilty / Waybill");
  const [printModalSubtitle, setPrintModalSubtitle] = useState("Choose which copy to print for the customer.");

  // Settlement Viewer Modal State
  const [viewSettlementShipment, setViewSettlementShipment] = useState<Shipment | null>(null);
  const [viewSettlementModalOpen, setViewSettlementModalOpen] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [profitability, setProfitability] = useState<TripProfitabilityReportDto | null>(null);
  const [gstSummary, setGstSummary] = useState<TaxSummaryReportDto | null>(null);
  const [partyLedger, setPartyLedger] = useState<PartyOutstandingReportDto[]>([]);
  const [vendorLedger, setVendorLedger] = useState<VendorPayableReportDto[]>([]);
  const [booking, setBooking] = useState<BookingRegisterReportDto | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) {
      if (tabParam.includes("profit")) setActiveTab("profitability");
      else if (tabParam.includes("tax") || tabParam.includes("gst")) setActiveTab("gst");
      else if (tabParam.includes("party") || tabParam.includes("customer")) setActiveTab("partyLedger");
      else if (tabParam.includes("vendor")) setActiveTab("vendorLedger");
      else if (tabParam.includes("booking") || tabParam.includes("consignment")) setActiveTab("booking");
    }

    const paymentParam = searchParams.get("paymentFilter") || searchParams.get("dueFilter") || searchParams.get("paymentStatus");
    if (paymentParam) {
      const p = paymentParam.toLowerCase();
      if (p.includes("receive") || p === "paid" || p === "zero") {
        setDueFilter("RECEIVED");
      } else if (p.includes("due") || p.includes("outstanding") || p.includes("pending")) {
        setDueFilter("DUE");
      }
    }
  }, [searchParams]);

  // Reset pagination and selection on filter / tab changes
  useEffect(() => {
    setCurrentPage(1);
    setSelectedShipmentIds([]);
  }, [activeTab, searchQuery, billTypeFilter, partyFilter, fromDate, toDate, dueFilter]);

  useEffect(() => {
    fetchReportData();
  }, [activeTab, fromDate, toDate]);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      if (activeTab === "profitability") {
        const res = await reportService.getTripProfitabilityReport({ fromDate, toDate });
        setProfitability(res);
      } else if (activeTab === "gst") {
        const res = await reportService.getTaxSummaryReport({ fromDate, toDate });
        setGstSummary(res);
      } else if (activeTab === "partyLedger") {
        const res = await reportService.getPartyOutstandingReport();
        setPartyLedger(res || []);
      } else if (activeTab === "vendorLedger") {
        const res = await reportService.getVendorPayableReport();
        setVendorLedger(res || []);
      } else if (activeTab === "booking") {
        const res = await reportService.getBookingRegister({ fromDate, toDate });
        setBooking(res);
      }
    } catch (err) {
      console.error("Fetch report error:", err);
    } finally {
      setLoading(false);
    }
  };

  const statusLabel = (s?: ShipmentStatus | number): string => {
    switch (s) {
      case ShipmentStatus.Draft:
      case 0:
        return "Draft";
      case ShipmentStatus.Booked:
      case 1:
        return "Booked";
      case ShipmentStatus.Manifested:
      case 2:
        return "Manifested";
      case ShipmentStatus.InTransit:
      case 3:
        return "In Transit";
      case ShipmentStatus.OutForDelivery:
      case 4:
        return "Out for Delivery";
      case ShipmentStatus.Delivered:
      case 5:
        return "Delivered";
      case ShipmentStatus.Returned:
      case 6:
        return "Returned";
      case ShipmentStatus.Cancelled:
      case 7:
        return "Cancelled";
      default:
        return "—";
    }
  };

  const paymentTermLabel = (t?: PaymentTerm | number): string => {
    switch (t) {
      case PaymentTerm.Paid:
      case 1:
        return "PAID";
      case PaymentTerm.TBB:
      case 2:
        return "TBB";
      case PaymentTerm.ToPay:
      case 0:
      default:
        return "TO PAY";
    }
  };

  const taxTreatmentLabel = (t?: TaxTreatment | number): string => {
    switch (t) {
      case TaxTreatment.GST_Regular:
      case 1:
        return "GST Regular";
      case TaxTreatment.GST_RCM:
      case 2:
        return "GST RCM";
      case TaxTreatment.Exempt:
      case 3:
        return "Exempt";
      case TaxTreatment.NonTaxable:
      case 0:
        return "Non-Taxable";
      default:
        return "—";
    }
  };

  // Subtle, premium badge colors matching FleetPulse palette
  const renderPaymentTermBadge = (t?: PaymentTerm | number) => {
    const label = paymentTermLabel(t);
    if (label === "PAID") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          PAID
        </span>
      );
    }
    if (label === "TBB") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-500"></span>
          TBB
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
        TO PAY
      </span>
    );
  };

  // Extract distinct parties across consignor & consignee in booking register
  const uniqueParties = useMemo(() => {
    const records = booking?.records || [];
    const partyMap = new Map<string, number>();
    records.forEach((r) => {
      const consignor = r.consignorName?.trim();
      if (consignor) partyMap.set(consignor, (partyMap.get(consignor) || 0) + 1);
      const consignee = r.consigneeName?.trim();
      if (consignee && consignee !== consignor) {
        partyMap.set(consignee, (partyMap.get(consignee) || 0) + 1);
      }
    });
    return Array.from(partyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [booking]);

  // -------------------------------------------------------------
  // Filtered Datasets with live search, bill type, and party filtering
  // -------------------------------------------------------------
  const baseBookingRecords = useMemo(() => {
    const records = booking?.records || [];
    return records.filter((r) => {
      // Bill type filter
      if (billTypeFilter !== "ALL") {
        const term = paymentTermLabel(r.paymentTerm);
        if (billTypeFilter === "PAID" && term !== "PAID") return false;
        if (billTypeFilter === "TO_PAY" && term !== "TO PAY") return false;
        if (billTypeFilter === "TBB" && term !== "TBB") return false;
      }
      // Party filter
      if (partyFilter !== "ALL") {
        const p = partyFilter.toLowerCase();
        const consignor = (r.consignorName || "").toLowerCase();
        const consignee = (r.consigneeName || "").toLowerCase();
        if (consignor !== p && consignee !== p) return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const gr = (r.shipmentNo || "").toLowerCase();
        const consignor = (r.consignorName || "").toLowerCase();
        const consignee = (r.consigneeName || "").toLowerCase();
        const from = (r.fromLocation || "").toLowerCase();
        const to = (r.toLocation || "").toLowerCase();
        const truck = (r.truckNo || "").toLowerCase();
        const inv = (r.invoiceNo || "").toLowerCase();
        return (
          gr.includes(q) ||
          consignor.includes(q) ||
          consignee.includes(q) ||
          from.includes(q) ||
          to.includes(q) ||
          truck.includes(q) ||
          inv.includes(q)
        );
      }
      return true;
    });
  }, [booking, billTypeFilter, partyFilter, searchQuery]);

  const filteredBookingRecords = useMemo(() => {
    if (dueFilter === "RECEIVED") {
      return baseBookingRecords.filter((r) => (r.dueAmount || 0) <= 0);
    }
    if (dueFilter === "DUE") {
      return baseBookingRecords.filter((r) => (r.dueAmount || 0) > 0);
    }
    return baseBookingRecords;
  }, [baseBookingRecords, dueFilter]);

  const filteredVendorLedger = useMemo(() => {
    return vendorLedger.filter((v) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (v.vendorName || "").toLowerCase().includes(q) ||
        (v.panNo || "").toLowerCase().includes(q) ||
        (v.mobile || "").toLowerCase().includes(q)
      );
    });
  }, [vendorLedger, searchQuery]);

  const filteredPartyLedger = useMemo(() => {
    return partyLedger.filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (p.partyName || "").toLowerCase().includes(q) ||
        (p.gstNo || "").toLowerCase().includes(q) ||
        (p.mobile || "").toLowerCase().includes(q)
      );
    });
  }, [partyLedger, searchQuery]);

  const filteredTripProfitability = useMemo(() => {
    const list = profitability?.tripDetails || [];
    return list.filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (t.tripNo || "").toLowerCase().includes(q) ||
        (t.vehicleNo || "").toLowerCase().includes(q) ||
        (t.driverName || "").toLowerCase().includes(q) ||
        (t.originLocation || "").toLowerCase().includes(q) ||
        (t.destinationLocation || "").toLowerCase().includes(q)
      );
    });
  }, [profitability, searchQuery]);

  // Paginated Slices
  const paginatedBooking = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBookingRecords.slice(start, start + pageSize);
  }, [filteredBookingRecords, currentPage, pageSize]);

  const paginatedVendor = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredVendorLedger.slice(start, start + pageSize);
  }, [filteredVendorLedger, currentPage, pageSize]);

  const paginatedParty = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPartyLedger.slice(start, start + pageSize);
  }, [filteredPartyLedger, currentPage, pageSize]);

  const paginatedTrips = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTripProfitability.slice(start, start + pageSize);
  }, [filteredTripProfitability, currentPage, pageSize]);

  // Total count for current active tab
  const totalRecordsCount = useMemo(() => {
    if (activeTab === "booking") return filteredBookingRecords.length;
    if (activeTab === "vendorLedger") return filteredVendorLedger.length;
    if (activeTab === "partyLedger") return filteredPartyLedger.length;
    if (activeTab === "profitability") return filteredTripProfitability.length;
    return 0;
  }, [activeTab, filteredBookingRecords, filteredVendorLedger, filteredPartyLedger, filteredTripProfitability]);

  const totalPages = Math.max(1, Math.ceil(totalRecordsCount / pageSize));

  // Selection Helpers for Bulk Printing
  const isAllSelected = useMemo(() => {
    if (filteredBookingRecords.length === 0) return false;
    return filteredBookingRecords.every((r) => r.id && selectedShipmentIds.includes(r.id));
  }, [filteredBookingRecords, selectedShipmentIds]);

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedShipmentIds([]);
    } else {
      const allIds = filteredBookingRecords.map((r) => r.id).filter(Boolean) as number[];
      setSelectedShipmentIds(allIds);
    }
  };

  const toggleSelectRow = (id?: number) => {
    if (!id) return;
    setSelectedShipmentIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Quick Date Preset Helpers
  const handleDatePresetChange = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    if (preset === "ALL") {
      setFromDate("");
      setToDate("");
    } else if (preset === "TODAY") {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === "THIS_MONTH") {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      setFromDate(firstDay);
      setToDate(todayStr);
    } else if (preset === "LAST_MONTH") {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10);
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10);
      setFromDate(firstDay);
      setToDate(lastDay);
    } else if (preset === "LAST_30_DAYS") {
      const past = new Date();
      past.setDate(now.getDate() - 30);
      setFromDate(past.toISOString().slice(0, 10));
      setToDate(todayStr);
    }
  };

  // Open Print Modal for a Single Row
  const handleInitiateRowPrint = (shipment: Shipment) => {
    setShipmentsToPrint([shipment]);
    setPrintModalTitle(`Print Bilty — ${shipment.shipmentNo || "Waybill"}`);
    setPrintModalSubtitle(`Target Party / Customer: ${shipment.consigneeName || shipment.consignorName || "Consignee"}`);
    setPrintModalOpen(true);
  };

  // Open Print Modal for Bulk Selected/Filtered Bilties
  const handleInitiateBulkPrint = () => {
    const recordsToPrint =
      selectedShipmentIds.length > 0
        ? filteredBookingRecords.filter((r) => r.id && selectedShipmentIds.includes(r.id))
        : filteredBookingRecords;

    if (recordsToPrint.length === 0) {
      toast.error("No bilties found matching your selection.");
      return;
    }

    setShipmentsToPrint(recordsToPrint);
    setPrintModalTitle(`Batch Print Bilties (${recordsToPrint.length} Bilties)`);
    setPrintModalSubtitle(
      partyFilter !== "ALL"
        ? `Preparing batch print for ${partyFilter} (Customer)`
        : `Preparing batch print for ${recordsToPrint.length} filtered bilties`
    );
    setPrintModalOpen(true);
  };

  // Execute printing once copy and layout options are chosen in the modal
  const handleExecutePrint = async (opts: BiltyPrintOptions) => {
    if (shipmentsToPrint.length === 1) {
      await printShipment(shipmentsToPrint[0], opts);
    } else {
      await printMultipleShipments(shipmentsToPrint, opts);
    }
  };

  // -------------------------------------------------------------
  // Rich Export Dataset (Exports comprehensive metadata)
  // -------------------------------------------------------------
  const getReportDataset = (): { title: string; headers: string[]; rows: (string | number)[][] } => {
    if (activeTab === "profitability") {
      return {
        title: "Trip Profitability Report",
        headers: [
          "Trip No",
          "Trip Date",
          "Vehicle No",
          "Driver Name",
          "Origin Location",
          "Destination Location",
          "Freight Revenue (₹)",
          "Total Trip Cost (₹)",
          "Net Profit (₹)",
          "Profit Margin %",
        ],
        rows: filteredTripProfitability.map((t) => [
          t.tripNo,
          formatDate(t.tripDate),
          t.vehicleNo || "-",
          t.driverName || "-",
          t.originLocation || "-",
          t.destinationLocation || "-",
          t.revenue,
          t.totalCost,
          t.netProfit,
          `${(t.profitMarginPct || 0).toFixed(2)}%`,
        ]),
      };
    }
    if (activeTab === "gst") {
      return {
        title: "GST Tax Compliance Summary Report",
        headers: ["Metric", "Amount (₹)"],
        rows: [
          ["Taxable Freight (Regular)", gstSummary?.totalTaxableFreight || 0],
          ["GST RCM Freight (Reverse Charge)", gstSummary?.totalGstRcmFreight || 0],
          ["Exempt & Non-Taxable Freight", gstSummary?.totalNonTaxableFreight || 0],
          ["Total GST Tax Collected", gstSummary?.totalTaxCollected || 0],
          ["Total Shipments Count", gstSummary?.totalShipmentsCount || 0],
        ],
      };
    }
    if (activeTab === "partyLedger") {
      return {
        title: "Customer Accounts Receivable Ledger",
        headers: [
          "Customer / Party Name",
          "GSTIN",
          "Mobile / Contact",
          "Total Billed Amount (₹)",
          "Total Amount Paid (₹)",
          "Balance Outstanding Due (₹)",
        ],
        rows: filteredPartyLedger.map((p) => [
          p.partyName,
          p.gstNo || "Unregistered",
          p.mobile || "-",
          p.totalBilledAmount,
          p.totalPaidAmount,
          p.totalOutstandingDue,
        ]),
      };
    }
    if (activeTab === "vendorLedger") {
      return {
        title: "Market Fleet Vendor & Broker Payable Ledger",
        headers: [
          "Vendor / Broker Name",
          "PAN Number",
          "Mobile / Contact",
          "Total Lorry Hire Amount (₹)",
          "Advances Paid (₹)",
          "TDS Deducted (₹)",
          "Net Balance Payable (₹)",
        ],
        rows: filteredVendorLedger.map((v) => [
          v.vendorName,
          v.panNo || "No PAN",
          v.mobile || "-",
          v.totalHireAmount,
          v.totalAdvancePaid,
          v.totalTdsDeducted,
          v.totalBalancePayable,
        ]),
      };
    }

    // Default: Booking Register (with rich columns exported)
    return {
      title: "Consignment Booking Register",
      headers: [
        "GR No",
        "Booking Date",
        "Bill Type",
        "Status",
        "Consignor Name",
        "Consignor GSTIN",
        "Consignor Mobile",
        "Consignee Name",
        "Consignee GSTIN",
        "Consignee Mobile",
        "Origin (From)",
        "Destination (To)",
        "Vehicle / Truck No",
        "E-Way Bill No",
        "Party Inv No",
        "Party Inv Date",
        "Declared Goods Value (₹)",
        "Freight (₹)",
        "Other Charges (₹)",
        "GST Amount (₹)",
        "Grand Total (₹)",
        "Received / Collected (₹)",
        "Deduction / Diff (₹)",
        "Deduction Reason",
        "Deduction Remarks",
        "Settlement Payment Mode",
        "Settlement Ref / UTR",
        "Delivered To",
        "Delivery Date",
        "Due Amount (₹)",
        "Tax Treatment",
      ],
      rows: filteredBookingRecords.map((r) => {
        const received = r.settledReceivedAmount ?? r.paidAmount ?? (r.isSettled ? r.grandTotal : 0);
        const deduction = r.settledDiscountAmount ?? (r.isSettled && (r.grandTotal - received) > 0 ? (r.grandTotal - received) : 0);
        return [
          r.shipmentNo || "-",
          r.shipmentDate ? formatDate(r.shipmentDate) : "-",
          paymentTermLabel(r.paymentTerm),
          statusLabel(r.status),
          r.consignorName || "-",
          r.consignorGstNo || "-",
          r.consignorMobile || "-",
          r.consigneeName || "-",
          r.consigneeGstNo || "-",
          r.consigneeMobile || "-",
          r.fromLocation || "-",
          r.toLocation || "-",
          r.truckNo || "-",
          r.ewayBillNo || "-",
          r.invoiceNo || "-",
          r.invoiceDate ? formatDate(r.invoiceDate) : "-",
          r.goodsValue || 0,
          r.totalFreight || 0,
          r.totalOtherCharges || 0,
          r.totalTaxAmount || 0,
          r.grandTotal || 0,
          received,
          deduction,
          r.discountReason || "-",
          r.discountRemarks || "-",
          r.settledPaymentMode || "-",
          r.settlementReferenceNo || "-",
          r.deliveredTo || "-",
          r.deliveryDate ? formatDate(r.deliveryDate) : "-",
          r.dueAmount || 0,
          taxTreatmentLabel(r.taxTreatment),
        ];
      }),
    };
  };

  const handleExportCsv = () => {
    const { title, headers, rows } = getReportDataset();
    if (rows.length === 0) {
      toast.info("No data available to export for this report filter.");
      return;
    }
    const esc = (v: string | number) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} records to CSV.`);
  };

  const handlePrint = () => {
    const { title, headers, rows } = getReportDataset();
    const escHtml = (s: string) =>
      s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
    const numericCols = new Set<number>();
    headers.forEach((h, i) => {
      if (/revenue|cost|profit|amount|billed|paid|balance|freight|total|hire|tds|due|value/i.test(h)) numericCols.add(i);
    });
    const thead = `<tr>${headers
      .map((h, i) => `<th style="text-align:${numericCols.has(i) ? "right" : "left"}">${escHtml(h)}</th>`)
      .join("")}</tr>`;
    const tbody =
      rows.length > 0
        ? rows
            .map(
              (r) =>
                `<tr>${r
                  .map((c, i) => {
                    const isNum = typeof c === "number";
                    const val = isNum
                      ? c.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : escHtml(String(c ?? ""));
                    return `<td style="${isNum || numericCols.has(i) ? "text-align:right;font-family:monospace;" : ""}">${val}</td>`;
                  })
                  .join("")}</tr>`
            )
            .join("")
        : `<tr><td colspan="${headers.length}" style="text-align:center;padding:24px;color:#6b7280;">No records for this report / period.</td></tr>`;
    const period =
      fromDate || toDate
        ? `<div class="rp-period">Period: ${escHtml(fromDate || "Start")} to ${escHtml(toDate || "Present")}</div>`
        : "";
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>
      ${PRINT_HEADER_CSS}
      @media print { body { margin: 0; padding: 10mm; } @page { size: A4 landscape; margin: 8mm; } }
      body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #111; margin: 20px auto; max-width: 1200px; }
      .rp-title { text-align:center; font-size:15px; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; margin:8px 0 2px; color:#1e293b; }
      .rp-period { text-align:center; font-size:11px; color:#6b7280; margin-bottom:12px; }
      table { width:100%; border-collapse:collapse; font-size:10px; }
      th { background:#f1f5f9; border:1px solid #cbd5e1; padding:5px 6px; font-weight:700; text-transform:uppercase; font-size:9px; }
      td { border:1px solid #e2e8f0; padding:4px 6px; }
    </style></head><body onload="(window.__ktPrint||window.print)()">
      ${renderPrintHeaderHtml()}
      <div class="rp-title">${escHtml(title)}</div>
      ${period}
      <table><thead>${thead}</thead><tbody>${tbody}</tbody></table>
    </body></html>`;
    openPrintWindow(html);
  };

  const reportTabs = [
    { id: "booking", label: "Booking Register", icon: Package, permissionKey: "reports.booking_register" },
    { id: "vendorLedger", label: "Vendor Payables", icon: Handshake, permissionKey: "reports.vendor_payables" },
    { id: "partyLedger", label: "Customer Outstanding", icon: Building2, permissionKey: "reports.party_outstanding" },
    { id: "profitability", label: "Trip Profitability", icon: TrendingUp, permissionKey: "reports.trip_profitability" },
    { id: "gst", label: "GST Tax Compliance", icon: Landmark, permissionKey: "reports.tax_summary" },
  ];

  // Filter tabs by per-report permissions. Memoized on `permissions` so the list
  // recomputes when NavigationContext finishes loading the user's grants.
  const visibleReportTabs = useMemo(
    () => reportTabs.filter((t) => hasPermission(t.permissionKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permissions],
  );

  // If the current activeTab filters out (e.g. permission revoked at runtime, or
  // the user navigated in with a saved tab they no longer have), fall back to the
  // first visible one so the page never renders a tab panel with no header.
  useEffect(() => {
    if (visibleReportTabs.length > 0 && !visibleReportTabs.find((t) => t.id === activeTab)) {
      setActiveTab(visibleReportTabs[0].id as ReportTab);
    }
  }, [visibleReportTabs, activeTab]);

  // Render responsive pagination footer control
  const renderPagination = () => {
    if (activeTab === "gst" || totalRecordsCount === 0) return null;

    return (
      <TablePagination
        page={currentPage}
        pageSize={pageSize}
        totalCount={totalRecordsCount}
        onPageChange={setCurrentPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setCurrentPage(1);
        }}
        alwaysShow={true}
      />
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-fp-border-light dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-fp-primary-soft dark:bg-slate-800 flex items-center justify-center text-fp-primary font-bold text-lg shadow-xs">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-fp-text-primary dark:text-white tracking-tight">
                Reports
              </h1>
              <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
                Booking register, vendor payables, customer balances, trip P&amp;L and GST.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCsv}
            className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Report Switcher Tabs & Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 p-4 shadow-xs space-y-4">
        {/* Horizontal Navigation Tabs */}
        {visibleReportTabs.length === 0 ? (
          <div className="flex items-center justify-center py-6 px-4 rounded-xl bg-fp-background dark:bg-slate-800/60 border border-dashed border-fp-border dark:border-slate-700 text-xs text-fp-text-secondary dark:text-slate-400 font-medium">
            No reports available for your role. Ask your administrator to grant one of the <code className="mx-1 font-mono text-fp-primary-dark">reports.*</code> permissions.
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full overflow-x-auto pb-1 scrollbar-thin">
            {visibleReportTabs.map((tab) => {
              const isSelected = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as ReportTab)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? "bg-fp-primary text-white shadow-xs"
                      : "bg-fp-background dark:bg-slate-800 text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-700 hover:text-fp-primary-dark border border-fp-border-light dark:border-slate-700"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Filter Controls Bar with CustomSelect & DateRangePicker */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-fp-border-light dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {/* Search Box */}
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fp-text-muted" />
              <input
                type="text"
                placeholder="Search name, GR, invoice, route..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-fp-background dark:bg-slate-800/80 border border-fp-border dark:border-slate-700 rounded-xl text-xs text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:border-fp-primary focus:ring-1 focus:ring-fp-primary transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fp-text-muted hover:text-fp-text-secondary cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Party Filter Dropdown (Booking Register) */}
            {activeTab === "booking" && (
              <CustomSelect
                value={partyFilter}
                onChange={(val) => setPartyFilter(String(val))}
                icon={<Building2 className="w-3.5 h-3.5" />}
                searchable={true}
                options={[
                  { label: `All Parties (${uniqueParties.length})`, value: "ALL" },
                  ...uniqueParties.map((p) => ({
                    label: p.name,
                    value: p.name,
                    badge: p.count,
                  })),
                ]}
                className="w-full sm:w-auto min-w-[180px]"
              />
            )}

            {/* Bill Type Filter (Booking Register) */}
            {activeTab === "booking" && (
              <CustomSelect
                value={billTypeFilter}
                onChange={(val) => setBillTypeFilter(val as BillTypeFilter)}
                icon={<CreditCard className="w-3.5 h-3.5" />}
                options={[
                  { label: "All Bill Types", value: "ALL" },
                  { label: "TBB (To Be Billed)", value: "TBB" },
                  { label: "PAID", value: "PAID" },
                  { label: "TO PAY", value: "TO_PAY" },
                ]}
                className="w-full sm:w-auto min-w-[150px]"
              />
            )}
          </div>

          {/* Date Range Controls: Quick Preset CustomSelect & 2 Uniform Date Pickers */}
          {(activeTab === "profitability" || activeTab === "gst" || activeTab === "booking") && (
            <div className="flex flex-wrap items-center gap-2 text-xs w-full lg:w-auto justify-end">
              <CustomSelect
                value={datePreset}
                onChange={(val) => handleDatePresetChange(String(val))}
                icon={<Calendar className="w-3.5 h-3.5" />}
                options={[
                  { label: "All Dates", value: "ALL" },
                  { label: "Today", value: "TODAY" },
                  { label: "This Month", value: "THIS_MONTH" },
                  { label: "Last Month", value: "LAST_MONTH" },
                  { label: "Last 30 Days", value: "LAST_30_DAYS" },
                  ...(datePreset === "CUSTOM" ? [{ label: "Custom Range", value: "CUSTOM" }] : []),
                ]}
                className="w-full sm:w-auto min-w-[130px]"
              />

              <div className="flex items-center gap-1.5 w-full sm:w-auto min-w-0">
                <DatePicker
                  value={fromDate}
                  onChange={(d) => {
                    setFromDate(d);
                    setDatePreset("CUSTOM");
                  }}
                  placeholder="From Date"
                  maxDate={toDate || new Date().toISOString().slice(0, 10)}
                  direction="down"
                  align="right"
                  disableFutureDates={true}
                  className="flex-1 min-w-0 sm:flex-none sm:w-36 sm:min-w-[140px]"
                />
                <span className="text-slate-400 font-semibold text-xs shrink-0">to</span>
                <DatePicker
                  value={toDate}
                  onChange={(d) => {
                    setToDate(d);
                    setDatePreset("CUSTOM");
                  }}
                  placeholder="To Date"
                  minDate={fromDate}
                  maxDate={new Date().toISOString().slice(0, 10)}
                  direction="down"
                  align="right"
                  disableFutureDates={true}
                  className="flex-1 min-w-0 sm:flex-none sm:w-36 sm:min-w-[140px]"
                />
              </div>

              {(fromDate || toDate || searchQuery || billTypeFilter !== "ALL" || partyFilter !== "ALL" || datePreset !== "ALL" || dueFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate("");
                    setToDate("");
                    setDatePreset("ALL");
                    setSearchQuery("");
                    setBillTypeFilter("ALL");
                    setPartyFilter("ALL");
                    setDueFilter("ALL");
                  }}
                  title="Clear all filters"
                  className="p-2 text-xs text-fp-error hover:bg-rose-50 dark:bg-rose-950/30 dark:hover:bg-rose-950/40 rounded-xl transition cursor-pointer flex items-center gap-1 border border-rose-200 dark:border-rose-900/50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-bold">Clear</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {loading && (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800">
          <div className="w-8 h-8 mx-auto border-3 border-fp-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-3 text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Loading report records...</p>
        </div>
      )}

      {/* ============================================================= */}
      {/* REPORT 1: BOOKING REGISTER (With Party Filter & Bulk Print)    */}
      {/* ============================================================= */}
      {activeTab === "booking" && !loading && (
        <div className="space-y-4">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {/* Total Bookings Card */}
            <div
              onClick={() => setDueFilter("ALL")}
              className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border transition-all cursor-pointer ${
                dueFilter === "ALL"
                  ? "border-fp-primary shadow-sm ring-1 ring-fp-primary"
                  : "border-fp-border-light dark:border-slate-800 shadow-xs hover:border-fp-border"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total Bookings</p>
                {dueFilter === "ALL" && (
                  <span className="text-[10px] font-bold text-fp-primary bg-fp-primary-soft px-1.5 py-0.5 rounded">All</span>
                )}
              </div>
              <p className="text-2xl font-extrabold text-fp-text-primary dark:text-white mt-1">
                {baseBookingRecords.length}
              </p>
            </div>

            {/* Total Freight Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total Freight</p>
              <p className="text-xl font-bold text-fp-text-primary dark:text-slate-200 font-mono mt-1">
                {formatCurrency(baseBookingRecords.reduce((s, r) => s + (r.totalFreight || 0), 0))}
              </p>
            </div>

            {/* GrandTotal Card */}
            <div
              onClick={() => setDueFilter("ALL")}
              className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs hover:border-fp-border transition-all cursor-pointer"
            >
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">GrandTotal</p>
              <p className="text-xl font-bold text-fp-primary font-mono mt-1">
                {formatCurrency(baseBookingRecords.reduce((s, r) => s + (r.grandTotal || 0), 0))}
              </p>
            </div>

            {/* Payment Received Card (Clickable Filter for Due == 0) */}
            <div
              onClick={() => setDueFilter(dueFilter === "RECEIVED" ? "ALL" : "RECEIVED")}
              className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border transition-all cursor-pointer select-none group ${
                dueFilter === "RECEIVED"
                  ? "border-emerald-500 shadow-md ring-2 ring-emerald-500/20 bg-emerald-50/30 dark:bg-emerald-950/20"
                  : "border-fp-border-light dark:border-slate-800 shadow-xs hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Payment Received</p>
                {dueFilter === "RECEIVED" && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                {formatCurrency(
                  baseBookingRecords.reduce((sum, r) => {
                    if (r.settledReceivedAmount != null && r.settledReceivedAmount > 0) {
                      return sum + r.settledReceivedAmount;
                    }
                    if (r.paidAmount != null && r.paidAmount > 0) {
                      return sum + r.paidAmount;
                    }
                    const isPaidTerm = r.paymentTerm === PaymentTerm.Paid || (r.paymentTerm as any) === 1;
                    if (isPaidTerm) {
                      return sum + (r.grandTotal || 0);
                    }
                    if (r.isSettled) {
                      return sum + Math.max(0, (r.grandTotal || 0) - (r.settledDiscountAmount || 0));
                    }
                    return sum;
                  }, 0)
                )}
              </p>
              <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-1">
                {baseBookingRecords.filter((r) => (r.dueAmount || 0) <= 0).length} bilties with zero due
              </p>
            </div>

            {/* Outstanding Due Card (Clickable Filter for Due > 0) */}
            <div
              onClick={() => setDueFilter(dueFilter === "DUE" ? "ALL" : "DUE")}
              className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border transition-all cursor-pointer select-none group ${
                dueFilter === "DUE"
                  ? "border-fp-error shadow-md ring-2 ring-rose-500/20 bg-rose-50/30 dark:bg-rose-950/20"
                  : "border-fp-border-light dark:border-slate-800 shadow-xs hover:border-rose-300 dark:hover:border-rose-700 hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-fp-error">Outstanding Due</p>
                {dueFilter === "DUE" && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-fp-error text-white">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xl font-bold text-fp-error font-mono mt-1">
                {formatCurrency(baseBookingRecords.reduce((s, r) => s + (r.dueAmount || 0), 0))}
              </p>
              <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-1">
                {baseBookingRecords.filter((r) => (r.dueAmount || 0) > 0).length} bilties with pending due
              </p>
            </div>
          </div>

          {/* Active Due Filter Status Indicator */}
          {dueFilter !== "ALL" && (
            <div className="flex items-center gap-2 p-2.5 px-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-fp-border-light dark:border-slate-800 text-xs">
              <span className="font-semibold text-fp-text-secondary dark:text-slate-400">Filtered View:</span>
              {dueFilter === "RECEIVED" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-bold text-xs bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Payment Received (Due = ₹0) • Showing {filteredBookingRecords.length} of {baseBookingRecords.length} records
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-bold text-xs bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Outstanding Due (Due &gt; ₹0) • Showing {filteredBookingRecords.length} of {baseBookingRecords.length} records
                </span>
              )}
              <button
                onClick={() => setDueFilter("ALL")}
                className="ml-auto text-xs font-semibold text-fp-primary hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>Reset to All</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs overflow-hidden">
            {/* Table Header Bar with Bulk Print Bilties Action */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200">
                  Booking Register
                </span>
                <span className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">
                  ({filteredBookingRecords.length}
                  {partyFilter !== "ALL" ? ` · ${partyFilter}` : ""})
                </span>
              </div>

              {/* Bulk Bilty Printing CTA */}
              <div className="flex items-center gap-2.5">
                {selectedShipmentIds.length > 0 && (
                  <span className="text-xs font-bold text-fp-primary">
                    {selectedShipmentIds.length} selected
                  </span>
                )}
                <button
                  onClick={handleInitiateBulkPrint}
                  disabled={filteredBookingRecords.length === 0}
                  title="Print all selected or filtered bilties with copy options"
                  className="px-3.5 py-1.5 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>
                    {selectedShipmentIds.length > 0
                      ? `Print Selected Bilties (${selectedShipmentIds.length})`
                      : `Print All Bilties (${filteredBookingRecords.length})`}
                  </span>
                </button>
              </div>
            </div>

            {/* Scrollable Single-Line Table (No line wrapping/stacking) */}
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                <thead>
                  <tr className="bg-fp-background dark:bg-slate-800/40 border-b border-fp-border-light dark:border-slate-800 text-[10px] font-bold text-fp-text-secondary dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-3 text-center w-10">
                      <button
                        onClick={toggleSelectAll}
                        aria-label="Select all shipments"
                        className="text-fp-text-secondary hover:text-fp-primary transition cursor-pointer"
                      >
                        {isAllSelected ? (
                          <CheckSquare className="w-4 h-4 text-fp-primary" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4">GR No</th>
                    <th className="py-3 px-4">Booking Date</th>
                    <th className="py-3 px-4 text-center">Bill Type</th>
                    <th className="py-3 px-4">Consignor (Sender)</th>
                    <th className="py-3 px-4">Consignee (Customer / Receiver)</th>
                    <th className="py-3 px-4">Route</th>
                    <th className="py-3 px-4">Vehicle No</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-right">Collected (₹)</th>
                    <th className="py-3 px-4 text-right">Deduction / Diff</th>
                    <th className="py-3 px-4 text-right">Due</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                  {paginatedBooking.length > 0 ? (
                    paginatedBooking.map((r) => {
                      const isSelected = r.id ? selectedShipmentIds.includes(r.id) : false;
                      const isSettled = r.isSettled || r.settledReceivedAmount != null;
                      const collected = r.settledReceivedAmount ?? (r.paidAmount || (r.isSettled ? r.grandTotal : 0));
                      const deduction = r.settledDiscountAmount ?? (r.isSettled && (r.grandTotal - collected) > 0 ? (r.grandTotal - collected) : 0);

                      return (
                        <tr
                          key={r.id ?? r.shipmentNo}
                          className={`hover:bg-fp-primary-wash dark:hover:bg-slate-800/60 transition whitespace-nowrap ${
                            isSelected ? "bg-teal-50/40 dark:bg-teal-950/20" : ""
                          }`}
                        >
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => toggleSelectRow(r.id)}
                              aria-label={`Select shipment ${r.shipmentNo}`}
                              className="text-fp-text-secondary hover:text-fp-primary transition cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-fp-primary" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-fp-primary">{r.shipmentNo || "—"}</td>
                          <td className="py-3 px-4 text-fp-text-secondary dark:text-slate-400">{r.shipmentDate ? formatDate(r.shipmentDate) : "—"}</td>
                          <td className="py-3 px-4 text-center">{renderPaymentTermBadge(r.paymentTerm)}</td>
                          <td className="py-3 px-4 font-semibold text-fp-text-primary dark:text-slate-200">{r.consignorName || "—"}</td>
                          <td className="py-3 px-4 text-fp-text-secondary dark:text-slate-300 font-medium">{r.consigneeName || "—"}</td>
                          <td className="py-3 px-4 text-fp-text-secondary dark:text-slate-400">
                            {r.fromLocation || "—"} → {r.toLocation || "—"}
                          </td>
                          <td className="py-3 px-4 font-mono text-fp-text-secondary dark:text-slate-400">{r.truckNo || "—"}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-fp-text-primary dark:text-slate-100">{formatCurrency(r.grandTotal || 0)}</td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-fp-primary dark:text-teal-400">
                            {collected > 0 ? formatCurrency(collected) : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs">
                            {deduction > 0 ? (
                              <span
                                className="inline-flex items-center gap-1 text-fp-error font-semibold cursor-help"
                                title={`Deduction / Shortage: ₹${deduction} | Reason: ${r.discountReason || "Shortage/Allowance"}${r.discountRemarks ? ` - ${r.discountRemarks}` : ""}`}
                              >
                                <Percent className="w-3 h-3 text-amber-500" />
                                <span>{formatCurrency(deduction)}</span>
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-fp-error">{formatCurrency(r.dueAmount || 0)}</td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-fp-primary-soft dark:bg-slate-800 text-fp-primary-dark dark:text-teal-300 border-fp-border dark:border-slate-700">
                              {statusLabel(r.status)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {isSettled ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setViewSettlementShipment(r);
                                    setViewSettlementModalOpen(true);
                                  }}
                                  title="View Settlement Details"
                                  className="p-1.5 rounded-lg text-fp-primary hover:bg-fp-primary-soft dark:hover:bg-slate-700 transition cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  title="Settlement not completed for this consignment"
                                  className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 opacity-40 cursor-not-allowed"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleInitiateRowPrint(r)}
                                title="Print Bilty (Customer / Consignee Copy)"
                                className="p-1.5 rounded-lg text-fp-primary hover:bg-fp-primary-soft dark:hover:bg-slate-700 transition cursor-pointer"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={14} className="py-12 text-center text-fp-text-secondary dark:text-slate-400">
                        No consignment bookings found matching the selected filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {renderPagination()}
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* REPORT 2: VENDOR PAYABLES (Single-Line Horizontally Scrollable) */}
      {/* ============================================================= */}
      {activeTab === "vendorLedger" && !loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Active Vendors / Brokers</p>
              <p className="text-2xl font-extrabold text-fp-text-primary dark:text-white mt-1">
                {filteredVendorLedger.length}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total Lorry Hire Cost</p>
              <p className="text-xl font-bold text-fp-text-primary dark:text-slate-200 font-mono mt-1">
                {formatCurrency(filteredVendorLedger.reduce((s, v) => s + (v.totalHireAmount || 0), 0))}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Advances Paid</p>
              <p className="text-xl font-bold text-fp-success font-mono mt-1">
                {formatCurrency(filteredVendorLedger.reduce((s, v) => s + (v.totalAdvancePaid || 0), 0))}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Net Balance Payable</p>
              <p className="text-xl font-bold text-fp-error font-mono mt-1">
                {formatCurrency(filteredVendorLedger.reduce((s, v) => s + (v.totalBalancePayable || 0), 0))}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200">
                Market Fleet Vendor & Broker Payable Ledger
              </span>
              <span className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">
                {filteredVendorLedger.length} vendor{filteredVendorLedger.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                <thead>
                  <tr className="bg-fp-background dark:bg-slate-800/40 border-b border-fp-border-light dark:border-slate-800 text-[10px] font-bold text-fp-text-secondary dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-4">Vendor / Broker Name</th>
                    <th className="py-3 px-4">PAN</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Total Hire Amount</th>
                    <th className="py-3 px-4 text-right">Advances Paid</th>
                    <th className="py-3 px-4 text-right">TDS Deducted</th>
                    <th className="py-3 px-4 text-right">Net Balance Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                  {paginatedVendor.length > 0 ? (
                    paginatedVendor.map((v) => (
                      <tr key={v.vendorId} className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/60 transition whitespace-nowrap">
                        <td className="py-3 px-4 font-bold text-fp-text-primary dark:text-white">{v.vendorName}</td>
                        <td className="py-3 px-4 font-mono text-fp-text-secondary dark:text-slate-400">{v.panNo || "No PAN"}</td>
                        <td className="py-3 px-4 font-mono text-fp-text-secondary dark:text-slate-400">{v.mobile || "—"}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fp-text-primary dark:text-slate-200">{formatCurrency(v.totalHireAmount)}</td>
                        <td className="py-3 px-4 text-right font-mono text-fp-success font-semibold">{formatCurrency(v.totalAdvancePaid)}</td>
                        <td className="py-3 px-4 text-right font-mono text-fp-text-secondary dark:text-slate-400">{formatCurrency(v.totalTdsDeducted)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fp-error">{formatCurrency(v.totalBalancePayable)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-fp-text-secondary dark:text-slate-400">
                        No vendor ledger records available matching your search criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {renderPagination()}
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* REPORT 3: CUSTOMER OUTSTANDING                                */}
      {/* ============================================================= */}
      {activeTab === "partyLedger" && !loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total Billed</p>
              <p className="text-xl font-bold text-fp-text-primary dark:text-slate-200 font-mono mt-1">
                {formatCurrency(filteredPartyLedger.reduce((s, p) => s + (p.totalBilledAmount || 0), 0))}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total Received</p>
              <p className="text-xl font-bold text-fp-success font-mono mt-1">
                {formatCurrency(filteredPartyLedger.reduce((s, p) => s + (p.totalPaidAmount || 0), 0))}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Outstanding Balance</p>
              <p className="text-xl font-bold text-fp-error font-mono mt-1">
                {formatCurrency(filteredPartyLedger.reduce((s, p) => s + (p.totalOutstandingDue || 0), 0))}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200">
                Customer / Party Accounts Receivable Ledger
              </span>
              <span className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">
                {filteredPartyLedger.length} customer{filteredPartyLedger.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                <thead>
                  <tr className="bg-fp-background dark:bg-slate-800/40 border-b border-fp-border-light dark:border-slate-800 text-[10px] font-bold text-fp-text-secondary dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-4">Party Name</th>
                    <th className="py-3 px-4">GSTIN</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Total Billed</th>
                    <th className="py-3 px-4 text-right">Amount Paid</th>
                    <th className="py-3 px-4 text-right">Balance Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                  {paginatedParty.length > 0 ? (
                    paginatedParty.map((p) => (
                      <tr key={p.partyId} className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/60 transition whitespace-nowrap">
                        <td className="py-3 px-4 font-bold text-fp-text-primary dark:text-white">{p.partyName}</td>
                        <td className="py-3 px-4 font-mono text-fp-text-secondary dark:text-slate-400">{p.gstNo || "Unregistered"}</td>
                        <td className="py-3 px-4 font-mono text-fp-text-secondary dark:text-slate-400">{p.mobile || "—"}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fp-text-primary dark:text-slate-200">{formatCurrency(p.totalBilledAmount)}</td>
                        <td className="py-3 px-4 text-right font-mono text-fp-success font-semibold">{formatCurrency(p.totalPaidAmount)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fp-error">{formatCurrency(p.totalOutstandingDue)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-fp-text-secondary dark:text-slate-400">No party ledger records found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {renderPagination()}
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* REPORT 4: TRIP PROFITABILITY                                  */}
      {/* ============================================================= */}
      {activeTab === "profitability" && !loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total Freight Revenue</p>
              <p className="text-xl font-bold text-fp-text-primary dark:text-slate-200 font-mono mt-1">
                {formatCurrency(profitability?.totalFreightRevenue || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Fuel & On-Road Expenses</p>
              <p className="text-xl font-bold text-fp-error font-mono mt-1">
                {formatCurrency(
                  (profitability?.totalDriverCashAdvance || 0) +
                  (profitability?.totalDieselAdvance || 0) +
                  (profitability?.totalOnRoadExpenses || 0)
                )}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Net Trip Profit</p>
              <p className="text-xl font-bold text-fp-success font-mono mt-1">
                {formatCurrency(profitability?.netTripProfit || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Average Profit Margin</p>
              <p className="text-2xl font-bold text-fp-primary mt-1">
                {profitability?.profitMarginPercentage?.toFixed(1) || "0.0"}%
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200">
                Trip Margins Breakdown
              </span>
              <span className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">
                {filteredTripProfitability.length} trip{filteredTripProfitability.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                <thead>
                  <tr className="bg-fp-background dark:bg-slate-800/40 border-b border-fp-border-light dark:border-slate-800 text-[10px] font-bold text-fp-text-secondary dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-4">Trip No</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Vehicle & Driver</th>
                    <th className="py-3 px-4">Route</th>
                    <th className="py-3 px-4 text-right">Revenue</th>
                    <th className="py-3 px-4 text-right">Total Cost</th>
                    <th className="py-3 px-4 text-right">Net Profit</th>
                    <th className="py-3 px-4 text-right">Margin (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                  {paginatedTrips.length > 0 ? (
                    paginatedTrips.map((td) => (
                      <tr key={td.tripId} className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/60 transition whitespace-nowrap">
                        <td className="py-3 px-4 font-mono font-bold text-fp-primary">{td.tripNo}</td>
                        <td className="py-3 px-4 text-fp-text-secondary dark:text-slate-400">{formatDate(td.tripDate)}</td>
                        <td className="py-3 px-4 font-medium text-fp-text-primary dark:text-slate-200">{td.vehicleNo} ({td.driverName || "Driver"})</td>
                        <td className="py-3 px-4 text-fp-text-secondary dark:text-slate-400">{td.originLocation} → {td.destinationLocation}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fp-text-primary dark:text-slate-200">{formatCurrency(td.revenue)}</td>
                        <td className="py-3 px-4 text-right font-mono text-fp-error">{formatCurrency(td.totalCost)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fp-success">{formatCurrency(td.netProfit)}</td>
                        <td className="py-3 px-4 text-right font-bold text-fp-primary">{td.profitMarginPct?.toFixed(1)}%</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-fp-text-secondary dark:text-slate-400">No trip profitability records found for this period.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {renderPagination()}
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* REPORT 5: GST TAX COMPLIANCE SUMMARY                           */}
      {/* ============================================================= */}
      {activeTab === "gst" && !loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Taxable Freight (Regular)</p>
              <p className="text-xl font-bold text-fp-text-primary dark:text-slate-200 font-mono mt-1">
                {formatCurrency(gstSummary?.totalTaxableFreight || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">GST RCM Freight (Reverse)</p>
              <p className="text-xl font-bold text-fp-primary font-mono mt-1">
                {formatCurrency(gstSummary?.totalGstRcmFreight || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Exempt & Non-Taxable</p>
              <p className="text-xl font-bold text-fp-text-muted font-mono mt-1">
                {formatCurrency(gstSummary?.totalNonTaxableFreight || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-fp-border-light dark:border-slate-800 shadow-xs">
              <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">Total GST Tax Collected</p>
              <p className="text-xl font-bold text-fp-primary font-mono mt-1">
                {formatCurrency(gstSummary?.totalTaxCollected || 0)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Delivery Settlement Details Viewer Modal */}
      {viewSettlementModalOpen && viewSettlementShipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-fp-border-light dark:border-slate-800 animate-in fade-in zoom-in duration-150 max-h-[90vh] overflow-y-auto scrollbar-thin space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-fp-border-light dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-fp-primary-soft dark:bg-teal-950/40 text-fp-primary flex items-center justify-center font-bold shadow-2xs shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-fp-text-primary dark:text-white">
                      Settlement Details
                    </h3>
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-fp-primary-soft dark:bg-slate-800 text-fp-primary-dark dark:text-teal-300 border border-fp-primary/30">
                      {viewSettlementShipment.shipmentNo}
                    </span>
                  </div>
                  <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
                    Reconciliation & delivery closure details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewSettlementModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Financial Reconciliation Summary */}
            <div className="p-3.5 bg-fp-background dark:bg-slate-800/50 rounded-xl border border-fp-border-light dark:border-slate-700 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Grand Total Billed:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatCurrency(viewSettlementShipment.grandTotal || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">Amount Received / Collected:</span>
                <span className="font-mono font-bold text-fp-primary dark:text-teal-400">
                  {formatCurrency(
                    viewSettlementShipment.settledReceivedAmount ??
                    (viewSettlementShipment.paidAmount || (viewSettlementShipment.isSettled ? viewSettlementShipment.grandTotal : 0))
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-amber-700 dark:text-amber-400 font-medium">Deduction / Shortage Difference:</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                  {formatCurrency(viewSettlementShipment.settledDiscountAmount || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300 font-bold">Remaining Due:</span>
                <span className={`font-mono font-bold ${viewSettlementShipment.dueAmount > 0 ? "text-fp-error" : "text-fp-primary"}`}>
                  {formatCurrency(viewSettlementShipment.dueAmount || 0)}
                </span>
              </div>
            </div>

            {/* Deduction Breakdown */}
            {(viewSettlementShipment.settledDiscountAmount ?? 0) > 0 && (
              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 rounded-xl border border-amber-200/70 dark:border-amber-800/40 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                  <Percent className="w-3.5 h-3.5 text-amber-600" />
                  <span>Shortage / Deduction Reason:</span>
                </div>
                <div className="font-semibold text-slate-800 dark:text-slate-200 pl-5">
                  {viewSettlementShipment.discountReason || "Shortage Claim / Allowance"}
                </div>
                {viewSettlementShipment.discountRemarks && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 pl-5 mt-0.5">
                    <strong>Details:</strong> {viewSettlementShipment.discountRemarks}
                  </div>
                )}
              </div>
            )}

            {/* Settlement Details Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Payment Mode</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                  {viewSettlementShipment.settledPaymentMode || "CASH"}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Ref / UTR / Cheque</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
                  {viewSettlementShipment.settlementReferenceNo || "—"}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Delivered To</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
                  {viewSettlementShipment.deliveredTo || viewSettlementShipment.consigneeName || "—"}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Delivery Date</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                  {viewSettlementShipment.deliveryDate ? formatDate(viewSettlementShipment.deliveryDate) : "—"}
                </span>
              </div>
            </div>

            {/* Handover Comments */}
            {viewSettlementShipment.remarks && (
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60 text-xs">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Notes / Remarks</span>
                <p className="text-slate-700 dark:text-slate-300">{viewSettlementShipment.remarks}</p>
              </div>
            )}

            {/* Close CTA */}
            <div className="pt-2 border-t border-fp-border-light dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setViewSettlementModalOpen(false)}
                className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Copy Selection Print Options Modal */}
      <PrintOptionsModal
        isOpen={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        onPrint={handleExecutePrint}
        title={printModalTitle}
        subtitle={printModalSubtitle}
        defaultKinds={["consignee"]} // Default target is Customer (Consignee) copy
      />
    </div>
  );
}

export default function ReportsPage() {
  return (
    <PagePermissionGuard permission="reports.view" moduleName="Reports & Analytics">
      <Suspense fallback={<div className="p-6 text-slate-400">Loading reports hub...</div>}>
        <ReportsContent />
      </Suspense>
    </PagePermissionGuard>
  );
}
