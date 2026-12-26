"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Party, PartyType, PaymentTerm } from "@/types/shipment";
import { partyService } from "services/partyService";
import PartyModal from "@/app/components/party/PartyModal";
import TablePagination from "@/app/components/ui/TablePagination";
import {
  Building2,
  Landmark,
  RotateCcw,
  Plus,
  Search,
  AlertTriangle,
  Trash2,
  Edit2
} from "lucide-react";

export default function CustomersPage() {
  const [parties, setParties] = useState<Party[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [partyTypeFilter, setPartyTypeFilter] = useState<string>("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<Party | null>(null);

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const paginatedParties = useMemo(() => {
    const start = (page - 1) * pageSize;
    return parties.slice(start, start + pageSize);
  }, [parties, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, partyTypeFilter]);

  useEffect(() => {
    fetchParties();
  }, [partyTypeFilter]);

  const fetchParties = async (searchTerm = search) => {
    try {
      setLoading(true);
      setError(null);
      const res = await partyService.getParties({
        search: searchTerm || undefined,
        partyType: partyTypeFilter !== "" ? Number(partyTypeFilter) : undefined,
      });
      setParties(res || []);
    } catch (err: any) {
      console.error("Error fetching parties:", err);
      setError(err?.message || "Failed to load party directory.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchParties(search);
  };

  const handleEdit = (party: Party) => {
    setEditingParty(party);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingParty(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (party: Party) => {
    if (!confirm(`Are you sure you want to remove "${party.name}" from Master Data?`)) {
      return;
    }
    try {
      await partyService.deleteParty(party.id);
      fetchParties();
    } catch (err: any) {
      console.error("Delete party error:", err);
      alert(err?.message || "Failed to delete party.");
    }
  };

  // Stats
  const totalCount = parties.length;
  const gstRegisteredCount = parties.filter((p) => !!p.gstNo).length;
  const bothRoleCount = parties.filter((p) => p.partyType === PartyType.Both).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-fp-surface rounded-2xl p-6 border border-fp-border-light shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-fp-text-primary tracking-tight">
              Party Master Directory
            </h1>
            <span className="text-xs font-bold px-2.5 py-0.5 bg-fp-primary-soft text-fp-primary-dark border border-fp-border rounded-full">
              Consignors & Consignees
            </span>
          </div>
          <p className="text-xs text-fp-text-secondary mt-1">
            Maintain your master trading directory. Parties can act interchangeably as Sender or Receiver with auto-fill during booking.
          </p>
        </div>

        <button
          onClick={handleAddNew}
          className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Party</span>
        </button>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fp-text-secondary">Total Master Parties</p>
            <p className="text-2xl font-bold text-fp-text-primary mt-1">{totalCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-fp-primary-soft text-fp-primary flex items-center justify-center font-bold text-lg">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fp-text-secondary">GST Registered Entities</p>
            <p className="text-2xl font-bold text-fp-success mt-1">{gstRegisteredCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-fp-primary-soft text-fp-success flex items-center justify-center font-bold text-lg">
            <Landmark className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-fp-surface rounded-xl p-4 border border-fp-border-light shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fp-text-secondary">Dual-Role (Consignor & Consignee)</p>
            <p className="text-2xl font-bold text-fp-info mt-1">{bothRoleCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-fp-info flex items-center justify-center font-bold text-lg">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="Search party name, GSTIN, mobile, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-20 py-2 bg-fp-surface border border-fp-border rounded-lg text-xs font-medium text-fp-text-primary placeholder:text-fp-text-muted focus:border-fp-primary focus:outline-none focus:ring-1 focus:ring-fp-primary"
          />
          <Search className="absolute left-3 top-2.5 text-fp-text-muted w-4 h-4" />
          <button
            type="submit"
            className="absolute right-1.5 top-1 px-3 py-1 bg-fp-background hover:bg-fp-primary-soft border border-fp-border text-fp-primary-dark font-bold rounded-md text-[11px] transition cursor-pointer"
          >
            Search
          </button>
        </form>

        {/* Role Filter Tabs */}
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {[
            { label: "All Roles", value: "" },
            { label: "Dual (Both)", value: PartyType.Both.toString() },
            { label: "Consignors Only", value: PartyType.Consignor.toString() },
            { label: "Consignees Only", value: PartyType.Consignee.toString() },
          ].map((tab) => {
            const isSelected = partyTypeFilter === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => setPartyTypeFilter(tab.value)}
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

      {/* Directory Table */}
      <div className="bg-fp-surface rounded-xl border border-fp-border-light shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-16 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-fp-primary mx-auto mb-3" />
            <p className="text-xs text-fp-text-secondary font-medium">Loading party master directory...</p>
          </div>
        ) : parties.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="flex justify-center">
              <Building2 className="w-12 h-12 text-fp-text-muted" />
            </div>
            <p className="text-sm font-bold text-fp-text-primary">No Master Parties Found</p>
            <p className="text-xs text-fp-text-secondary max-w-sm mx-auto">
              Add your first customer, shipper, or receiver entity to enable instant autocomplete during consignment booking.
            </p>
            <button
              onClick={handleAddNew}
              className="px-4 py-2 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-lg text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5 mx-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Party</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-fp-background border-b border-fp-border-light text-[11px] font-bold text-fp-text-secondary uppercase tracking-wider">
                  <th className="py-3 px-4">Entity / Party Name</th>
                  <th className="py-3 px-4">Role Type</th>
                  <th className="py-3 px-4">GSTIN & PAN</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Contact Person</th>
                  <th className="py-3 px-4">Default Terms</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fp-border-light text-xs">
                {paginatedParties.map((party) => {
                  const roleBadge =
                    party.partyType === PartyType.Both
                      ? { text: "Consignor & Consignee", color: "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-blue-200 dark:border-blue-800/40" }
                      : party.partyType === PartyType.Consignor
                      ? { text: "Consignor Only", color: "bg-fp-primary-soft text-fp-primary-dark border-fp-border" }
                      : { text: "Consignee Only", color: "bg-fp-primary-soft text-fp-success border-fp-primary-border" };

                  return (
                    <tr key={party.id} className="hover:bg-fp-primary-wash transition">
                      {/* Name & Code */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-fp-text-primary">{party.name}</div>
                        {party.code && (
                          <div className="text-[10px] font-mono text-fp-text-muted">Code: {party.code}</div>
                        )}
                      </td>

                      {/* Role Badge */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded-md ${roleBadge.color}`}>
                          {roleBadge.text}
                        </span>
                      </td>

                      {/* GSTIN & PAN */}
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        {party.gstNo ? (
                          <div className="font-bold text-fp-text-primary">{party.gstNo}</div>
                        ) : (
                          <div className="text-fp-text-muted italic">Unregistered</div>
                        )}
                        {party.panNo && (
                          <div className="text-[10px] text-fp-text-secondary">PAN: {party.panNo}</div>
                        )}
                      </td>

                      {/* Location */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-fp-text-primary">
                          {[party.city, party.state].filter(Boolean).join(", ") || "—"}
                        </div>
                        {party.address && (
                          <div className="text-[10px] text-fp-text-secondary truncate max-w-xs">{party.address}</div>
                        )}
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-fp-text-primary">{party.contactPerson || "—"}</div>
                        <div className="text-[11px] text-fp-text-secondary font-mono">{party.mobile || party.phone || ""}</div>
                      </td>

                      {/* Payment Terms */}
                      <td className="py-3.5 px-4">
                        <span className="text-[11px] font-semibold text-fp-primary-dark bg-fp-primary-soft px-2 py-0.5 rounded border border-fp-border">
                          {party.defaultPaymentTerm === PaymentTerm.ToPay
                            ? "To Pay"
                            : party.defaultPaymentTerm === PaymentTerm.Paid
                            ? "Paid"
                            : "T.B.B. (Credit)"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(party)}
                            className="px-2.5 py-1 bg-fp-surface hover:bg-fp-primary-soft text-fp-primary-dark border border-fp-border font-bold rounded-lg text-xs transition cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(party)}
                            className="p-1.5 text-fp-text-muted hover:text-fp-error rounded-lg transition cursor-pointer"
                            title="Delete Party"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && parties.length > 0 && (
          <TablePagination
            page={page}
            pageSize={pageSize}
            totalCount={parties.length}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
          />
        )}
      </div>

      {/* Party Create / Edit Modal */}
      <PartyModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={fetchParties}
        initialParty={editingParty}
      />
    </div>
  );
}
