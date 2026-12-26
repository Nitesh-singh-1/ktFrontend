"use client";

// TASK-034 — Reusable GST registration picker.
// Used by the Location edit modal (filterByState) and anywhere else a
// registration needs to be selected. During migration `allowNone` is `true`
// by default so the "unlinked" state is still representable.

import React, { useMemo } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useGstRegistrations } from "@/hooks/useGstRegistrations";
import { PLACEHOLDER_STATE_CODE } from "@/types/gstRegistration";

interface GstRegistrationPickerProps {
  value: number | null;
  onChange: (id: number | null) => void;
  filterByState?: string;
  allowNone?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export default function GstRegistrationPicker({
  value,
  onChange,
  filterByState,
  allowNone = true,
  disabled = false,
  id,
  className,
}: GstRegistrationPickerProps) {
  const { data, loading, error } = useGstRegistrations();

  const options = useMemo(() => {
    if (!Array.isArray(data)) return [];
    const base = data.filter((r) => r.isActive);
    if (!filterByState || !filterByState.trim()) return base;
    const needle = filterByState.trim().toLowerCase();
    return base.filter((r) => (r.state || "").toLowerCase() === needle);
  }, [data, filterByState]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-fp-text-secondary dark:text-slate-400 h-10 px-3">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Loading registrations…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-2 text-xs text-red-700 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-lg flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5" />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <select
      id={id}
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => {
        const v = e.target.value;
        onChange(v === "" ? null : Number(v));
      }}
      className={
        className ||
        "w-full h-10 px-3 py-2 border border-fp-border dark:border-slate-700 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-fp-text-primary dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-fp-primary cursor-pointer disabled:opacity-70"
      }
    >
      {allowNone && (
        <option value="">— None (not linked) —</option>
      )}
      {options.map((r) => {
        const isPlaceholder = r.stateCode === PLACEHOLDER_STATE_CODE;
        const gstin = r.activeProfile?.gstin;
        return (
          <option key={r.id} value={r.id}>
            {r.name} · [{r.stateCode}] {r.state}
            {gstin ? ` · ${gstin}` : ""}
            {r.isPrincipal ? " · Principal" : ""}
            {isPlaceholder ? " · Needs setup" : ""}
          </option>
        );
      })}
      {options.length === 0 && !allowNone && (
        <option value="" disabled>
          No matching registrations
        </option>
      )}
    </select>
  );
}
