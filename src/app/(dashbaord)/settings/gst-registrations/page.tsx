"use client";

// TASK-034 — Settings → GST Registrations list page.
// Writes gated to tenant admins via PagePermissionGuard("settings.manage"),
// matching the existing SaaS Configuration path.

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  MoreVertical,
  Plus,
  Receipt,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { PagePermissionGuard } from "@/app/components/ui/PagePermissionGuard";
import { useGstRegistrations } from "@/hooks/useGstRegistrations";
import { gstRegistrationService, GstServiceError } from "services/gstRegistrationService";
import { gstErrorMessage } from "@/utils/gstErrorMessages";
import { GstRegistrationDto, PLACEHOLDER_STATE_CODE } from "@/types/gstRegistration";
import GstRegistrationModal from "@/app/components/gst/GstRegistrationModal";

export default function GstRegistrationsListPage() {
  return (
    <PagePermissionGuard permission="system.gst_registrations.view" moduleName="GST Registrations">
      <GstRegistrationsListInner />
    </PagePermissionGuard>
  );
}

function GstRegistrationsListInner() {
  const router = useRouter();
  const { data, loading, error, refetch } = useGstRegistrations();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GstRegistrationDto | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<number | null>(null);

  const showToast = (kind: "success" | "error", message: string) => {
    setToast({ kind, message });
    setTimeout(() => setToast(null), 5000);
  };

  const handleCreated = (dto: GstRegistrationDto) => {
    showToast("success", `Registration "${dto.name}" created.`);
    refetch();
  };

  const handlePromote = async (reg: GstRegistrationDto) => {
    if (!window.confirm(`Promote "${reg.name}" to principal? The current principal will be demoted.`)) return;
    try {
      setBusyId(reg.id);
      await gstRegistrationService.makePrincipal(reg.id);
      showToast("success", `"${reg.name}" is now the principal registration.`);
      refetch();
    } catch (e) {
      const err = e as GstServiceError;
      showToast("error", gstErrorMessage(err?.code, err?.message || "Failed to promote."));
    } finally {
      setBusyId(null);
      setMenuOpenId(null);
    }
  };

  const handleDeactivate = async (reg: GstRegistrationDto) => {
    if (!window.confirm(`Deactivate "${reg.name}"? Historical tax calculations will still resolve.`)) return;
    try {
      setBusyId(reg.id);
      await gstRegistrationService.deactivate(reg.id);
      showToast("success", `"${reg.name}" deactivated.`);
      refetch();
    } catch (e) {
      const err = e as GstServiceError;
      showToast("error", gstErrorMessage(err?.code, err?.message || "Failed to deactivate."));
    } finally {
      setBusyId(null);
      setMenuOpenId(null);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 p-4 rounded-xl shadow-xl flex items-center gap-3 border text-sm font-semibold ${
            toast.kind === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 border-emerald-200 dark:border-emerald-800/40"
              : "bg-rose-50 dark:bg-rose-950/30 text-rose-900 border-rose-200 dark:border-rose-800/40"
          }`}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fp-primary dark:text-teal-400 mb-1">
            <Receipt className="w-4 h-4" />
            <span>Settings → GST Registrations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-fp-text-primary dark:text-white tracking-tight">
            GST Registrations
          </h1>
          <p className="text-xs sm:text-sm text-fp-text-secondary dark:text-slate-400 mt-1">
            One row per state your business is registered in. The principal row is your registered head office; others are branch registrations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={refetch}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-fp-border dark:border-slate-700 text-xs font-semibold text-fp-text-primary dark:text-slate-200 hover:bg-fp-primary-wash shadow-2xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={openCreate}
            className="px-4 py-2.5 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold shadow-xs transition flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Registration</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
          <button onClick={refetch} className="ml-auto font-bold underline cursor-pointer">Retry</button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4 sm:px-6">Name</th>
                <th className="py-3.5 px-4">State</th>
                <th className="py-3.5 px-4">GSTIN</th>
                <th className="py-3.5 px-4">Principal</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <>
                  {[0, 1, 2, 3].map((i) => (
                    <tr key={i}>
                      <td colSpan={6} className="py-3 px-4">
                        <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))}
                </>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <Receipt className="w-8 h-8 text-slate-300" />
                      <span>No GST Registrations yet. Add your first one to start billing with the correct GSTIN.</span>
                      <button onClick={openCreate} className="btn-primary mt-2">+ Add Registration</button>
                    </div>
                  </td>
                </tr>
              ) : (
                data.map((r) => {
                  const isPlaceholder = r.stateCode === PLACEHOLDER_STATE_CODE;
                  const needsSetup = isPlaceholder || !r.activeProfile;
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group"
                    >
                      <td className="py-3.5 px-4 sm:px-6">
                        <button
                          onClick={() => router.push(`/settings/gst-registrations/${r.id}`)}
                          className="text-left font-bold text-fp-text-primary dark:text-white hover:text-fp-primary cursor-pointer"
                        >
                          {r.name}
                        </button>
                        {needsSetup && (
                          <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                            <ShieldAlert className="w-3 h-3" />
                            <span>Needs setup</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                        {isPlaceholder ? (
                          <span className="italic text-[11px] text-slate-400">— Not configured —</span>
                        ) : (
                          <>
                            <span className="font-mono text-[11px] font-bold text-fp-primary">[{r.stateCode}]</span>{" "}
                            <span>{r.state}</span>
                          </>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-fp-text-primary dark:text-slate-200">
                        {r.activeProfile?.gstin || (
                          <span className="italic font-sans text-[11px] text-slate-400">
                            {needsSetup ? "Add a profile to set your GSTIN" : "—"}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {r.isPrincipal ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-fp-primary-soft text-fp-primary-dark border border-fp-border">
                            <Crown className="w-3 h-3" /> Principal
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            r.isActive
                              ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border border-emerald-200 dark:border-emerald-800/40"
                              : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              r.isActive ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          <span>{r.isActive ? "Active" : "Inactive"}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 text-right">
                        <div className="relative inline-block">
                          <button
                            onClick={() => setMenuOpenId((v) => (v === r.id ? null : r.id))}
                            disabled={busyId === r.id}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {menuOpenId === r.id && (
                            <div className="absolute right-0 top-full mt-1 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-10">
                              <Link
                                href={`/settings/gst-registrations/${r.id}`}
                                className="block px-4 py-2 text-xs font-semibold text-fp-text-primary dark:text-slate-200 hover:bg-fp-primary-wash dark:hover:bg-slate-800"
                                onClick={() => setMenuOpenId(null)}
                              >
                                Open details
                              </Link>
                              {!r.isPrincipal && r.isActive && (
                                <button
                                  onClick={() => handlePromote(r)}
                                  className="w-full text-left px-4 py-2 text-xs font-semibold text-fp-text-primary dark:text-slate-200 hover:bg-fp-primary-wash dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  Promote to principal
                                </button>
                              )}
                              {r.isActive && (
                                <button
                                  onClick={() => handleDeactivate(r)}
                                  className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:bg-rose-950/30 dark:hover:bg-rose-950/40 cursor-pointer"
                                >
                                  Deactivate
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <GstRegistrationModal
          mode={editing ? "edit" : "create"}
          initial={editing}
          onClose={() => setModalOpen(false)}
          onSaved={(dto) => {
            setModalOpen(false);
            if (editing) {
              showToast("success", `Registration "${dto.name}" saved.`);
              refetch();
            } else {
              handleCreated(dto);
            }
          }}
        />
      )}
    </div>
  );
}
