"use client";

import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import React, { useState, useEffect, useMemo } from "react";
import { BusinessAnalytics, TopCustomer, VehicleProfit, BranchProfit } from "@/types/analytics";
import { analyticsService } from "services/analyticsService";
import { DataTable } from "@/app/components/ui/DataTable";
import {
  AlertTriangle,
  TrendingUp,
  Wallet,
  Banknote,
  Receipt,
  PieChart,
  Users,
  IndianRupee,
  Truck,
  ArrowDownCircle,
  ArrowUpCircle,
  Scale,
  Building2,
} from "lucide-react";

const WINDOWS = [
  { label: "6 months", value: 6 },
  { label: "12 months", value: 12 },
];

const EMPTY: BusinessAnalytics = {
  months: 6,
  periodLabel: "",
  totalBilled: 0,
  totalCollected: 0,
  totalOutstanding: 0,
  invoiceCount: 0,
  cancelledCount: 0,
  collectionRatePct: 0,
  operatingExpenses: 0,
  grossMargin: 0,
  grossMarginPct: 0,
  totalInflow: 0,
  totalOutflow: 0,
  netCashFlow: 0,
  monthlyTrend: [],
  topCustomers: [],
  paymentStatusBreakdown: [],
  vehicleProfitability: [],
  branchProfitability: [],
  cashFlowByMode: [],
};

const STATUS_COLOR: Record<string, string> = {
  Paid: "bg-emerald-500",
  PartiallyPaid: "bg-amber-500",
  Unpaid: "bg-red-500",
};

function inr(n: number): string {
  return `₹${(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function inr2(n: number): string {
  return `₹${(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function AnalyticsContent() {
  const [data, setData] = useState<BusinessAnalytics>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [months, setMonths] = useState(6);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await analyticsService.getBusinessAnalytics(months);
        if (active) setData(res || EMPTY);
      } catch (err: any) {
        console.error("Error loading analytics:", err);
        if (active) setError(err?.message || "Failed to load business analytics.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [months]);

  const maxTrend = useMemo(
    () => Math.max(1, ...data.monthlyTrend.flatMap((m) => [m.billed, m.collected])),
    [data.monthlyTrend]
  );

  const kpis = [
    { title: "Total Billed", value: inr(data.totalBilled), icon: Receipt, color: "text-fp-text-primary", accent: "text-fp-text-muted", hint: `${data.invoiceCount} invoices` },
    { title: "Collected", value: inr(data.totalCollected), icon: Banknote, color: "text-emerald-600", accent: "text-emerald-600", hint: `${data.collectionRatePct}% recovery` },
    { title: "Outstanding", value: inr(data.totalOutstanding), icon: Wallet, color: "text-fp-info", accent: "text-fp-info", hint: "Receivables due" },
    { title: "Gross Margin", value: inr(data.grossMargin), icon: TrendingUp, color: data.grossMargin >= 0 ? "text-fp-primary" : "text-red-600", accent: "text-fp-text-muted", hint: `${data.grossMarginPct}% of billed · exp ${inr(data.operatingExpenses)}` },
  ];

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Header */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-fp-border-light shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4 dark:bg-slate-900 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <h1 className="text-xl font-bold text-fp-text-primary tracking-tight whitespace-nowrap dark:text-white">Business Analytics</h1>
            <span className="text-xs font-bold px-2.5 py-0.5 bg-fp-primary-soft text-fp-primary-dark border border-fp-border rounded-full whitespace-nowrap dark:text-teal-300 dark:bg-slate-800 dark:border-slate-700">
              {data.periodLabel || "KPIs"}
            </span>
          </div>
          <p className="text-xs text-fp-text-secondary mt-1 dark:text-slate-400">
            Sales vs recovery, gross margin, monthly revenue trend and your top customers — the numbers that drive the business.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto pb-0.5 sm:pb-0">
          {WINDOWS.map((w) => {
            const active = months === w.value;
            return (
              <button
                key={w.value}
                onClick={() => setMonths(w.value)}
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

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-fp-error text-xs font-semibold flex items-center gap-2 dark:bg-red-950/40 dark:border-red-900/60">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.title} className="bg-white rounded-xl p-4 border border-fp-border-light shadow-2xs dark:bg-slate-900 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-fp-text-secondary dark:text-slate-400">{k.title}</p>
                <Icon className={`w-4 h-4 ${k.color}`} />
              </div>
              <p className={`text-2xl font-black font-mono mt-1 ${k.color}`}>{loading ? "…" : k.value}</p>
              <p className={`text-[10px] mt-1 ${k.accent}`}>{k.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Collection rate + payment status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Collection rate gauge */}
        <div className="bg-white rounded-2xl border border-fp-border-light p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-3">
            <IndianRupee className="w-4 h-4 text-fp-primary" />
            <h3 className="text-sm font-bold text-fp-text-primary dark:text-white">Recovery Rate</h3>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-4xl font-black text-fp-primary">{data.collectionRatePct}</span>
            <span className="text-lg font-bold text-fp-text-muted mb-1">%</span>
          </div>
          <div className="mt-3 h-2.5 w-full bg-fp-primary-wash rounded-full overflow-hidden">
            <div
              className="h-full bg-fp-primary rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(0, data.collectionRatePct))}%` }}
            />
          </div>
          <p className="text-[11px] text-fp-text-secondary mt-2 dark:text-slate-400">
            {inr(data.totalCollected)} collected of {inr(data.totalBilled)} billed.
          </p>
        </div>

        {/* Payment status breakdown */}
        <div className="bg-white rounded-2xl border border-fp-border-light p-5 shadow-2xs lg:col-span-2 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4 text-fp-primary" />
            <h3 className="text-sm font-bold text-fp-text-primary dark:text-white">Invoice Payment Status</h3>
          </div>
          {data.paymentStatusBreakdown.length === 0 ? (
            <p className="text-xs text-fp-text-muted">No invoices in this period.</p>
          ) : (
            <div className="space-y-3">
              {data.paymentStatusBreakdown.map((s) => {
                const total = data.paymentStatusBreakdown.reduce((a, b) => a + b.amount, 0) || 1;
                const pct = (s.amount / total) * 100;
                const label = s.status === "PartiallyPaid" ? "Partially Paid" : s.status;
                return (
                  <div key={s.status}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {label} <span className="text-fp-text-muted font-normal">· {s.count}</span>
                      </span>
                      <span className="font-mono font-bold text-fp-text-primary dark:text-white">{inr(s.amount)}</span>
                    </div>
                    <div className="h-2 w-full bg-fp-primary-wash rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${STATUS_COLOR[s.status] || "bg-slate-400"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Monthly trend: billed vs collected */}
      <div className="bg-white rounded-2xl border border-fp-border-light p-4 sm:p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-1.5 min-w-0">
            <TrendingUp className="w-4 h-4 text-fp-primary shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold text-fp-text-primary whitespace-nowrap dark:text-white">Monthly Trend</h3>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-4 text-[10px] sm:text-[11px] font-semibold shrink-0 whitespace-nowrap">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-fp-primary" /> Billed</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-400" /> Collected</span>
          </div>
        </div>

        {loading ? (
          <div className="h-52 flex items-center justify-center text-xs text-fp-text-muted">Loading trend…</div>
        ) : data.monthlyTrend.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-xs text-fp-text-muted">No data for this period.</div>
        ) : (
          <div className="flex items-end justify-between gap-2 h-52 pt-2">
            {data.monthlyTrend.map((m) => (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <div className="w-full flex items-end justify-center gap-1 h-40" title={`${m.label}: billed ${inr(m.billed)}, collected ${inr(m.collected)}`}>
                  <div
                    className="w-1/2 max-w-[22px] bg-fp-primary rounded-t-md transition-all hover:opacity-80"
                    style={{ height: `${Math.max(2, (m.billed / maxTrend) * 100)}%` }}
                  />
                  <div
                    className="w-1/2 max-w-[22px] bg-emerald-400 rounded-t-md transition-all hover:opacity-80"
                    style={{ height: `${Math.max(2, (m.collected / maxTrend) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-fp-text-secondary truncate w-full text-center dark:text-slate-400">{m.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cash & bank flow */}
      <div className="bg-white rounded-2xl border border-fp-border-light p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="flex items-center gap-2 mb-4">
          <Scale className="w-4 h-4 text-fp-primary" />
          <h3 className="text-sm font-bold text-fp-text-primary dark:text-white">Cash & Bank Flow</h3>
          <span className="text-[11px] text-fp-text-muted font-medium">collections in · expenses out, by payment mode</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/60 p-3.5 dark:bg-emerald-950/30">
            <div className="flex items-center gap-1.5 text-emerald-700"><ArrowDownCircle className="w-4 h-4" /><span className="text-xs font-semibold">Inflow (Collections)</span></div>
            <p className="text-xl font-black font-mono text-emerald-700 mt-1">{inr(data.totalInflow)}</p>
          </div>
          <div className="rounded-xl border border-red-100 dark:border-red-900/40 bg-red-50/60 dark:bg-red-950/30 p-3.5">
            <div className="flex items-center gap-1.5 text-red-600"><ArrowUpCircle className="w-4 h-4" /><span className="text-xs font-semibold">Outflow (Expenses)</span></div>
            <p className="text-xl font-black font-mono text-red-600 mt-1">{inr(data.totalOutflow)}</p>
          </div>
          <div className="rounded-xl border border-fp-border bg-fp-primary-wash p-3.5 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-fp-primary-dark dark:text-teal-300"><Scale className="w-4 h-4" /><span className="text-xs font-semibold">Net Position</span></div>
            <p className={`text-xl font-black font-mono mt-1 ${data.netCashFlow >= 0 ? "text-fp-primary-dark" : "text-red-600"}`}>{inr(data.netCashFlow)}</p>
          </div>
        </div>

        {data.cashFlowByMode.length === 0 ? (
          <p className="text-xs text-fp-text-muted">No collections or expenses recorded in this period.</p>
        ) : (
          <div className="space-y-3">
            {(() => {
              const max = Math.max(1, ...data.cashFlowByMode.flatMap((m) => [m.inflow, m.outflow]));
              return data.cashFlowByMode.map((m) => (
                <div key={m.mode} className="grid grid-cols-[90px_1fr_auto] items-center gap-3">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">{m.mode}</span>
                  <div className="space-y-1">
                    <div className="h-2.5 bg-fp-primary-wash rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(m.inflow / max) * 100}%` }} title={`Inflow ${inr(m.inflow)}`} />
                    </div>
                    <div className="h-2.5 bg-fp-primary-wash rounded-full overflow-hidden">
                      <div className="h-full bg-red-400 rounded-full" style={{ width: `${(m.outflow / max) * 100}%` }} title={`Outflow ${inr(m.outflow)}`} />
                    </div>
                  </div>
                  <span className={`text-xs font-mono font-bold text-right w-24 ${m.net >= 0 ? "text-emerald-600" : "text-red-600"}`}>{inr(m.net)}</span>
                </div>
              ));
            })()}
          </div>
        )}
      </div>

      {/* Top customers */}
      <DataTable<TopCustomer>
        title={
          <span className="flex items-center gap-2">
            <Users className="w-4 h-4 text-fp-primary" /> Top Customers by Revenue
          </span>
        }
        data={data.topCustomers}
        loading={loading}
        loadingText="Ranking customers…"
        rowKey={(c, i) => `${c.name}-${i}`}
        emptyIcon={<Users className="w-8 h-8" />}
        emptyTitle="No customer revenue yet"
        emptyMessage="Once freight invoices are raised in this period, your highest-value customers appear here."
        columns={[
          {
            key: "name",
            header: "Customer",
            render: (c, i) => (
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary-dark text-xs font-bold flex items-center justify-center shrink-0 dark:text-teal-300 dark:bg-slate-800">
                  {i + 1}
                </span>
                <span className="font-bold text-fp-text-primary dark:text-white">{c.name}</span>
              </div>
            ),
          },
          { key: "invoiceCount", header: "Invoices", align: "center", render: (c) => <span className="font-semibold text-fp-text-secondary dark:text-slate-400">{c.invoiceCount}</span> },
          { key: "billed", header: "Billed", align: "right", render: (c) => <span className="font-mono font-bold text-fp-text-primary dark:text-white">{inr2(c.billed)}</span> },
          { key: "collected", header: "Collected", align: "right", render: (c) => <span className="font-mono text-emerald-600">{inr2(c.collected)}</span> },
          { key: "outstanding", header: "Outstanding", align: "right", render: (c) => <span className={`font-mono font-semibold ${c.outstanding > 0 ? "text-fp-info" : "text-fp-text-muted"}`}>{inr2(c.outstanding)}</span> },
        ]}
      />

      {/* Vehicle profitability */}
      <DataTable<VehicleProfit>
        title={
          <span className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-fp-primary" /> Vehicle Profitability
          </span>
        }
        headerRight="Revenue − (expenses + driver advances), from trips in this period"
        data={data.vehicleProfitability}
        loading={loading}
        loadingText="Calculating vehicle margins…"
        rowKey={(v, i) => `${v.vehicleNo}-${i}`}
        emptyIcon={<Truck className="w-8 h-8" />}
        emptyTitle="No trip data yet"
        emptyMessage="Once trips record freight revenue and expenses in this period, per-vehicle profitability appears here."
        columns={[
          {
            key: "vehicleNo",
            header: "Vehicle",
            render: (v) => (
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary-dark flex items-center justify-center shrink-0 dark:text-teal-300 dark:bg-slate-800">
                  <Truck className="w-3.5 h-3.5" />
                </span>
                <span className="font-mono font-bold text-fp-text-primary dark:text-white">{v.vehicleNo}</span>
              </div>
            ),
          },
          { key: "trips", header: "Trips", align: "center", render: (v) => <span className="font-semibold text-fp-text-secondary dark:text-slate-400">{v.trips}</span> },
          { key: "revenue", header: "Revenue", align: "right", render: (v) => <span className="font-mono text-fp-text-primary dark:text-white">{inr2(v.revenue)}</span> },
          { key: "expenses", header: "Expenses", align: "right", render: (v) => <span className="font-mono text-fp-text-secondary dark:text-slate-400">{inr2(v.expenses)}</span> },
          { key: "profit", header: "Profit", align: "right", render: (v) => <span className={`font-mono font-bold ${v.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{inr2(v.profit)}</span> },
          {
            key: "marginPct",
            header: "Margin",
            align: "right",
            render: (v) => (
              <span className={`inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                v.marginPct >= 15 ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border-emerald-200 dark:border-emerald-800/40"
                : v.marginPct >= 0 ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 border-amber-200 dark:border-amber-800/40"
                : "bg-red-50 dark:bg-red-950/30 text-red-700 border-red-200 dark:border-red-800/40"
              }`}>{v.marginPct}%</span>
            ),
          },
        ]}
      />

      {/* Branch profitability */}
      <DataTable<BranchProfit>
        title={
          <span className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-fp-primary" /> Branch Profitability
          </span>
        }
        headerRight="By originating branch / location, from trips in this period"
        data={data.branchProfitability}
        loading={loading}
        loadingText="Calculating branch margins…"
        rowKey={(b, i) => `${b.branch}-${i}`}
        emptyIcon={<Building2 className="w-8 h-8" />}
        emptyTitle="No branch trip data yet"
        emptyMessage="Once trips record an origin branch with revenue and expenses, per-branch profitability appears here."
        columns={[
          {
            key: "branch",
            header: "Branch / Origin",
            render: (b) => (
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary-dark flex items-center justify-center shrink-0 dark:text-teal-300 dark:bg-slate-800">
                  <Building2 className="w-3.5 h-3.5" />
                </span>
                <span className="font-bold text-fp-text-primary dark:text-white">{b.branch}</span>
              </div>
            ),
          },
          { key: "trips", header: "Trips", align: "center", render: (b) => <span className="font-semibold text-fp-text-secondary dark:text-slate-400">{b.trips}</span> },
          { key: "revenue", header: "Revenue", align: "right", render: (b) => <span className="font-mono text-fp-text-primary dark:text-white">{inr2(b.revenue)}</span> },
          { key: "expenses", header: "Expenses", align: "right", render: (b) => <span className="font-mono text-fp-text-secondary dark:text-slate-400">{inr2(b.expenses)}</span> },
          { key: "profit", header: "Profit", align: "right", render: (b) => <span className={`font-mono font-bold ${b.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{inr2(b.profit)}</span> },
          {
            key: "marginPct",
            header: "Margin",
            align: "right",
            render: (b) => (
              <span className={`inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                b.marginPct >= 15 ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border-emerald-200 dark:border-emerald-800/40"
                : b.marginPct >= 0 ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 border-amber-200 dark:border-amber-800/40"
                : "bg-red-50 dark:bg-red-950/30 text-red-700 border-red-200 dark:border-red-800/40"
              }`}>{b.marginPct}%</span>
            ),
          },
        ]}
      />
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <PagePermissionGuard permission="analytics.view" moduleName="Analytics">
      <AnalyticsContent />
    </PagePermissionGuard>
  );
}
