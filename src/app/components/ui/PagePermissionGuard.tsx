"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useNavigation } from "@/context/NavigationContext";
import { authService } from "../../../../services/authService";
import { Lock, Shield } from "lucide-react";

interface PagePermissionGuardProps {
  permission: string;
  moduleName?: string;
  // When true, access is restricted to the PLATFORM operator only (e.g. client onboarding / multi-tenant
  // management), regardless of feature permissions. A tenant admin must never pass.
  platformOnly?: boolean;
  children: React.ReactNode;
}

export const PagePermissionGuard: React.FC<PagePermissionGuardProps> = ({
  permission,
  moduleName,
  platformOnly = false,
  children,
}) => {
  const { hasPermission, isLoading } = useNavigation();
  const [isSuperUser, setIsSuperUser] = useState(false);
  // Hydrate synchronously from the cached user (set on login/refresh). Only override
  // on a definitive /me success — a failed /me must not block the actual platform
  // operator from their gated pages (Multi-Client Manager etc.).
  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(() => authService.isPlatformAdminSync());
  // Separately track whether /me has resolved so we can show the spinner briefly on
  // pages that gate on platformOnly and the cached user says NO — the fresh /me might
  // still say yes (e.g. right after a role change).
  const [profileResolved, setProfileResolved] = useState<boolean>(() =>
    // If the cache already says platform-admin, we don't need /me before rendering.
    platformOnly ? authService.isPlatformAdminSync() : true,
  );

  useEffect(() => {
    try {
      const stored = localStorage.getItem("user");
      if (stored) {
        const u = JSON.parse(stored);
        const r = (u.role || "").toUpperCase();
        setIsSuperUser(r === "SUPER_USER" || r === "ADMIN" || r === "TENANTADMIN" || r === "SUPERADMIN" || r === "TENANT_OWNER");
      }
    } catch {}

    if (platformOnly) {
      authService
        .getMyProfile()
        .then((p) => {
          setIsPlatformAdmin(!!p.isPlatformAdmin);
          setProfileResolved(true);
        })
        .catch(() => {
          // Keep the sync-cached value; don't demote the platform operator on a hiccup.
          setProfileResolved(true);
        });
    }
  }, [platformOnly]);

  if (isLoading || (platformOnly && !profileResolved)) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-8 h-8 border-3 border-fp-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isAllowed = platformOnly ? isPlatformAdmin : hasPermission(permission);

  if (!isAllowed) {
    return (
      <div className="max-w-2xl mx-auto my-8 sm:my-12 p-5 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-800 shadow-xs text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-fp-primary-soft dark:bg-slate-800 border border-fp-border dark:border-slate-700 flex items-center justify-center text-fp-primary">
          <Lock className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-bold uppercase">
            <Shield className="w-3.5 h-3.5" />
            <span>Access Restricted</span>
          </div>
          <h2 className="text-xl font-bold text-fp-text-primary dark:text-white">
            {moduleName ? `${moduleName} not available` : "Module not available"}
          </h2>
          <p className="text-xs sm:text-sm text-fp-text-secondary dark:text-slate-400 max-w-md mx-auto">
            Your current plan or role doesn&apos;t include this module. Ask your admin to grant access, or upgrade your plan.
          </p>
          {isSuperUser && (
            <p className="text-[11px] text-fp-text-muted dark:text-slate-500 max-w-md mx-auto">
              Permission key:{" "}
              <code className="text-fp-primary-dark font-mono bg-fp-primary-soft dark:bg-slate-800 px-1.5 py-0.5 rounded">{permission}</code>
            </p>
          )}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <Link href="/dashboard" className="btn-secondary !h-auto !min-h-10 py-2">
            Dashboard
          </Link>
          {isSuperUser && (
            <Link href="/settings" className="btn-primary !h-auto !min-h-10 py-2">
              Manage Access
            </Link>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default PagePermissionGuard;
