"use client";

import React, { useState, useEffect } from "react";
import { ClaimDto, ClaimStatus } from "@/types/tms";
import { claimsService } from "services/claimsService";
import ClaimModal from "@/app/components/claims/ClaimModal";
import {
  AlertTriangle,
  Search,
  ShieldCheck,
  Plus
} from "lucide-react";

export default function ClaimsPage() {
  const [claims, setClaims] = useState<ClaimDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    fetchClaims();
  }, [statusFilter]);

  const fetchClaims = async (searchTerm = search) => {
    try {
      setLoading(true);
      setError(null);
      const res = await claimsService.getClaims({
        search: searchTerm || undefined,
        status: statusFilter !== "" ? Number(statusFilter) : undefined,
      });
      setClaims(res || []);
    } catch (err: any) {
      console.error("Fetch claims error:", err);
      setError(err?.message || "Failed to load cargo claims.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (claim: ClaimDto) => {
    const newStatusStr = prompt(
      "Update Claim Status:\n1 = Investigating\n2 = Approved\n3 = Rejected\n4 = Settled",
      "1"
    );
    if (!newStatusStr) return;
    const newStatus = Number(newStatusStr) as ClaimStatus;

    let settledAmt: number | undefined = undefined;
    if (newStatus === ClaimStatus.Approved || newStatus === ClaimStatus.Settled) {
      const amt = prompt("Enter approved/settled compensation amount (₹):", claim.claimedAmount.toString());
      if (amt) settledAmt = parseFloat(amt);
    }

    const remarks = prompt("Enter resolution remarks / insurance notes:");

    try {
      await claimsService.updateClaimStatus(claim.id, {
        status: newStatus,
        settledAmount: settledAmt,
        resolutionRemarks: remarks || undefined,
      });
      fetchClaims();
    } catch (err: any) {
      alert(err?.message || "Failed to update claim.");
    }
  };

  // KPIs
  const totalClaims = claims.length;
  const openCount = claims.filter((c) => c.status === ClaimStatus.Reported || c.status === ClaimStatus.Investigating).length;
  const totalSettled = claims.reduce((sum, c) => sum + (Number(c.settledAmount) || 0), 0);

  const getStatusBadge = (status: ClaimStatus) => {
    switch (status) {
      case ClaimStatus.Approved:
        return { text: "APPROVED", class: "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-blue-200 dark:border-blue-800/40" };
      case ClaimStatus.Settled:
        return { text: "SETTLED", class: "bg-fp-primary-soft text-fp-success border-fp-primary-border" };
      case ClaimStatus.Rejected:
        return { text: "REJECTED", class: "bg-red-50 dark:bg-red-950/30 text-fp-error border-red-200 dark:border-red-800/40" };
      case ClaimStatus.Investigating:
        return { text: "INVESTIGATING", class: "bg-amber-50 dark:bg-amber-950/30 text-fp-accent border-amber-200 dark:border-amber-800/40" };
      default:
        return { text: "REPORTED", class: "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-blue-200 dark:border-blue-800/40" };
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-fp-surface rounded-2xl p-6 border border-fp-border-light shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-fp-text-primary tracking-tight">
              Cargo Damage, Shortage & Loss Claims
            </h1>
            <span className="text-xs font-bold px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950/30 text-fp-accent border border-amber-200 dark:border-amber-800/40 rounded-full">
              Insurance & Claims
            </span>
          </div>
          <p className="text-xs text-fp-text-secondary mt-1">
            Log transit damage incidents, investigate shortage shortages, track insurance claims, and record compensation settlements.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Claim</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fp-text-secondary">Total Reported Incidents</p>
            <p className="text-2xl font-bold text-fp-text-primary mt-1">{totalClaims}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-fp-accent flex items-center justify-center font-bold text-lg">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fp-text-secondary">Open Under Investigation</p>
            <p className="text-2xl font-bold text-fp-accent mt-1">{openCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-fp-accent flex items-center justify-center font-bold text-lg">
            <Search className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fp-text-secondary">Total Compensation Settled</p>
            <p className="text-xl font-bold text-fp-success font-mono mt-1">
              ₹{totalSettled.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-fp-primary-soft text-fp-success flex items-center justify-center font-bold text-lg">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="Search claim no, LR no, claimant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-fp-surface border border-fp-border rounded-lg text-xs font-medium text-fp-text-primary placeholder:text-fp-text-muted focus:border-fp-primary focus:outline-none focus:ring-1 focus:ring-fp-primary"
          />
          <Search className="absolute left-3 top-2.5 text-fp-text-muted w-4 h-4" />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {[
            { label: "All Claims", value: "" },
            { label: "Reported", value: ClaimStatus.Reported.toString() },
            { label: "Investigating", value: ClaimStatus.Investigating.toString() },
            { label: "Approved", value: ClaimStatus.Approved.toString() },
            { label: "Settled", value: ClaimStatus.Settled.toString() },
            { label: "Rejected", value: ClaimStatus.Rejected.toString() },
          ].map((tab) => {
            const isSelected = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? "bg-fp-primary text-white shadow-xs"
                    : "bg-fp-background text-fp-text-secondary hover:bg-fp-primary-soft hover:text-fp-primary-dark border border-fp-border-light"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-fp-error text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-fp-error shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Claims Table */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-fp-text-secondary text-xs">Loading cargo claims...</div>
        ) : claims.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="flex justify-center">
              <ShieldCheck className="w-12 h-12 text-fp-text-muted" />
            </div>
            <p className="text-sm font-bold text-fp-text-primary">No Cargo Claims Reported</p>
            <p className="text-xs text-fp-text-secondary max-w-sm mx-auto">
              All consignments are moving intact with 0 incident reports on record.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-lg text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5 mx-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Report Incident / Claim</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-fp-background border-b border-fp-border-light text-[11px] font-bold text-fp-text-secondary uppercase tracking-wider">
                  <th className="py-3 px-4">Claim ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Consignment (LR)</th>
                  <th className="py-3 px-4">Claim Type</th>
                  <th className="py-3 px-4">Claimant Details</th>
                  <th className="py-3 px-4 text-right">Claimed (₹)</th>
                  <th className="py-3 px-4 text-right">Settled (₹)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fp-border-light">
                {claims.map((c) => {
                  const statusBadge = getStatusBadge(c.status);
                  return (
                    <tr key={c.id} className="hover:bg-fp-primary-wash transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-fp-text-primary">
                        {c.claimNo}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-fp-text-primary">
                        {c.claimDate ? c.claimDate.split("T")[0] : "—"}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-bold text-fp-info">
                        {c.shipmentNo || "—"}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-fp-text-primary">{c.claimTypeName || "Damage"}</span>
                        <div className="text-[10px] text-fp-text-secondary max-w-xs truncate">{c.description}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-fp-text-primary">{c.claimantName || "Consignee"}</div>
                        {c.claimantMobile && <div className="text-[10px] text-fp-text-secondary font-mono">{c.claimantMobile}</div>}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-fp-error">
                        ₹{c.claimedAmount}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-fp-success">
                        ₹{c.settledAmount || 0}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded-md ${statusBadge.class}`}>
                          {statusBadge.text}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleUpdateStatus(c)}
                          className="px-2.5 py-1 bg-fp-surface hover:bg-fp-primary-soft text-fp-primary-dark border border-fp-border font-bold rounded-lg text-xs transition cursor-pointer"
                        >
                          Resolve
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Claim Creation Modal */}
      <ClaimModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={fetchClaims}
      />
    </div>
  );
}
