"use client";

// TASK-034 — Shared Location picker.
// Reuses the existing `fleetService.getLocations` lookup. In the shipment
// form the shipment operator picks a BOOKING location, which must already be
// linked to a GST registration (`onlyWithGstRegistration`). Picker pre-filters
// so a stale pick is unreachable in happy-path flows; backends still enforce.

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { fleetService } from "services/fleetService";
import { LocationMaster } from "@/types/shipment";

interface LocationPickerProps {
  value: number | null;
  onChange: (id: number | null) => void;
  onlyWithGstRegistration?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  placeholder?: string;
  allowNone?: boolean;
}

type LocationWithReg = LocationMaster & { gstRegistrationId?: number | null };

export default function LocationPicker({
  value,
  onChange,
  onlyWithGstRegistration = false,
  disabled = false,
  id,
  className,
  placeholder = "— Pick a location —",
  allowNone = true,
}: LocationPickerProps) {
  const [data, setData] = useState<LocationWithReg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const list = (await fleetService.getLocations()) as LocationWithReg[];
        if (!cancelled) setData(list.filter((l) => l.isActive !== false));
      } catch (e: unknown) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : "Failed to load locations.";
          setError(msg);
          setData([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const options = useMemo(() => {
    if (!onlyWithGstRegistration) return data;
    return data.filter((l) => !!l.gstRegistrationId);
  }, [data, onlyWithGstRegistration]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-fp-text-secondary dark:text-slate-400 h-10 px-3">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Loading locations…</span>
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
      {allowNone && <option value="">{placeholder}</option>}
      {options.map((l) => (
        <option key={l.id} value={l.id}>
          {l.name}
          {l.code ? ` (${l.code})` : ""}
          {l.state ? ` · ${l.state}` : ""}
        </option>
      ))}
      {options.length === 0 && (
        <option value="" disabled>
          {onlyWithGstRegistration
            ? "No locations linked to a GST registration yet"
            : "No locations available"}
        </option>
      )}
    </select>
  );
}
