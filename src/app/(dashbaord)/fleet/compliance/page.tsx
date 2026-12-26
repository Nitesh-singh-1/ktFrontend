"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ComplianceOverview, ComplianceAlert, ComplianceStatus } from "@/types/shipment";
import { fleetService } from "services/fleetService";
import { DataTable } from "@/app/components/ui/DataTable";
import {
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Clock,
  Truck,
  User,
  ArrowLeft,
} from "lucide-react";

const WINDOWS = [
  { label: "Next 30 days", value: 30 },
  { label: "Next 60 days", value: 60 },
  { label: "Next 90 days", value: 90 },
];

const STATUS_META: Record<ComplianceStatus, { label: string; badge: string; dot: string }> = {
  Expired: { label: "Expired", badge: "bg-red-50 dark:bg-red-950/30 text-red-700 border-red-200 dark:border-red-800/40", dot: "bg-red-500" },
  Critical: { label: "Critical", badge: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 border-orange-200 dark:border-orange-800/40", dot: "bg-orange-500" },
  Warning: { label: "Warning", badge: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 border-amber-200 dark:border-amber-800/40", dot: "bg-amber-500" },
  Upcoming: { label: "Upcoming", badge: "bg-fp-primary-soft text-fp-primary-dark border-fp-border", dot: "bg-fp-primary" },
};

const EMPTY: ComplianceOverview = {
  expiredCount: 0,
  criticalCount: 0,
  warningCount: 0,
  upcomingCount: 0,
  trackedDocuments: 0,
  alerts: [],
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function daysLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`;
  if (days === 0) return "Expires today";
  return `${days} day${days === 1 ? "" : "s"} left`;
}

export default function FleetCompliancePage() {
  const [overview, setOverview] = useState<ComplianceOverview>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [withinDays, setWithinDays] = useState(30);
  const [statusFilter, setStatusFilter] = useState<ComplianceStatus | "">("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fleetService.getComplianceAlerts(withinDays);
        if (active) setOverview(res || EMPTY);
      } catch (err: any) {
        console.error("Error loading compliance:", err);
        if (active) setError(err?.message || "Failed to load compliance alerts.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [withinDays]);

  const filtered = useMemo(
    () => (statusFilter ? overview.alerts.filter((a) => a.status === statusFilter) : overview.alerts),
    [overview.alerts, statusFilter]
  );

  const cards = [
    { key: "Expired", title: "Expired", value: overview.expiredCount, icon: ShieldX, color: "text-red-600", hint: "Operating illegally — renew now" },
    { key: "Critical", title: "Critical (≤ 7 days)", value: overview.criticalCount, icon: ShieldAlert, color: "text-orange-600", hint: "Expiring this week" },
    { key: "Warning", title: "Warning (≤ 30 days)", value: overview.warningCount, icon: Clock, color: "text-amber-600", hint: "Plan renewals" },
    { key: "Tracked", title: "Documents Tracked", value: overview.trackedDocuments, icon: ShieldCheck, color: "text-fp-primary", hint: "Across active fleet & drivers" },
  ];

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Header Banner */}
      <div className="bg-fp-surface rounded-xl p-6 border border-fp-border-light shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/fleet"
              className="inline-flex items-center gap-1 text-xs font-semibold text-fp-text-secondary hover:text-fp-primary-dark transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Fleet
            </Link>
          </div>
          <div className="flex items-center gap-2.5 mt-1">
            <h1 className="text-xl font-bold text-fp-text-primary tracking-tight">Fleet Compliance & Document Expiry</h1>
            <span className="text-xs font-bold px-2.5 py-0.5 bg-fp-primary-soft text-fp-primary-dark border border-fp-border rounded-full">
              Statutory Alerts
            </span>
          </div>
          <p className="text-xs text-fp-text-secondary mt-1">
            Track insurance, fitness, permit, PUC, road-tax and driving-licence expiry across your fleet — stay ahead of RTO fines and off-road vehicles.
          </p>
        </div>

        {/* Window selector */}
        <div className="flex items-center gap-1.5 shrink-0">
          {WINDOWS.map((w) => {
            const active = withinDays === w.value;
            return (
              <button
                key={w.value}
                onClick={() => setWithinDays(w.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  active ? "bg-fp-primary text-white shadow-xs" : "bg-fp-surface text-fp-text-secondary hover:bg-fp-primary-soft border border-fp-border-light"
                }`}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.key} className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-fp-text-secondary">{c.title}</p>
                <Icon className={`w-4 h-4 ${c.color}`} />
              </div>
              <p className={`text-2xl font-black mt-1 ${c.color}`}>{c.value}</p>
              <p className="text-[10px] text-fp-text-muted mt-1">{c.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Status filter tabs */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light p-3 shadow-2xs flex items-center gap-1.5 overflow-x-auto">
        {([
          { label: "All Alerts", value: "" as const },
          { label: "Expired", value: "Expired" as const },
          { label: "Critical", value: "Critical" as const },
          { label: "Warning", value: "Warning" as const },
          { label: "Upcoming", value: "Upcoming" as const },
        ]).map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value || "all"}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                active ? "bg-fp-primary text-white shadow-xs" : "bg-fp-surface text-fp-text-secondary hover:bg-fp-primary-soft border border-fp-border-light"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-fp-error text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Alerts table */}
      <DataTable<ComplianceAlert>
        data={filtered}
        loading={loading}
        loadingText="Checking document expiry…"
        rowKey={(a, i) => `${a.entityType}-${a.entityId}-${a.documentType}-${i}`}
        emptyIcon={<ShieldCheck className="w-8 h-8" />}
        emptyTitle={statusFilter ? `No ${statusFilter.toLowerCase()} documents` : "All clear — nothing expiring"}
        emptyMessage={
          overview.trackedDocuments === 0
            ? "No expiry dates have been recorded yet. Add insurance, fitness, permit, PUC and licence dates on your vehicles and drivers to activate alerts."
            : "No statutory documents fall due within the selected window."
        }
        columns={[
          {
            key: "entity",
            header: "Vehicle / Driver",
            render: (a) => (
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    a.entityType === "Vehicle" ? "bg-fp-primary-soft text-fp-primary-dark" : "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400"
                  }`}
                >
                  {a.entityType === "Vehicle" ? <Truck className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                </span>
                <div>
                  <div className="font-bold text-fp-text-primary">{a.entityName}</div>
                  <div className="text-[10px] text-fp-text-muted uppercase tracking-wide">{a.entityType}</div>
                </div>
              </div>
            ),
          },
          {
            key: "documentType",
            header: "Document",
            render: (a) => <span className="font-semibold text-slate-700 dark:text-slate-300">{a.documentType}</span>,
          },
          {
            key: "expiryDate",
            header: "Expiry Date",
            render: (a) => <span className="font-mono text-slate-700 dark:text-slate-300">{formatDate(a.expiryDate)}</span>,
          },
          {
            key: "daysToExpiry",
            header: "Time Remaining",
            render: (a) => {
              const meta = STATUS_META[a.status];
              return (
                <span className={`inline-flex items-center gap-1.5 font-semibold ${a.daysToExpiry < 0 ? "text-red-600" : "text-slate-700 dark:text-slate-300"}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  {daysLabel(a.daysToExpiry)}
                </span>
              );
            },
          },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (a) => {
              const meta = STATUS_META[a.status];
              return (
                <span className={`inline-flex text-[11px] font-bold px-2.5 py-1 rounded-full border ${meta.badge}`}>
                  {meta.label}
                </span>
              );
            },
          },
        ]}
      />
    </div>
  );
}
