"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import PagePermissionGuard from "@/app/components/ui/PagePermissionGuard";
import CustomSelect from "@/app/components/ui/CustomSelect";
import { accountingService } from "services/accountingService";
import { toast } from "@/context/ToastContext";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import { useNavigation } from "@/context/NavigationContext";
import type { AccountDto, AccountNodeDto, AccountType, DrCr } from "@/types/accounting";
import { ACCOUNT_TYPES } from "@/types/accounting";
import { ACCOUNT_TYPE_DOT, ACCOUNT_TYPE_TONE } from "@/utils/accounting";

/** Flatten the tree for the parent picker, keeping depth so the list reads as a hierarchy. */
function flattenGroups(nodes: AccountNodeDto[], depth = 0): { node: AccountNodeDto; depth: number }[] {
  const out: { node: AccountNodeDto; depth: number }[] = [];
  for (const n of nodes) {
    if (n.isGroup) out.push({ node: n, depth });
    if (n.children?.length) out.push(...flattenGroups(n.children, depth + 1));
  }
  return out;
}

function matches(node: AccountNodeDto, q: string): boolean {
  if (!q) return true;
  const t = q.toLowerCase();
  if (node.code.toLowerCase().includes(t) || node.name.toLowerCase().includes(t)) return true;
  return (node.children ?? []).some((c) => matches(c, t));
}

interface RowProps {
  node: AccountNodeDto;
  depth: number;
  search: string;
  expanded: Set<number>;
  toggle: (id: number) => void;
  onEdit: (a: AccountDto) => void;
  onDelete: (a: AccountDto) => void;
  onAddChild: (a: AccountDto) => void;
  canEdit: boolean;
  canCreate: boolean;
  canDelete: boolean;
}

function AccountRow({ node, depth, search, expanded, toggle, onEdit, onDelete, onAddChild, canEdit, canCreate, canDelete }: RowProps) {
  const kids = (node.children ?? []).filter((c) => matches(c, search));
  // A search match deep in the tree is useless if its ancestors stay shut.
  const isOpen = expanded.has(node.id) || (search.length > 0 && kids.length > 0);

  return (
    <>
      <div
        className={`group flex items-center gap-2 px-3 py-2 border-b border-fp-primary-wash dark:border-slate-800/60 hover:bg-fp-background dark:hover:bg-slate-800/50 transition ${
          node.isActive ? "" : "opacity-50"
        }`}
        style={{ paddingLeft: `${12 + depth * 18}px` }}
      >
        {node.isGroup ? (
          <button
            onClick={() => toggle(node.id)}
            aria-label={isOpen ? "Collapse" : "Expand"}
            className="p-0.5 rounded hover:bg-fp-primary-soft dark:hover:bg-slate-700 text-fp-text-secondary dark:text-slate-400 shrink-0"
          >
            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        ) : (
          <span className="w-5 shrink-0" />
        )}

        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ACCOUNT_TYPE_DOT[node.accountType]}`} />

        <span className="font-mono text-xs text-fp-text-secondary dark:text-slate-400 w-20 shrink-0">{node.code}</span>

        <span
          className={`truncate text-sm ${
            node.isGroup ? "font-semibold text-fp-text-primary dark:text-white" : "text-slate-700 dark:text-slate-300"
          }`}
        >
          {node.name}
        </span>

        {node.isSystem && (
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-fp-primary-soft dark:bg-slate-800 text-fp-primary-dark dark:text-teal-400 shrink-0">
            SYSTEM
          </span>
        )}
        {!node.isActive && (
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
            INACTIVE
          </span>
        )}

        <span className={`ml-auto text-[11px] font-medium shrink-0 hidden sm:inline ${ACCOUNT_TYPE_TONE[node.accountType]}`}>
          {node.accountType} · {node.nature}
        </span>

        <div className="flex items-center gap-0.5 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition">
          {canCreate && node.isGroup && (
            <button onClick={() => onAddChild(node)} title="Add under this group" className="p-1.5 rounded-lg text-fp-text-secondary hover:text-fp-primary hover:bg-fp-primary-soft dark:hover:bg-slate-700">
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
          {canEdit && (
            <button onClick={() => onEdit(node)} title="Edit" className="p-1.5 rounded-lg text-fp-text-secondary hover:text-fp-primary hover:bg-fp-primary-soft dark:hover:bg-slate-700">
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {canDelete && !node.isSystem && (
            <button onClick={() => onDelete(node)} title="Delete" className="p-1.5 rounded-lg text-fp-text-secondary hover:text-rose-600 hover:bg-rose-50 dark:bg-rose-950/30 dark:hover:bg-rose-500/10">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {isOpen &&
        kids.map((c) => (
          <AccountRow
            key={c.id}
            node={c}
            depth={depth + 1}
            search={search}
            expanded={expanded}
            toggle={toggle}
            onEdit={onEdit}
            onDelete={onDelete}
            onAddChild={onAddChild}
            canEdit={canEdit}
            canCreate={canCreate}
            canDelete={canDelete}
          />
        ))}
    </>
  );
}

function ChartOfAccountsContent() {
  const { hasPermission } = useNavigation();
  const canCreate = hasPermission("accounting.accounts.create");
  const canEdit = hasPermission("accounting.accounts.edit");
  const canDelete = hasPermission("accounting.accounts.delete");

  const [tree, setTree] = useState<AccountNodeDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AccountDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    parentId: "" as number | "",
    code: "",
    name: "",
    accountType: "" as AccountType | "",
    nature: "" as DrCr | "",
    isActive: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await accountingService.getAccountTree();
      setTree(data);
      // Top level open on first load: a wall of collapsed roots tells you nothing.
      setExpanded((prev) => (prev.size === 0 ? new Set(data.filter((n) => n.isGroup).map((n) => n.id)) : prev));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the chart of accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => flattenGroups(tree), [tree]);
  const visible = useMemo(() => tree.filter((n) => matches(n, search)), [tree, search]);

  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const openCreate = (parent?: AccountDto) => {
    setEditing(null);
    setForm({
      parentId: parent?.id ?? "",
      code: "",
      name: "",
      // Inheriting from the parent is what the server does when these are omitted;
      // prefilling makes that visible instead of surprising.
      accountType: parent?.accountType ?? "",
      nature: parent?.nature ?? "",
      isActive: true,
    });
    setShowForm(true);
  };

  const openEdit = (a: AccountDto) => {
    setEditing(a);
    setForm({
      parentId: a.parentId ?? "",
      code: a.code,
      name: a.name,
      accountType: a.accountType,
      nature: a.nature,
      isActive: a.isActive,
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.name.trim()) {
      await sweetAlert.error({ title: "Name required", message: "Give the account a name." });
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        // Only name and active flag are editable server-side: code and type anchor
        // existing postings, so they are deliberately immutable.
        await accountingService.updateAccount(editing.id, { name: form.name.trim(), isActive: form.isActive });
        toast.success("Account updated.");
      } else {
        await accountingService.createAccount({
          parentId: form.parentId === "" ? null : Number(form.parentId),
          code: form.code.trim() || null,
          name: form.name.trim(),
          accountType: form.accountType === "" ? null : form.accountType,
          nature: form.nature === "" ? null : form.nature,
        });
        toast.success("Account created.");
      }
      setShowForm(false);
      await load();
    } catch (e) {
      await sweetAlert.error({
        title: editing ? "Could not update the account" : "Could not create the account",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: AccountDto) => {
    const ok = await sweetAlert.confirm({
      title: `Delete ${a.code} · ${a.name}?`,
      message: "An account that carries postings cannot be deleted — deactivate it instead.",
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await accountingService.deleteAccount(a.id);
      toast.success("Account deleted.");
      await load();
    } catch (e) {
      await sweetAlert.error({
        title: "Could not delete the account",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
            <FolderTree className="w-5 h-5 text-fp-primary" />
            Chart of Accounts
          </h1>
          <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
            The ledger structure every voucher posts into.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {canCreate && (
            <button
              onClick={() => openCreate()}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              New account
            </button>
          )}
        </div>
      </header>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fp-text-muted" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code or name"
          className="w-full sm:w-80 h-9 pl-9 pr-3 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
        />
      </div>

      <div className="rounded-2xl border border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            {loading ? (
              <div className="p-10 flex items-center justify-center gap-2 text-sm text-fp-text-secondary dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading the chart…
              </div>
            ) : visible.length === 0 ? (
              <div className="p-10 text-center">
                <FolderTree className="w-7 h-7 mx-auto text-fp-text-muted" />
                <p className="mt-3 text-sm font-semibold text-fp-text-primary dark:text-white">
                  {search ? "Nothing matches that search" : "No accounts yet"}
                </p>
                <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-1">
                  {search ? "Try a different code or name." : "Create the first group to start the chart."}
                </p>
              </div>
            ) : (
              visible.map((n) => (
                <AccountRow
                  key={n.id}
                  node={n}
                  depth={0}
                  search={search}
                  expanded={expanded}
                  toggle={toggle}
                  onEdit={openEdit}
                  onDelete={remove}
                  onAddChild={openCreate}
                  canEdit={canEdit}
                  canCreate={canCreate}
                  canDelete={canDelete}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-fp-border-light dark:border-slate-800">
              <h2 className="font-bold text-fp-text-primary dark:text-white">
                {editing ? "Edit account" : "New account"}
              </h2>
              <button onClick={() => setShowForm(false)} className="p-1 rounded-lg text-fp-text-secondary hover:bg-fp-background dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {editing && (
                <p className="text-xs text-fp-text-secondary dark:text-slate-400 bg-fp-background dark:bg-slate-800/60 rounded-lg p-3">
                  Code, type and nature are fixed once an account exists — existing postings depend on them.
                  To retire an account, switch it to inactive.
                </p>
              )}

              {!editing && (
                <CustomSelect
                  label="Parent group"
                  value={form.parentId}
                  onChange={(v) => {
                    const pid = v === "" ? "" : Number(v);
                    const parent = groups.find((g) => g.node.id === pid)?.node;
                    setForm((f) => ({
                      ...f,
                      parentId: pid,
                      accountType: parent?.accountType ?? f.accountType,
                      nature: parent?.nature ?? f.nature,
                    }));
                  }}
                  searchable
                  placeholder="None — a new top-level group"
                  options={[
                    { value: "", label: "None — a new top-level group" },
                    ...groups.map((g) => ({
                      value: g.node.id,
                      label: `${"\u00A0\u00A0".repeat(g.depth)}${g.node.code} · ${g.node.name}`,
                      description: g.node.accountType,
                    })),
                  ]}
                />
              )}

              <div>
                <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1.5">Name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Diesel Expenses"
                  className="w-full h-10 px-3 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
                />
              </div>

              {!editing && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-fp-text-secondary dark:text-slate-400 mb-1.5">
                      Code <span className="font-normal">(leave blank to number it automatically)</span>
                    </label>
                    <input
                      value={form.code}
                      onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                      placeholder="Auto"
                      className="w-full h-10 px-3 rounded-xl bg-fp-background dark:bg-slate-800/80 border border-fp-border-light dark:border-slate-800 text-sm font-mono text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/30"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <CustomSelect
                      label="Type"
                      value={form.accountType}
                      onChange={(v) => setForm((f) => ({ ...f, accountType: v as AccountType }))}
                      placeholder="Inherit"
                      options={[{ value: "", label: "Inherit from parent" }, ...ACCOUNT_TYPES.map((t) => ({ value: t, label: t }))]}
                    />
                    <CustomSelect
                      label="Nature"
                      value={form.nature}
                      onChange={(v) => setForm((f) => ({ ...f, nature: v as DrCr }))}
                      placeholder="Inherit"
                      options={[
                        { value: "", label: "Inherit from parent" },
                        { value: "DR", label: "Debit" },
                        { value: "CR", label: "Credit" },
                      ]}
                    />
                  </div>
                </>
              )}

              {editing && (
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded accent-fp-primary"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-300">Active</span>
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-fp-border-light dark:border-slate-800">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 h-9 rounded-xl border border-fp-border-light dark:border-slate-800 text-xs font-semibold text-fp-text-secondary dark:text-slate-300 hover:bg-fp-background dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-semibold disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editing ? "Save changes" : "Create account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChartOfAccountsPage() {
  return (
    <PagePermissionGuard permission="accounting.accounts.view" moduleName="Chart of Accounts">
      <ChartOfAccountsContent />
    </PagePermissionGuard>
  );
}
