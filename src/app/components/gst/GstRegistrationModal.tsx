"use client";

// TASK-034 — GstRegistrationModal (create + edit).
// Owns the directory-level fields; GST-sensitive fields (gstin, isGta, scheme)
// live in `GstRegistrationProfileModal`. In create mode the operator can
// optionally expand a "Starter profile" section that is written in the same
// transaction via the backend's `initialProfile` field.

import React, { useEffect, useState } from "react";
import { Receipt, X, AlertTriangle, Save, ChevronDown, ChevronRight } from "lucide-react";
import {
  CreateGstRegistrationRequest,
  GTA_TAX_SCHEME_OPTIONS,
  GstRegistrationDto,
  GtaTaxScheme,
  UpdateGstRegistrationRequest,
  UpsertGstRegistrationProfileRequest,
} from "@/types/gstRegistration";
import { gstRegistrationService, GstServiceError } from "services/gstRegistrationService";
import { gstErrorMessage } from "@/utils/gstErrorMessages";
import { INDIAN_STATES, getStateByName } from "@/utils/indianStates";

interface GstRegistrationModalProps {
  isOpen?: boolean;
  mode: "create" | "edit";
  initial: GstRegistrationDto | null;
  onClose: () => void;
  onSaved: (dto: GstRegistrationDto) => void;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[0-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function GstRegistrationModal({
  isOpen = true,
  mode,
  initial,
  onClose,
  onSaved,
}: GstRegistrationModalProps) {
  const [name, setName] = useState("");
  const [stateName, setStateName] = useState("Maharashtra");
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [isPrincipal, setIsPrincipal] = useState(false);
  const [isActive, setIsActive] = useState(true);

  // Starter profile (create mode only, optional)
  const [showStarter, setShowStarter] = useState(false);
  const [starterGstin, setStarterGstin] = useState("");
  const [starterGstRegistered, setStarterGstRegistered] = useState(true);
  const [starterIsGta, setStarterIsGta] = useState(false);
  const [starterIssuesCn, setStarterIssuesCn] = useState(false);
  const [starterScheme, setStarterScheme] = useState<GtaTaxScheme>("NotApplicable");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initial) {
      setName(initial.name || "");
      setStateName(initial.state || "Maharashtra");
      setAddress(initial.address || "");
      setPincode(initial.pincode || "");
      setIsPrincipal(!!initial.isPrincipal);
      setIsActive(!!initial.isActive);
    } else {
      setName("");
      setStateName("Maharashtra");
      setAddress("");
      setPincode("");
      setIsPrincipal(false);
      setIsActive(true);
      setShowStarter(false);
      setStarterGstin("");
      setStarterGstRegistered(true);
      setStarterIsGta(false);
      setStarterIssuesCn(false);
      setStarterScheme("NotApplicable");
    }
    setError(null);
  }, [isOpen, initial]);

  if (!isOpen) return null;

  const stateItem = getStateByName(stateName);
  const stateCode = stateItem?.code || "";

  const validate = (): string | null => {
    if (!name.trim()) return "Name is required.";
    if (name.trim().length > 150) return "Name must be 150 characters or fewer.";
    if (!stateName.trim()) return "State is required.";
    if (!stateCode) return "Pick a valid state — the GST code is derived from it.";
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) return "Pincode must be exactly 6 digits.";
    if (mode === "create" && showStarter) {
      const gs = starterGstin.trim().toUpperCase();
      if (gs && !GSTIN_REGEX.test(gs)) return "Starter profile GSTIN format is invalid.";
      if (starterIsGta && starterScheme === "NotApplicable") {
        return "Pick a GTA tax scheme in the starter profile when GTA is enabled.";
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const valErr = validate();
    if (valErr) {
      setError(valErr);
      return;
    }

    try {
      setLoading(true);
      if (mode === "create") {
        const body: CreateGstRegistrationRequest = {
          name: name.trim(),
          state: stateName.trim(),
          stateCode,
          address: address.trim() || null,
          pincode: pincode.trim() || null,
          isPrincipal,
        };
        if (showStarter) {
          const starter: UpsertGstRegistrationProfileRequest = {
            gstin: starterGstin.trim().toUpperCase() || null,
            gstRegistered: starterGstRegistered,
            isGta: starterIsGta,
            issuesConsignmentNote: starterIssuesCn,
            gtaTaxScheme: starterScheme,
          };
          body.initialProfile = starter;
        }
        const dto = await gstRegistrationService.create(body);
        onSaved(dto);
      } else {
        if (!initial) return;
        const patch: UpdateGstRegistrationRequest = {
          name: name.trim(),
          address: address.trim() || null,
          pincode: pincode.trim() || null,
          isActive,
        };
        const dto = await gstRegistrationService.update(initial.id, patch);
        onSaved(dto);
      }
      onClose();
    } catch (e) {
      const err = e as GstServiceError;
      setError(gstErrorMessage(err?.code, err?.message || "Failed to save registration."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-fp-border-light dark:border-slate-800 w-full max-w-xl overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between bg-fp-background dark:bg-slate-800/60">
          <div>
            <h2 className="text-base font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-fp-primary" />
              <span>{mode === "create" ? "New GST Registration" : "Edit GST Registration"}</span>
            </h2>
            <p className="text-xs text-fp-text-secondary dark:text-slate-400">
              Directory-level fields only. GSTIN &amp; tax scheme live on the versioned profile.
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
              Display Name *
            </label>
            <input
              type="text"
              required
              maxLength={150}
              placeholder="e.g. Maharashtra Office"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3.5 py-2 border border-fp-border dark:border-slate-700 dark:bg-slate-900 rounded-xl text-xs font-semibold text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
                State * {mode === "edit" && <span className="text-[10px] text-fp-text-muted">(locked after creation)</span>}
              </label>
              <select
                value={stateName}
                disabled={mode === "edit"}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full h-10 px-3 py-2 border border-fp-border dark:border-slate-700 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-fp-text-primary dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-fp-primary cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.name}>
                    [{s.code}] {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
                State Code
              </label>
              <input
                type="text"
                readOnly
                value={stateCode}
                className="w-full h-10 px-3 py-2 border border-fp-border dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-fp-primary bg-fp-background dark:bg-slate-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
              Address (Optional)
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 border border-fp-border dark:border-slate-700 dark:bg-slate-900 rounded-xl text-xs font-medium text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
                Pincode
              </label>
              <input
                type="text"
                maxLength={6}
                placeholder="e.g. 400001"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full h-10 px-3.5 py-2 border border-fp-border dark:border-slate-700 dark:bg-slate-900 rounded-xl text-xs font-mono font-bold text-fp-text-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-fp-primary"
              />
            </div>
            {mode === "create" ? (
              <div className="flex items-end">
                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-fp-border dark:border-slate-700 cursor-pointer bg-fp-background dark:bg-slate-800/40 w-full">
                  <input
                    type="checkbox"
                    checked={isPrincipal}
                    onChange={(e) => setIsPrincipal(e.target.checked)}
                    className="rounded text-fp-primary focus:ring-fp-primary"
                  />
                  <span className="text-xs font-semibold text-fp-text-primary dark:text-slate-200">
                    Principal (Registered office)
                  </span>
                </label>
              </div>
            ) : (
              <div className="flex items-end">
                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-fp-border dark:border-slate-700 cursor-pointer bg-fp-background dark:bg-slate-800/40 w-full">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded text-fp-primary focus:ring-fp-primary"
                  />
                  <span className="text-xs font-semibold text-fp-text-primary dark:text-slate-200">Active</span>
                </label>
              </div>
            )}
          </div>

          {mode === "create" && (
            <div className="pt-2 border-t border-fp-border-light dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowStarter((v) => !v)}
                className="text-xs font-bold text-fp-primary-dark dark:text-teal-300 flex items-center gap-1 cursor-pointer"
              >
                {showStarter ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                <span>Starter profile (optional)</span>
              </button>
              {showStarter && (
                <div className="mt-3 p-3 rounded-xl border border-fp-border dark:border-slate-700 bg-fp-background/50 dark:bg-slate-800/30 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
                      GSTIN (optional, 15 chars)
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      value={starterGstin}
                      onChange={(e) => setStarterGstin(e.target.value.toUpperCase())}
                      className="w-full h-9 px-3 py-1.5 border border-fp-border dark:border-slate-700 dark:bg-slate-900 rounded-lg text-xs font-mono font-bold text-fp-primary uppercase focus:outline-none focus:ring-1 focus:ring-fp-primary"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={starterGstRegistered}
                        onChange={(e) => setStarterGstRegistered(e.target.checked)}
                        className="rounded text-fp-primary focus:ring-fp-primary"
                      />
                      <span className="text-[11px] font-semibold">GST Registered</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={starterIsGta}
                        onChange={(e) => setStarterIsGta(e.target.checked)}
                        className="rounded text-fp-primary focus:ring-fp-primary"
                      />
                      <span className="text-[11px] font-semibold">Is GTA</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={starterIssuesCn}
                        onChange={(e) => setStarterIssuesCn(e.target.checked)}
                        className="rounded text-fp-primary focus:ring-fp-primary"
                      />
                      <span className="text-[11px] font-semibold">Issues CN</span>
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-fp-text-primary dark:text-slate-300 mb-1">
                      GTA Tax Scheme
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {GTA_TAX_SCHEME_OPTIONS.map((opt) => {
                        const active = starterScheme === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setStarterScheme(opt.value)}
                            className={`p-2 rounded-lg text-left border text-[11px] font-bold uppercase tracking-wide cursor-pointer ${
                              active
                                ? "border-fp-primary bg-fp-primary-soft text-fp-primary-dark dark:bg-slate-800 dark:border-teal-500"
                                : "border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 text-fp-text-primary dark:text-slate-300 hover:border-fp-primary"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-fp-text-muted mt-1">
                      Rate is derived server-side — never enter a GST rate here.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-fp-border-light dark:border-slate-800 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" />
              <span>{loading ? "Saving..." : mode === "create" ? "Create Registration" : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
