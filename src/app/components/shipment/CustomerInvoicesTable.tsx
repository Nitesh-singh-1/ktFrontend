"use client";

import React, { useState, useRef } from "react";
import { CreateConsignmentInvoiceReferenceRequest } from "@/types/shipment";
import { Receipt, Plus, Camera, FileText, X, Trash2, Download, Image as ImageIcon } from "lucide-react";
import DatePicker from "@/app/components/ui/DatePicker";
import CustomSelect from "@/app/components/ui/CustomSelect";
import { filesService } from "services/filesService";
import { toast } from "@/context/ToastContext";

interface CustomerInvoicesTableProps {
  invoices: CreateConsignmentInvoiceReferenceRequest[];
  onChange: (invoices: CreateConsignmentInvoiceReferenceRequest[]) => void;
  disabled?: boolean;
}

export default function CustomerInvoicesTable({
  invoices,
  onChange,
  disabled = false,
}: CustomerInvoicesTableProps) {
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string; isImage: boolean } | null>(null);
  const [uploadingRows, setUploadingRows] = useState<Set<number>>(new Set());
  // Locally-renderable URLs per row (blob for a just-uploaded file, or an auth-fetched
  // blob for a stored doc) — the serve endpoint is tenant-private so <img src> can't hit it directly.
  const [previewUrls, setPreviewUrls] = useState<Record<number, { url: string; isImage: boolean }>>({});
  const fileInputRefs = useRef<{ [key: number]: HTMLInputElement | null }>({});

  const handleAddRow = () => {
    const newRow: CreateConsignmentInvoiceReferenceRequest = {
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
    };
    onChange([...invoices, newRow]);
  };

  const handleRemoveRow = (index: number) => {
    if (invoices.length === 1) {
      onChange([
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
      return;
    }
    const updated = invoices.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleFieldChange = (
    index: number,
    field: keyof CreateConsignmentInvoiceReferenceRequest,
    value: any
  ) => {
    const updated = invoices.map((item, i) => {
      if (i === index) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onChange(updated);
  };

  const setRowUploading = (index: number, on: boolean) => {
    setUploadingRows((prev) => {
      const next = new Set(prev);
      if (on) next.add(index);
      else next.delete(index);
      return next;
    });
  };

  const handleFileUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Upload to tenant object storage (MinIO/S3) and persist the canonical object key
    // (documentPath) plus the serve URL (documentUrl). No more base64-in-the-DB for
    // money-critical tax-invoice scans.
    const row = invoices[index];
    const reference = (row?.customerInvoiceNo || "").trim() || undefined;
    const documentType = row?.documentType || "TaxInvoice";

    setRowUploading(index, true);
    try {
      const uploaded = await filesService.upload(file, documentType, reference);
      const updated = invoices.map((item, i) =>
        i === index ? { ...item, documentPath: uploaded.objectKey, documentUrl: uploaded.url } : item,
      );
      onChange(updated);
      // Keep a local blob for instant, auth-free preview of what was just uploaded.
      setPreviewUrls((p) => ({ ...p, [index]: { url: URL.createObjectURL(file), isImage: file.type.startsWith("image/") } }));
    } catch (err: any) {
      toast.error(err?.message || "Could not upload the document. Please try again.");
    } finally {
      setRowUploading(index, false);
      // allow re-selecting the same file after an error
      if (fileInputRefs.current[index]) fileInputRefs.current[index]!.value = "";
    }
  };

  const openPreview = async (index: number, inv: CreateConsignmentInvoiceReferenceRequest) => {
    const title = `Customer Bill ${inv.customerInvoiceNo || `#${index + 1}`}`;
    const local = previewUrls[index];
    if (local) {
      setPreviewImage({ url: local.url, title, isImage: local.isImage });
      return;
    }
    // Legacy base64 data-URI rows render directly.
    if (inv.documentUrl && inv.documentUrl.startsWith("data:")) {
      setPreviewImage({ url: inv.documentUrl, title, isImage: inv.documentUrl.startsWith("data:image") });
      return;
    }
    // Stored object: fetch with auth into a blob, cache it, then show.
    if (inv.documentPath) {
      try {
        const fetched = await filesService.fetchObjectUrl(inv.documentPath);
        setPreviewUrls((p) => ({ ...p, [index]: fetched }));
        setPreviewImage({ url: fetched.url, title, isImage: fetched.isImage });
      } catch (err: any) {
        toast.error(err?.message || "Could not open the document.");
      }
    }
  };

  const clearDoc = (index: number) => {
    const updated = invoices.map((item, i) => (i === index ? { ...item, documentUrl: "", documentPath: "" } : item));
    onChange(updated);
    setPreviewUrls((p) => {
      const next = { ...p };
      delete next[index];
      return next;
    });
  };

  const totalDeclaredValue = invoices.reduce(
    (sum, inv) => sum + (Number(inv.declaredGoodsValue) || 0),
    0
  );
  const totalPackages = invoices.reduce(
    (sum, inv) => sum + (Number(inv.packageCount) || 0),
    0
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-fp-border-light dark:border-slate-800 pb-3">
        <div>
          <h3 className="text-base font-semibold text-fp-text-primary dark:text-slate-100 flex items-center gap-2">
            <span className="p-1.5 bg-fp-primary-soft text-fp-primary rounded-lg text-sm">
              <Receipt className="w-4 h-4" />
            </span>
            Customer Invoices
          </h3>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
            Record customer tax invoices, declared cargo value (₹), and e-way bills.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs px-3 py-1.5 bg-fp-background dark:bg-slate-800 rounded-lg border border-fp-border-light dark:border-slate-700">
            <span className="text-fp-text-secondary dark:text-slate-400 font-medium">Total Value: </span>
            <span className="font-bold text-fp-primary font-mono">
              ₹{totalDeclaredValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-fp-primary hover:bg-fp-primary-dark rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Another Bill</span>
            </button>
          )}
        </div>
      </div>

      {/* Customer Bills Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-fp-background dark:bg-slate-800/60 text-fp-text-secondary dark:text-slate-300 font-semibold border-y border-fp-border-light dark:border-slate-700">
              <th className="py-2.5 px-2 w-8 text-center">#</th>
              <th className="py-2.5 px-3 min-w-[150px]">Invoice No *</th>
              <th className="py-2.5 px-2.5 min-w-[145px]">Invoice Date</th>
              <th className="py-2.5 px-3 min-w-[110px]">Value (₹) *</th>
              <th className="py-2.5 px-3 min-w-[140px]">E-Way Bill No</th>
              <th className="py-2.5 px-2.5 min-w-[150px]">Doc Type</th>
              <th className="py-2.5 px-3 min-w-[130px]">Private Marka</th>
              <th className="py-2.5 px-3 min-w-[160px]">Commodity / Description</th>
              <th className="py-2.5 px-3 min-w-[130px] text-center">Bill Photo / Scan</th>
              {!disabled && <th className="py-2.5 px-2 w-10 text-center">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
            {invoices.map((inv, idx) => (
              <tr
                key={idx}
                className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/30 transition-colors"
              >
                <td className="py-2.5 px-2 text-center text-fp-text-secondary font-bold">
                  {idx + 1}
                </td>
                <td className="py-2 px-3">
                  <input
                    type="text"
                    required
                    placeholder="e.g. AaL/TI/18/1949"
                    disabled={disabled}
                    value={inv.customerInvoiceNo}
                    onChange={(e) =>
                      handleFieldChange(idx, "customerInvoiceNo", e.target.value)
                    }
                    className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-600 rounded-lg focus:ring-1 focus:ring-fp-primary focus:border-fp-primary font-semibold text-fp-text-primary dark:text-white placeholder:text-fp-text-muted"
                  />
                </td>
                <td className="py-2 px-2.5 min-w-[145px]">
                  <DatePicker
                    disabled={disabled}
                    value={inv.customerInvoiceDate}
                    onChange={(d) =>
                      handleFieldChange(idx, "customerInvoiceDate", d)
                    }
                    direction="auto"
                    align="left"
                    size="sm"
                    className="w-full"
                  />
                </td>
                <td className="py-2 px-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    disabled={disabled}
                    value={inv.declaredGoodsValue || ""}
                    onChange={(e) =>
                      handleFieldChange(
                        idx,
                        "declaredGoodsValue",
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-600 rounded-lg focus:ring-1 focus:ring-fp-primary focus:border-fp-primary font-bold font-mono text-fp-text-primary dark:text-white placeholder:text-fp-text-muted"
                  />
                </td>
                <td className="py-2 px-3">
                  <input
                    type="text"
                    placeholder="12-digit E-Way Bill"
                    disabled={disabled}
                    value={inv.ewayBillNo || ""}
                    onChange={(e) =>
                      handleFieldChange(idx, "ewayBillNo", e.target.value)
                    }
                    className="w-full h-9 px-2.5 text-xs font-mono bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-600 rounded-lg focus:ring-1 focus:ring-fp-primary focus:border-fp-primary font-semibold text-fp-text-primary dark:text-white placeholder:text-fp-text-muted"
                  />
                </td>
                <td className="py-2 px-2.5 min-w-[150px]">
                  <CustomSelect
                    disabled={disabled}
                    value={inv.documentType || "TaxInvoice"}
                    onChange={(val) =>
                      handleFieldChange(idx, "documentType", val)
                    }
                    options={[
                      { label: "Tax Invoice", value: "TaxInvoice" },
                      { label: "Delivery Challan", value: "DeliveryChallan" },
                      { label: "Bill of Supply", value: "BillOfSupply" },
                      { label: "Job Work", value: "JobWorkChallan" },
                    ]}
                    size="sm"
                    direction="auto"
                    className="w-full"
                  />
                </td>
                <td className="py-2 px-3">
                  <input
                    type="text"
                    placeholder="Customer's mark on packages"
                    maxLength={100}
                    disabled={disabled}
                    value={inv.privateMarka || ""}
                    onChange={(e) =>
                      handleFieldChange(idx, "privateMarka", e.target.value)
                    }
                    className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-600 rounded-lg focus:ring-1 focus:ring-fp-primary focus:border-fp-primary font-semibold text-fp-text-primary dark:text-white placeholder:text-fp-text-muted"
                  />
                </td>
                <td className="py-2 px-3">
                  <input
                    type="text"
                    placeholder="e.g. Computer / Electronics"
                    disabled={disabled}
                    value={inv.commodityDescription || ""}
                    onChange={(e) =>
                      handleFieldChange(idx, "commodityDescription", e.target.value)
                    }
                    className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-600 rounded-lg focus:ring-1 focus:ring-fp-primary focus:border-fp-primary font-semibold text-fp-text-primary dark:text-white placeholder:text-fp-text-muted"
                  />
                </td>

                {/* Photo / Scan Upload Column */}
                <td className="py-2 px-3 text-center">
                  <input
                    type="file"
                    ref={(el) => {
                      fileInputRefs.current[idx] = el;
                    }}
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleFileUpload(idx, e)}
                  />

                  {uploadingRows.has(idx) ? (
                    <span className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 text-xs text-fp-text-secondary dark:text-slate-400">
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-fp-primary border-b-transparent animate-spin" />
                      Uploading…
                    </span>
                  ) : inv.documentPath || inv.documentUrl ? (
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openPreview(idx, inv)}
                        className="group relative inline-flex items-center justify-center gap-1.5 h-9 px-2.5 bg-fp-primary-soft dark:bg-slate-800 hover:bg-fp-border dark:hover:bg-slate-700 border border-fp-border dark:border-slate-700 rounded-lg text-fp-primary-dark dark:text-fp-primary text-xs font-bold transition cursor-pointer shadow-2xs"
                        title="Click to view bill"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>View Photo</span>
                      </button>

                      {!disabled && (
                        <button
                          type="button"
                          onClick={() => clearDoc(idx)}
                          className="h-9 w-8 flex items-center justify-center rounded-lg text-fp-text-muted hover:text-fp-error hover:bg-red-50 dark:bg-red-950/30 dark:hover:bg-red-950/30 transition cursor-pointer"
                          title="Remove photo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    !disabled && (
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[idx]?.click()}
                        className="inline-flex items-center justify-center gap-1.5 w-full h-9 px-2.5 bg-white dark:bg-slate-800 hover:bg-fp-primary-soft dark:hover:bg-slate-700 hover:text-fp-primary-dark border border-fp-border dark:border-slate-700 rounded-lg text-fp-text-secondary dark:text-slate-300 text-xs font-semibold transition cursor-pointer shadow-2xs"
                      >
                        <Camera className="w-3.5 h-3.5 text-fp-primary" />
                        <span>Upload Photo</span>
                      </button>
                    )
                  )}
                </td>

                {/* Remove Row */}
                {!disabled && (
                  <td className="py-2 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      className="h-9 w-9 inline-flex items-center justify-center text-fp-text-muted hover:text-fp-error transition-colors rounded-lg hover:bg-red-50 dark:bg-red-950/30 dark:hover:bg-red-950/40 cursor-pointer"
                      title="Remove Bill"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {invoices.length > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-fp-text-secondary dark:text-slate-400 bg-fp-background dark:bg-slate-800/40 p-2.5 rounded-lg border border-fp-border-light dark:border-slate-700">
          <span className="flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-fp-primary" />
            <span><strong>{invoices.length} Customer Commercial Bills</strong> recorded for this Bilty.</span>
          </span>
          <span>
            Total Declared Goods Value:{" "}
            <strong className="font-mono text-fp-primary">
              ₹{totalDeclaredValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </strong>
          </span>
        </div>
      )}

      {/* Lightbox Zoom Modal for Bill Photo */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="relative bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                <span className="font-bold text-xs text-slate-800 dark:text-white">
                  {previewImage.title}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewImage.url}
                  download="customer-bill.jpg"
                  className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-white rounded text-xs font-semibold transition inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white text-base rounded transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-950 min-h-[300px]">
              {previewImage.isImage ? (
                <img
                  src={previewImage.url}
                  alt={previewImage.title}
                  className="max-h-[75vh] max-w-full object-contain rounded shadow-lg"
                />
              ) : (
                <iframe
                  src={previewImage.url}
                  title={previewImage.title}
                  className="w-full h-[75vh] rounded"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
