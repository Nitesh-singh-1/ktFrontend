"use client";

import React from "react";
import { Truck, Users, Package, AlertTriangle, Gauge } from "lucide-react";
import { ResourceUsageDto, TenantUsageDto } from "services/tenantService";

// Plan consumption shown next to the plans, because "should I upgrade?" is a question about
// headroom, not price. Data is TASK-007's /tenant/usage snapshot, already computed server-side
// (including the warnings strings) — this component only renders it.

function Meter({
  label,
  usage,
  Icon,
}: {
  label: string;
  usage: ResourceUsageDto;
  Icon: React.ComponentType<{ className?: string }>;
}) {
  // The backend sends -1 (or any negative max) for an unmetered resource.
  const unlimited = usage.max < 0;
  const pct = unlimited ? 0 : Math.min(100, Math.max(0, usage.percent));
  const near = !unlimited && pct >= 80;

  const bar = usage.isCritical || pct >= 100 ? "bg-fp-error" : near ? "bg-amber-500 dark:bg-amber-400" : "bg-fp-primary";
  const text =
    usage.isCritical || pct >= 100
      ? "text-fp-error"
      : near
        ? "text-amber-700 dark:text-amber-400"
        : "text-fp-text-primary dark:text-white";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[11px] uppercase font-bold tracking-wide text-fp-text-secondary dark:text-slate-400">
          <Icon className="w-3.5 h-3.5 text-fp-primary shrink-0" />
          {label}
        </span>
        <span className={`text-xs font-bold tabular-nums ${text}`}>
          {usage.current.toLocaleString("en-IN")}
          <span className="text-fp-text-muted dark:text-slate-500 font-semibold">
            {unlimited ? " / unlimited" : ` / ${usage.max.toLocaleString("en-IN")}`}
          </span>
        </span>
      </div>

      <div
        className="h-1.5 w-full rounded-full bg-fp-border-light dark:bg-slate-800 overflow-hidden"
        role="progressbar"
        aria-valuenow={unlimited ? 0 : Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label} usage`}
      >
        {!unlimited && (
          <div className={`h-full rounded-full transition-all duration-500 ${bar}`} style={{ width: `${pct}%` }} />
        )}
      </div>
    </div>
  );
}

export function PlanUsagePanel({ usage }: { usage: TenantUsageDto | null }) {
  if (!usage) return null;

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xs">
      <div className="flex items-center gap-2 mb-4">
        <Gauge className="w-4 h-4 text-fp-primary shrink-0" />
        <h3 className="text-sm font-bold text-fp-text-primary dark:text-white">Plan usage</h3>
        <span className="text-[11px] text-fp-text-muted dark:text-slate-500">
          on {usage.planTier}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Meter label="Vehicles" usage={usage.vehicles} Icon={Truck} />
        <Meter label="Users" usage={usage.users} Icon={Users} />
        <Meter label="Shipments (MTD)" usage={usage.monthlyShipments} Icon={Package} />
      </div>

      {usage.warnings.length > 0 && (
        <ul className="mt-4 pt-4 border-t border-fp-border-light dark:border-slate-800 space-y-1.5">
          {usage.warnings.map((w) => (
            <li
              key={w}
              className="flex items-start gap-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400"
            >
              <AlertTriangle className="w-3.5 h-3.5 mt-px shrink-0" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default PlanUsagePanel;
