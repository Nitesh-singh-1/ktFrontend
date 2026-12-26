"use client";

// TASK-034 — Settings → GST Registrations → [id] detail page.
// Directory-field edit form + active profile card + history tab.

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  History,
  Pencil,
  Receipt,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { PagePermissionGuard } from "@/app/components/ui/PagePermissionGuard";
import { useGstRegistration } from "@/hooks/useGstRegistration";
import { useGstRegistrationProfileHistory } from "@/hooks/useGstRegistrationProfileHistory";
import { PLACEHOLDER_STATE_CODE } from "@/types/gstRegistration";
import GstRegistrationModal from "@/app/components/gst/GstRegistrationModal";
import GstRegistrationProfileModal from "@/app/components/gst/GstRegistrationProfileModal";

type Tab = "overview" | "history";

export default function GstRegistrationDetailClient() {
  return (
    <PagePermissionGuard permission="system.gst_registrations.view" moduleName="GST Registrations">
      <DetailInner />
    </PagePermissionGuard>
  );
}

function DetailInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = useMemo(() => {
    const raw = Array.isArray(params?.id) ? params?.id[0] : params?.id;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [params]);

  const { data, loading, error, refetch } = useGstRegistration(id);
  const history = useGstRegistrationProfileHistory(id);
  const [tab, setTab] = useState<Tab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: "success" | "error"; message: string } | null>(null);

  const showToast = (kind: "success" | "error", message: string) => {
    setToast({ kind, message });
    setTimeout(() => setToast(null), 5000);
  };

  if (!id) {
    return (
      <div className="p-8 max-w-2xl mx-auto text-center text-sm text-slate-500">
        Invalid registration id. <Link href="/settings/gst-registrations" className="text-fp-primary font-bold">Back</Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-fp-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="p-6 rounded-xl bg-fp-surface border border-red-200 dark:border-red-800/40 shadow-xs text-center">
          <AlertTriangle className="w-8 h-8 mx-auto text-red-500" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            {error || "This registration no longer exists."}
          </p>
          <Link href="/settings/gst-registrations" className="mt-3 inline-block btn-primary">
            Back to registrations
          </Link>
        </div>
      </div>
    );
  }

  const profile = data.activeProfile ?? null;
  const isPlaceholder = data.stateCode === PLACEHOLDER_STATE_CODE;
  const needsSetup = isPlaceholder || !profile;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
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

      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push("/settings/gst-registrations")}
          className="text-xs font-bold text-fp-text-secondary hover:text-fp-text-primary flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All registrations</span>
        </button>
        <button
          onClick={refetch}
          className="px-3 py-1.5 rounded-lg bg-fp-surface border border-fp-border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 p-6 shadow-xs">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-fp-primary mb-1 flex items-center gap-1.5">
              <Receipt className="w-4 h-4" />
              <span>Registration</span>
              {data.isPrincipal && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-fp-primary-soft text-fp-primary-dark border border-fp-border">
                  <Crown className="w-3 h-3" /> Principal
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-fp-text-primary dark:text-white">{data.name}</h1>
            <p className="text-xs text-fp-text-secondary mt-1">
              <span className="font-mono text-fp-primary font-bold">[{data.stateCode}]</span> {data.state}
              {data.pincode ? ` · ${data.pincode}` : ""}
            </p>
            {needsSetup && (
              <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs font-bold text-amber-700 dark:text-amber-400">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Needs setup{isPlaceholder ? " · Placeholder state code" : ""}</span>
              </div>
            )}
          </div>
          <button
            onClick={() => setEditOpen(true)}
            className="btn-secondary flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit directory</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <div className="p-3 rounded-xl border border-fp-border-light bg-fp-background">
            <div className="text-[10px] font-bold uppercase tracking-wider text-fp-text-secondary">Address</div>
            <div className="text-xs font-semibold text-fp-text-primary mt-1">{data.address || "—"}</div>
          </div>
          <div className="p-3 rounded-xl border border-fp-border-light bg-fp-background">
            <div className="text-[10px] font-bold uppercase tracking-wider text-fp-text-secondary">Status</div>
            <div className="text-xs font-semibold text-fp-text-primary mt-1">{data.isActive ? "Active" : "Inactive"}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-fp-border-light">
        {[
          { k: "overview", label: "Active Profile" },
          { k: "history", label: "History" },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k as Tab)}
            className={`px-4 py-2 text-xs font-bold transition cursor-pointer border-b-2 ${
              tab === t.k
                ? "border-fp-primary text-fp-primary"
                : "border-transparent text-fp-text-secondary hover:text-fp-text-primary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-fp-text-primary">Active Profile</h2>
              <p className="text-xs text-fp-text-secondary mt-0.5">The GST profile versioned row currently in effect.</p>
            </div>
            <button
              onClick={() => setProfileOpen(true)}
              className="btn-primary flex items-center gap-1.5"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{profile ? "New Profile Version" : "Create First Profile"}</span>
            </button>
          </div>

          {profile ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
              <ProfileField label="GSTIN" value={profile.gstin || "—"} mono />
              <ProfileField label="GST Registered" value={profile.gstRegistered ? "Yes" : "No"} />
              <ProfileField label="Is GTA" value={profile.isGta ? "Yes" : "No"} />
              <ProfileField label="Issues Consignment Note" value={profile.issuesConsignmentNote ? "Yes" : "No"} />
              <ProfileField label="GTA Tax Scheme" value={profile.gtaTaxScheme} />
              <ProfileField label="Effective From" value={profile.effectiveFrom} mono />
              <ProfileField label="Effective To" value={profile.effectiveTo || "Open"} mono />
            </div>
          ) : (
            <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-sm font-semibold text-amber-700 dark:text-amber-400">
              No profile has been written yet. Create the first version to make this registration GST-ready.
            </div>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="bg-fp-surface rounded-2xl border border-fp-border-light p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-fp-primary" />
            <h2 className="text-base font-bold text-fp-text-primary">Profile History</h2>
          </div>
          {history.loading ? (
            <div className="h-8 bg-slate-100 rounded animate-pulse" />
          ) : history.error ? (
            <div className="text-xs text-red-700">{history.error}</div>
          ) : history.data.length === 0 ? (
            <div className="text-xs text-slate-500">No history yet.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b text-[11px] text-slate-500 font-bold uppercase">
                  <th className="py-2 px-2">Effective From</th>
                  <th className="py-2 px-2">Effective To</th>
                  <th className="py-2 px-2">GSTIN</th>
                  <th className="py-2 px-2">Scheme</th>
                  <th className="py-2 px-2">GTA</th>
                  <th className="py-2 px-2">Issues CN</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {history.data.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-2 font-mono">{p.effectiveFrom}</td>
                    <td className="py-2 px-2 font-mono">{p.effectiveTo || "Open"}</td>
                    <td className="py-2 px-2 font-mono">{p.gstin || "—"}</td>
                    <td className="py-2 px-2">{p.gtaTaxScheme}</td>
                    <td className="py-2 px-2">{p.isGta ? "Yes" : "No"}</td>
                    <td className="py-2 px-2">{p.issuesConsignmentNote ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {editOpen && (
        <GstRegistrationModal
          mode="edit"
          initial={data}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            refetch();
            showToast("success", "Directory fields updated.");
          }}
        />
      )}

      {profileOpen && (
        <GstRegistrationProfileModal
          registrationId={data.id}
          initial={profile}
          onClose={() => setProfileOpen(false)}
          onSaved={() => {
            setProfileOpen(false);
            refetch();
            history.refetch();
            showToast("success", "Profile saved.");
          }}
        />
      )}
    </div>
  );
}

function ProfileField({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="p-3 rounded-xl border border-fp-border-light bg-fp-background">
      <div className="text-[10px] font-bold uppercase tracking-wider text-fp-text-secondary">{label}</div>
      <div className={`text-xs font-semibold text-fp-text-primary mt-1 ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
