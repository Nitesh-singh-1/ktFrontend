"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Building2,
  Sun,
  Moon,
  Monitor,
  Settings,
  SlidersHorizontal,
  LogOut,
  Check,
  UserCircle,
  ChevronDown,
  Menu,
} from "lucide-react";
import { authService } from "../../../../services/authService";
import { configService, TenantSubscription } from "../../../../services/configService";
import { useTenantConfig } from "@/context/TenantConfigContext";
import { useAppTheme } from "@/context/ThemeContext";

export default function Navbar({ onMenuClick }: { onMenuClick?: () => void } = {}) {
  const [user, setUser] = useState<{ fullName?: string; username?: string; role?: string } | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(false);
  const [planTier, setPlanTier] = useState<string | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);

  const userMenuRef = useRef<HTMLDivElement>(null);

  const { palette, setPalette, mode, setMode, isDark, toggleMode, availablePalettes } = useAppTheme();
  const { config } = useTenantConfig();

  const role = (user?.role || "").toUpperCase();
  const isSuperUser = ["SUPER_USER", "ADMIN", "TENANTADMIN", "TENANT_OWNER", "SUPERADMIN"].includes(role);

  useEffect(() => {
    setIsPlatformAdmin(authService.isPlatformAdminSync());
    const currentUser = authService.getUser();
    setUser(currentUser);
    setOrgName(authService.getOrganizationName());

    const r = (currentUser?.role || "").toUpperCase();
    if (["SUPER_USER", "ADMIN", "TENANTADMIN", "TENANT_OWNER", "SUPERADMIN"].includes(r)) {
      configService.getSubscription().then((sub: TenantSubscription) => {
        if (sub?.planTier) setPlanTier(sub.planTier);
      }).catch(() => {});
    }

    authService.getMyProfile()
      .then((p) => setIsPlatformAdmin(!!p.isPlatformAdmin))
      .catch(() => { /* keep cached value — a failed /me must not strip menu items */ });

    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    authService.logout();
    window.location.href = "/login/";
  };

  const companyTitle = config?.general?.companyName || orgName || "Dashboard";

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
      {/* Left: active organization + plan */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {/* Mobile hamburger — opens the nav drawer */}
        <button
          onClick={onMenuClick}
          className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-fp-primary-soft dark:bg-slate-800 dark:hover:bg-slate-700 text-fp-primary-dark dark:text-teal-300 border border-fp-border dark:border-slate-700 transition cursor-pointer shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="w-8 h-8 rounded-lg bg-fp-primary-soft dark:bg-slate-800 border border-fp-border dark:border-slate-700 flex items-center justify-center text-fp-primary shrink-0">
          <Building2 className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-sm font-bold text-fp-text-primary dark:text-white leading-tight truncate" title={companyTitle}>
            {companyTitle}
          </h1>
          {planTier && (
            <span className="text-[10px] uppercase font-bold tracking-wider text-fp-primary-dark dark:text-teal-400">
              {planTier} plan
            </span>
          )}
        </div>
      </div>

      {/* Right: minimal actions */}
      <div className="flex items-center gap-2">
        {/* Dark / light toggle */}
        <button
          type="button"
          onClick={toggleMode}
          className="flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-fp-primary-soft dark:bg-slate-800 dark:hover:bg-slate-700 text-fp-primary-dark dark:text-sky-300 border border-fp-border dark:border-slate-700 transition cursor-pointer"
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-fp-primary" />}
        </button>

        {/* User menu — holds profile, settings, platform tools, theme, sign out */}
        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 p-1 pl-2 rounded-xl hover:bg-fp-primary-soft dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <div className="text-right hidden md:block">
              <p className="text-xs font-bold text-fp-text-primary dark:text-slate-200 leading-tight">
                {user?.fullName || user?.username || "User"}
              </p>
              <p className="text-[10px] text-fp-primary dark:text-teal-400 font-medium capitalize">
                {user?.role || "User"}
              </p>
            </div>
            <div className="w-9 h-9 bg-fp-primary text-white rounded-xl flex items-center justify-center font-bold text-xs shrink-0">
              {user?.fullName ? user.fullName.charAt(0).toUpperCase() : "U"}
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-fp-text-muted transition-transform ${isUserMenuOpen ? "rotate-180" : ""}`} />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-fp-border-light dark:border-slate-800">
                <p className="text-xs font-bold text-fp-text-primary dark:text-white truncate">
                  {user?.fullName || user?.username || "User"}
                </p>
                <p className="text-[11px] text-fp-text-secondary capitalize">{user?.role || "User"}</p>
              </div>

              <div className="py-1 space-y-0.5">
                <MenuLink href="/profile" onClick={() => setIsUserMenuOpen(false)} icon={<UserCircle className="w-3.5 h-3.5 text-fp-primary" />} label="My Profile" />
                {isSuperUser && (
                  <MenuLink
                    href="/settings"
                    onClick={() => setIsUserMenuOpen(false)}
                    icon={<Settings className="w-3.5 h-3.5 text-fp-primary" />}
                    label={isPlatformAdmin ? "SaaS Configuration" : "Organization Settings"}
                  />
                )}
                {isPlatformAdmin && (
                  <>
                    <MenuLink href="/clients" onClick={() => setIsUserMenuOpen(false)} icon={<SlidersHorizontal className="w-3.5 h-3.5 text-fp-primary" />} label="Multi-Client Manager" />
                    <MenuLink href="/menu-catalog" onClick={() => setIsUserMenuOpen(false)} icon={<Menu className="w-3.5 h-3.5 text-fp-primary" />} label="Menu & Access Catalog" />
                  </>
                )}
              </div>

              {/* Appearance */}
              <div className="pt-2 mt-1 border-t border-fp-border-light dark:border-slate-800">
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-fp-text-muted">Appearance</p>

                {/* Mode and palette are set separately, so any pairing is reachable. */}
                <div className="px-2 pb-2">
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-fp-background dark:bg-slate-800">
                    {([
                      { id: "light", label: "Light", Icon: Sun },
                      { id: "dark", label: "Dark", Icon: Moon },
                      { id: "system", label: "Auto", Icon: Monitor },
                    ] as const).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setMode(id)}
                        aria-pressed={mode === id}
                        title={id === "system" ? "Follow the device setting" : `Always ${label.toLowerCase()}`}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                          mode === id
                            ? "bg-fp-surface dark:bg-slate-700 text-fp-primary-dark dark:text-sky-300 shadow-2xs"
                            : "text-fp-text-secondary hover:text-fp-text-primary"
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="px-2 grid grid-cols-1 gap-0.5">
                  {availablePalettes.map((t) => {
                    const selected = palette === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPalette(t.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                          selected ? "bg-fp-primary-soft text-fp-primary-dark font-semibold" : "text-fp-text-secondary hover:bg-fp-primary-wash dark:hover:bg-slate-800"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: t.primaryColor }} />
                          {t.name}
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 text-fp-primary" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1 mt-1 border-t border-fp-border-light dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-fp-error hover:bg-red-50 dark:bg-red-950/30 dark:hover:bg-red-950/30 transition text-left cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-fp-error" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function MenuLink({ href, onClick, icon, label }: { href: string; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-fp-text-primary dark:text-slate-300 hover:bg-fp-primary-soft dark:hover:bg-slate-800 hover:text-fp-primary-dark"
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
