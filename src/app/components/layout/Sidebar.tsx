"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { sidebarItems, SidebarItem } from "@/app/config/sidebar";
import { authService } from "../../../../services/authService";
import { useTenantConfig } from "@/context/TenantConfigContext";
import { useNavigation } from "@/context/NavigationContext";
import { DynamicMenuItem } from "../../../../services/navigationService";
import {
  HomeIcon,
  PackageIcon,
  FileTextIcon,
  BarChartIcon,
  CogIcon,
  LogOutIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  SettingsIcon,
  LockIcon,
  InfoIcon,
  TruckIcon,
} from "@/app/components/ui/Icons";

const iconMap: { [key: string]: React.FC<{ className?: string; size?: number }> } = {
  home: HomeIcon,
  package: PackageIcon,
  truck: TruckIcon,
  fileText: FileTextIcon,
  barChart: BarChartIcon,
  cog: CogIcon,
  settings: SettingsIcon,
  lock: LockIcon,
  info: InfoIcon,
  list: FileTextIcon,
  plusCircle: PackageIcon,
};

const getIcon = (iconName?: string) => {
  if (!iconName) return <FileTextIcon className="w-4 h-4" />;
  const IconComponent = iconMap[iconName] || FileTextIcon;
  return <IconComponent className="w-4 h-4" />;
};

export default function Sidebar({
  isOpen,
  setIsOpen,
  mobileOpen = false,
  setMobileOpen,
}: {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
  mobileOpen?: boolean;
  setMobileOpen?: (val: boolean) => void;
}) {
  const pathname = usePathname();
  // Labels/expanded content show when the desktop rail is expanded OR the mobile drawer is open.
  const expanded = isOpen || mobileOpen;
  const closeMobile = () => setMobileOpen?.(false);
  const [openMenu, setOpenMenu] = useState<string | null>("consignments");
  const [user, setUser] = useState<{ fullName?: string; username?: string; role?: string } | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  // Default to false on initial SSR/client hydration to prevent hydration mismatch;
  // immediately updated in useEffect from authService / cached profile.
  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(false);

  useEffect(() => {
    setIsPlatformAdmin(authService.isPlatformAdminSync());
    setUser(authService.getUser());
    setOrgName(authService.getOrganizationName());
    authService.getMyProfile()
      .then((p) => setIsPlatformAdmin(!!p.isPlatformAdmin))
      .catch(() => { /* keep cached value */ });
  }, []);

  // Auto-expand menu containing the active page
  useEffect(() => {
    if (!pathname) return;
    for (const item of sidebarItems) {
      if (item.children?.some((c) => c.path === pathname || (c.path && c.path !== "/" && pathname.startsWith(c.path)))) {
        setOpenMenu(item.id || item.title);
        break;
      }
    }
  }, [pathname]);

  let companyName = orgName || "K-Transport";
  let dynamicMenu: (DynamicMenuItem | SidebarItem)[] = [];
  // Permissive fallback when Sidebar is rendered outside a NavigationProvider
  // (tests / storybook). Matches pre-TASK-039 behaviour so the sidebar still renders.
  let hasPermission: (key?: string) => boolean = () => true;
  let navIsLoading = false;
  let navHasError = false;

  try {
    const configCtx = useTenantConfig();
    if (configCtx?.companyName) {
      companyName = configCtx.companyName;
    }
  } catch {
    // Context fallback
  }

  try {
    const navCtx = useNavigation();
    if (navCtx?.menu && navCtx.menu.length > 0) {
      dynamicMenu = navCtx.menu;
    }
    if (navCtx?.hasPermission) {
      hasPermission = navCtx.hasPermission;
    }
    navIsLoading = !!navCtx?.isLoading;
    navHasError = !!navCtx?.error;
  } catch {
    // Context fallback
  }

  // TASK-045: fallback mode activates when the API-driven menu is empty, loading
  // has settled, and the context flagged an error. We render the trimmed static
  // `sidebarItems` plus an amber "Menu offline" banner.
  const isFallbackMode = !navIsLoading && dynamicMenu.length === 0 && navHasError;

  // Menu items reserved for the platform operator; hidden from tenant admins/users.
  const PLATFORM_ONLY_IDS = new Set(["clients", "system.tenants", "system.clients", "menu_catalog", "menu-catalog", "system.menu_catalog"]);
  // Items that shouldn't appear in the authenticated nav at all:
  // - system.forgot_password: a pre-auth flow, meaningless once signed in.
  // - system.onboard: points to the public /onboard signup, which redirects authenticated users away.
  //   The platform operator onboards clients from the Multi-Client Manager (/clients) instead.
  const HIDDEN_IDS = new Set(["system.forgot_password", "system.onboard"]);

  // TASK-053: trust the API menu. `trustContent` = these items came from the backend DYNAMIC
  // menu (GET /api/navigation/menu), which is now AUTHORITATIVE — visibility is a structural
  // join on menu_items.module_id ∈ enabled tenant_modules (per menu.md §5.4 / TASK-053 backend),
  // further gated per sub-user by role_permissions ∩ user_permission_overrides. The API emits
  // only rows the user may see, so we do NOT re-filter them client-side through hasPermission:
  // that second filter was the long-standing cause of "a provisioned module is missing from the
  // sidebar" — any skew between a menu row's permission_key and the SEPARATELY-fetched
  // /navigation/permissions list silently dropped valid items. The only client-side trims we
  // still apply to the dynamic menu are ROLE-based (not permission-based): PLATFORM_ONLY_IDS and
  // HIDDEN_IDS, plus hiding a parent group once it has zero children. hasPermission now gates
  // ONLY the STATIC fallback menu (sidebarItems), rendered when the API is unreachable.
  // Page-level access is still enforced by PagePermissionGuard, so trusting the API menu removes
  // no real guard.
  const filterMenu = (items: any[], trustContent: boolean): any[] =>
    (items || [])
      .filter((it) => !HIDDEN_IDS.has(it.id))
      .filter((it) => isPlatformAdmin || !PLATFORM_ONLY_IDS.has(it.id))
      .map((it) => {
        const title =
          it.id === "system.settings"
            ? (isPlatformAdmin ? "SaaS Configuration" : "Organization Settings")
            : it.title;
        const filteredChildren = it.children && it.children.length > 0 ? filterMenu(it.children, trustContent) : undefined;
        return { ...it, title, children: filteredChildren };
      })
      // Keep item if:
      // 1. It has filtered children remaining (parent group with visible items)
      // 2. It is a navigable leaf — trusted (dynamic menu) or permission-satisfied (static fallback)
      .filter((it) => {
        if (it.children && it.children.length > 0) {
          return true;
        }
        if (!it.path && (!it.children || it.children.length === 0)) {
          return false;
        }
        if (trustContent) {
          return true;
        }
        return !it.permissionKey || hasPermission(it.permissionKey);
      });

  // Render the backend dynamic menu as authoritative (trustContent = true). Fall back to the
  // trimmed static sidebar items only when the API-driven menu is empty AND the context
  // reported an error (TASK-045); that static list IS gated client-side by hasPermission.
  const displayItems =
    dynamicMenu.length > 0
      ? filterMenu(dynamicMenu, true)
      : isFallbackMode
      ? filterMenu(sidebarItems, false)
      : [];

  const handleLogout = () => {
    authService.logout();
    window.location.href = "/login/";
  };

  return (
    <aside
      className={`fixed top-0 left-0 h-screen bg-white dark:bg-slate-900 text-fp-text-secondary dark:text-slate-300
      transition-all duration-300 z-40 border-r border-fp-border-light dark:border-slate-800 flex flex-col shadow-xs
      w-64 ${isOpen ? "md:w-64" : "md:w-20"}
      ${mobileOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}
    >
      {/* Collapse Toggle Button (desktop only) */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="hidden md:block absolute -right-3 top-6 bg-fp-surface hover:bg-fp-primary-soft text-fp-text-secondary hover:text-fp-primary-dark p-1.5 rounded-full shadow-sm transition-transform duration-200 z-50 border border-fp-border cursor-pointer"
        title={isOpen ? "Collapse sidebar" : "Expand sidebar"}
      >
        {isOpen ? (
          <ChevronLeftIcon className="w-3.5 h-3.5" />
        ) : (
          <ChevronRightIcon className="w-3.5 h-3.5" />
        )}
      </button>

      {/* Brand Header */}
      <div className="h-16 px-5 border-b border-fp-border-light dark:border-slate-800 flex items-center gap-3 bg-white dark:bg-slate-900">
        <div className="w-9 h-9 rounded-xl bg-fp-primary flex items-center justify-center text-white font-bold text-xs shadow-xs shrink-0">
          <TruckIcon className="w-4 h-4 text-white" />
        </div>
        {expanded && (
          <div className="overflow-hidden">
            <h1 className="font-bold text-sm tracking-tight text-fp-text-primary dark:text-white truncate" title={companyName || "FleetPulse TMS"}>
              {companyName || "FleetPulse TMS"}
            </h1>
            <p className="text-[11px] font-medium text-fp-primary dark:text-teal-400 truncate">
              {orgName || "Enterprise Logistics Cloud"}
            </p>
          </div>
        )}
      </div>

      {/* TASK-045: Fallback banner when the API-driven menu is unavailable. */}
      {isFallbackMode && expanded && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 px-3 py-2 text-xs font-medium">
          Menu offline —{" "}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="underline hover:no-underline cursor-pointer"
          >
            refresh
          </button>{" "}
          to reconnect
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1 scrollbar-thin scrollbar-thumb-slate-200">
        {displayItems.map((item) => {
          // Simple single link
          if (!item.children || item.children.length === 0) {
            const isActive = pathname === item.path;
            return (
              <Link
                key={item.id || item.title}
                href={item.path || "#"}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition-all duration-150 group ${
                  isActive
                    ? "bg-fp-primary-soft text-fp-primary-dark font-semibold border-l-3 border-fp-primary"
                    : "text-fp-text-secondary hover:text-fp-text-primary hover:bg-fp-primary-wash dark:hover:bg-slate-800/60 font-medium"
                }`}
                title={!expanded ? item.title : undefined}
                onClick={closeMobile}
              >
                <div className={`shrink-0 ${isActive ? "text-fp-primary" : "text-fp-text-secondary group-hover:text-fp-text-primary"}`}>
                  {getIcon(item.icon)}
                </div>
                {expanded && (
                  <div className="flex items-center justify-between w-full overflow-hidden">
                    <span className="truncate">{item.title}</span>
                    {item.badge && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-fp-primary-soft text-fp-primary-dark">
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </Link>
            );
          }

          // Dropdown menu
          const isDropdownOpen = openMenu === (item.id || item.title);
          const hasActiveChild = item.children.some((c: any) => pathname === c.path);

          return (
            <div key={item.id || item.title} className="space-y-0.5">
              <button
                type="button"
                onClick={() => setOpenMenu(isDropdownOpen ? null : (item.id || item.title))}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-all duration-150 group cursor-pointer ${
                  hasActiveChild
                    ? "text-fp-primary-dark bg-fp-primary-soft/60 font-semibold"
                    : "text-fp-text-secondary hover:text-fp-text-primary hover:bg-fp-primary-wash dark:hover:bg-slate-800/50 font-medium"
                }`}
                title={!expanded ? item.title : undefined}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`shrink-0 ${hasActiveChild ? "text-fp-primary" : "text-fp-text-secondary group-hover:text-fp-text-primary"}`}>
                    {getIcon(item.icon)}
                  </div>
                  {expanded && <span className="truncate">{item.title}</span>}
                </div>
                {expanded && (
                  <div className="flex items-center gap-2">
                    {item.badge && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-fp-primary-soft text-fp-primary-dark">
                        {item.badge}
                      </span>
                    )}
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 text-fp-text-muted group-hover:text-fp-text-secondary transition-transform duration-200 ${
                        isDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                )}
              </button>

              {/* Sub-items */}
              {expanded && isDropdownOpen && (
                <div className="ml-5 pl-3 border-l border-fp-border-light dark:border-slate-800 space-y-0.5 py-1">
                  {item.children.map((child: any) => {
                    const isChildActive = pathname === child.path;
                    return (
                      <Link
                        key={child.id || child.title}
                        href={child.path || "#"}
                        onClick={closeMobile}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-all duration-150 ${
                          isChildActive
                            ? "bg-fp-primary-soft text-fp-primary-dark font-semibold border-l-2 border-fp-primary"
                            : "text-fp-text-secondary hover:text-fp-text-primary hover:bg-fp-primary-wash dark:hover:bg-slate-800/60 font-medium"
                        }`}
                      >
                        <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isChildActive ? "bg-fp-primary" : "bg-fp-text-muted"}`} />
                        <span className="truncate">{child.title}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* User Profile & Logout Bottom Bar */}
      <div className="p-3 border-t border-fp-border-light dark:border-slate-800 bg-fp-background dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-fp-primary-soft border border-fp-border flex items-center justify-center text-fp-primary-dark font-bold text-xs shrink-0">
              {user?.fullName ? user.fullName.charAt(0).toUpperCase() : "U"}
            </div>
            {expanded && (
              <div className="overflow-hidden">
                <div className="text-xs font-bold text-fp-text-primary dark:text-white truncate">
                  {user?.fullName || user?.username || "Admin"}
                </div>
                <div className="text-[10px] text-fp-text-secondary truncate">
                  {user?.role || "Fleet Manager"}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="p-1.5 text-fp-text-muted hover:text-fp-error hover:bg-fp-surface rounded-lg transition cursor-pointer"
            title="Sign Out"
          >
            <LogOutIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}