"use client";

// TASK-034 — GST Registration Profile versioning modal.
// NEVER renders a raw "GST Rate" input. The scheme is picked via a segmented
// control (NotApplicable | 5% FCM no ITC | 12% FCM with ITC | RCM) and the
// backend derives the rate server-side (GST-COMPLIANCE spec §9).

import React, { useEffect, useState } from "react";
import { Receipt, X, AlertTriangle, Check, Save } from "lucide-react";
import {
  GTA_TAX_SCHEME_OPTIONS,
  GstRegistrationProfileDto,
  GtaTaxScheme,
  UpsertGstRegistrationProfileRequest,
} from "@/types/gstRegistration";
import { gstRegistrationService, GstServiceError } from "services/gstRegistrationService";
import { gstErrorMessage } from "@/utils/gstErrorMessages";

interface GstRegistrationProfileModalProps {
  isOpen?: boolean;
  registrationId: number;
  initial: GstRegistrationProfileDto | null;
  onClose: () => void;
  onSaved: (dto: GstRegistrationProfileDto) => void;
}

// Basic Indian GSTIN sanity check: 15 chars, 2-digit state + 10-char PAN + 1 entity + "Z" + 1 check digit.
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[0-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function GstRegistrationProfileModal({
  isOpen = true,
  registrationId,
  initial,
  onClose,
  onSaved,
}: GstRegistrationProfileModalProps) {
  const todayIso = new Date().toISOString().split("T")[0];

  const [gstin, setGstin] = useState<string>("");
  const [gstRegistered, setGstRegistered] = useState<boolean>(true);
  const [isGta, setIsGta] = useState<boolean>(false);
  const [issuesConsignmentNote, setIssuesConsignmentNote] = useState<boolean>(false);
  const [gtaTaxScheme, setGtaTaxScheme] = useState<GtaTaxScheme>("NotApplicable");
  const [effectiveFrom, setEffectiveFrom] = useState<string>(todayIso);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initial) {
      setGstin(initial.gstin || "");
      setGstRegistered(!!initial.gstRegistered);
      setIsGta(!!initial.isGta);
      setIssuesConsignmentNote(!!initial.issuesConsignmentNote);
      setGtaTaxScheme(initial.gtaTaxScheme || "NotApplicable");
      // A new version must start strictly AFTER the existing one — default to today
      // or active's effectiveFrom + 1 day, whichever is later.
      const base = new Date(initial.effectiveFrom);
      base.setDate(base.getDate() + 1);
      const after = base.toISOString().split("T")[0];
      setEffectiveFrom(after > todayIso ? after : todayIso);
    } else {
      setGstin("");
      setGstRegistered(true);
      setIsGta(false);
      setIssuesConsignmentNote(false);
      setGtaTaxScheme("NotApplicable");
      setEffectiveFrom(todayIso);
    }
    setError(null);
  }, [initial, isOpen, todayIso]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedGstin = gstin.trim().toUpperCase();
    if (trimmedGstin && !GSTIN_REGEX.test(trimmedGstin)) {
      setError("GSTIN must be a valid 15-character Indian GST identifier (e.g. 27AAACB1234F1Z5).");
      return;
    }
    if (isGta && gtaTaxScheme === "NotApplicable") {
      setError("Pick a GTA tax scheme (5% FCM, 12% FCM, or RCM) when GTA is enabled.");
      return;
    }

    const body: UpsertGstRegistrationProfileRequest = {
      gstin: trimmedGstin || null,
      gstRegistered,
      isGta,
      issuesConsignmentNote,
      gtaTaxScheme,
      effectiveFrom: effectiveFrom || null,
    };

    try {
      setLoading(true);
      const dto = await gstRegistrationService.upsertProfile(registrationId, body);
      onSaved(dto);
      onClose();
    } catch (e) {
      const err = e as GstServiceError;
      setError(gstErrorMessage(err?.code, err?.message || "Failed to save profile."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-fp-border-light dark:border-slate-800 w-full max-w-lg overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-4 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between bg-fp-background dark:bg-slate-800/60">
          <div>
            <h2 className="text-base font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-fp-primary" />
              <span>{initial ? "New Profile Version" : "Create First Profile"}</span>
            </h2>
            <p className="text-xs text-fp-text-secondary dark:text-slate-400">
              Writes a new versioned row. The current active profile is closed on the day before Effective From.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-fp-text-muted hover:text-fp-text-primary dark:hover:text-white p-1.5 rounded-lg transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              GSTIN (optional, 15 characters)
            </label>
            <input
              type="text"
              maxLength={15}
              placeholder="e.g. 27AAACB1234F1Z5"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              className="w-full h-10 px-3.5 py-2 border border-fp-border dark:border-slate-700 dark:bg-slate-900 rounded-xl text-xs font-mono font-bold text-fp-primary uppercase focus:outline-none focus:ring-1 focus:ring-fp-primary focus:border-fp-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 p-3 rounded-xl border border-fp-border dark:border-slate-700 cursor-pointer bg-fp-background dark:bg-slate-800/40">
              <input
                type="checkbox"
                checked={gstRegistered}
                onChange={(e) => setGstRegistered(e.target.checked)}
                className="rounded text-fp-primary focus:ring-fp-primary"
              />
              <span className="text-xs font-semibold text-fp-text-primary dark:text-slate-200">GST Registered</span>
            </label>
            <label className="flex items-center gap-2 p-3 rounded-xl border border-fp-border dark:border-slate-700 cursor-pointer bg-fp-background dark:bg-slate-800/40">
              <input
                type="checkbox"
                checked={isGta}
                onChange={(e) => setIsGta(e.target.checked)}
                className="rounded text-fp-primary focus:ring-fp-primary"
              />
              <span className="text-xs font-semibold text-fp-text-primary dark:text-slate-200">Is GTA (Goods Transport Agency)</span>
            </label>
            <label className="flex items-center gap-2 p-3 rounded-xl border border-fp-border dark:border-slate-700 cursor-pointer bg-fp-background dark:bg-slate-800/40 sm:col-span-2">
              <input
                type="checkbox"
                checked={issuesConsignmentNote}
                onChange={(e) => setIssuesConsignmentNote(e.target.checked)}
                className="rounded text-fp-primary focus:ring-fp-primary"
              />
              <span className="text-xs font-semibold text-fp-text-primary dark:text-slate-200">Issues Consignment Note (Bilty / GR)</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              GTA Tax Scheme *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GTA_TAX_SCHEME_OPTIONS.map((opt) => {
                const active = gtaTaxScheme === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGtaTaxScheme(opt.value)}
                    className={`p-2.5 rounded-xl text-left border transition cursor-pointer ${
                      active
                        ? "border-fp-primary bg-fp-primary-soft text-fp-primary-dark dark:bg-slate-800 dark:border-teal-500"
                        : "border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 text-fp-text-primary dark:text-slate-300 hover:border-fp-primary"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {active && <Check className="w-3 h-3 text-fp-primary" />}
                      <span className="text-[11px] font-bold uppercase tracking-wide">{opt.label}</span>
                    </div>
                    <div className="text-[10px] text-fp-text-secondary dark:text-slate-400 mt-1">{opt.sublabel}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-fp-text-muted mt-1.5">
              Rates are derived server-side from the scheme — do not enter a GST rate here.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              Effective From *
            </label>
            <input
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full h-10 px-3.5 py-2 border border-fp-border dark:border-slate-700 dark:bg-slate-900 rounded-xl text-xs font-mono font-semibold text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
            />
            {initial && (
              <p className="text-[10px] text-fp-text-muted mt-1">
                Must be strictly after the active profile&apos;s effective date ({initial.effectiveFrom}).
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-fp-border-light dark:border-slate-800 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" />
              <span>{loading ? "Saving..." : "Save Profile"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
