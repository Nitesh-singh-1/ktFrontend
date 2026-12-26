"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  Check,
  Clock,
} from "lucide-react";
import { authService } from "../../../../services/authService";
import BrandLogo from "@/app/components/ui/BrandLogo";
import LogisticsIllustration from "./components/LogisticsIllustration";

const LoginPage = () => {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  // TASK-039: when the 401 interceptor or heartbeat kicks the user out, we land
  // here with ?reason=session_expired. Surface a soft, dismissible banner above
  // the form so the user understands why.
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reason = new URLSearchParams(window.location.search).get("reason");
    if (reason === "session_expired") setSessionExpired(true);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && authService.isAuthenticated()) {
      const params = new URLSearchParams(window.location.search);
      const redirectUrl = params.get("redirect");
      if (redirectUrl && redirectUrl.startsWith("/")) {
        window.location.href = redirectUrl.endsWith("/") ? redirectUrl : `${redirectUrl}/`;
      } else {
        window.location.href = "/dashboard/";
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    try {
      setLoading(true);
      const res = await authService.login({ username: username.trim(), password });

      if (res.success) {
        localStorage.setItem("isLoggedIn", "true");
        const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
        const redirectUrl = params?.get("redirect");
        if (redirectUrl && redirectUrl.startsWith("/")) {
          window.location.href = redirectUrl.endsWith("/") ? redirectUrl : `${redirectUrl}/`;
        } else {
          window.location.href = "/dashboard/";
        }
      } else {
        setError(res.message || "Invalid credentials. Please check your username and password.");
      }
    } catch (err: any) {
      console.error("Login error:", err);
      setError(
        err?.message || "Failed to connect to the authentication server. Please check your network connection."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[100svh] lg:h-screen lg:min-h-0 w-full flex flex-col lg:flex-row bg-fp-surface text-fp-text-primary font-sans box-border lg:overflow-hidden selection:bg-fp-primary selection:text-white dark:text-white">
      {/* =========================================================================
          LEFT SECTION: Clean Logistics Authentication Console (50% on Desktop)
          ========================================================================= */}
      <section className="w-full lg:w-1/2 lg:h-full px-5 py-6 sm:px-10 sm:py-8 lg:p-12 xl:p-16 flex flex-col justify-between gap-6 box-border bg-fp-surface lg:overflow-y-auto">
        <div className="w-full max-w-md mx-auto my-auto py-1 sm:py-2">
          {/* Brand Logo Header */}
          <div className="flex items-center justify-between mb-4 sm:mb-8">
            <BrandLogo
              size="md"
              variant="auto"
              accent="teal"
              name="FleetPulse"
              tagline="Enterprise Cloud TMS"
            />
            <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-fp-background border border-fp-border text-[11px] font-semibold text-fp-text-secondary dark:bg-slate-800 dark:border-slate-700">
              Logistics OS
            </span>
          </div>

          {/* Heading & Subtitle */}
          <div className="mb-4 sm:mb-6">
            <h1 className="text-xl sm:text-3xl font-bold text-fp-text-primary tracking-tight leading-snug dark:text-white">
              Welcome Back
            </h1>
            <p className="text-xs sm:text-sm text-fp-text-secondary mt-1 font-normal leading-relaxed">
              Sign in to manage your transportation operations.
            </p>
          </div>

          {/* TASK-039 session-expired banner — amber, soft, dismissible */}
          {sessionExpired && (
            <div
              role="status"
              className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900/60"
            >
              <Clock className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="flex-1 text-xs sm:text-sm leading-relaxed">
                <span className="font-semibold">Your session expired.</span>{" "}
                Please sign in again to continue.
              </div>
              <button
                type="button"
                aria-label="Dismiss session expired notice"
                onClick={() => setSessionExpired(false)}
                className="text-amber-600 hover:text-amber-800 text-xs font-bold px-1 cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
            {/* Username / Work Email Field */}
            <div>
              <label
                htmlFor="login-username"
                className="block text-[11px] font-bold uppercase tracking-wider text-fp-text-primary mb-1 dark:text-white"
              >
                Username / Work Email
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-fp-text-muted">
                  <User className="h-4 w-4" />
                </div>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  required
                  placeholder="e.g. admin or dispatch@company.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-3.5 py-2.5 sm:py-3 bg-fp-surface border border-fp-border rounded-xl text-sm font-medium text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-1 focus:ring-fp-primary/30 focus:border-fp-primary transition-all dark:text-white dark:border-slate-700"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="login-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-fp-text-primary dark:text-white"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-fp-primary hover:text-fp-primary-dark hover:underline transition-colors"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-fp-text-muted">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-10 py-2.5 sm:py-3 bg-fp-surface border border-fp-border rounded-xl text-sm font-medium text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-1 focus:ring-fp-primary/30 focus:border-fp-primary transition-all dark:text-white dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-fp-text-muted hover:text-fp-text-primary focus:outline-none cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60"
              >
                <AlertCircle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                <div className="leading-snug">{error}</div>
              </div>
            )}

            {/* Remember Me Checkbox */}
            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none group">
                <div className="relative flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-4 h-4 rounded border border-fp-border bg-fp-surface peer-checked:bg-fp-primary peer-checked:border-fp-primary peer-focus:ring-2 peer-focus:ring-fp-primary/20 transition-all flex items-center justify-center dark:border-slate-700">
                    {rememberMe && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400 group-hover:text-fp-text-primary transition-colors">
                  Remember session on this device
                </span>
              </label>
            </div>

            {/* Primary Submit Button (Solid Flat #3a8890) */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 sm:py-3 px-5 bg-fp-primary hover:bg-fp-primary-dark active:bg-fp-primary-dark text-white font-bold rounded-xl text-sm transition-all duration-150 flex items-center justify-center gap-2 shadow-xs hover:shadow disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                  <span>Authenticating Workspace...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Operations</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Entry point for a prospect with no account yet: pick a plan, then sign up and pay. */}
          <p className="mt-5 pt-4 border-t border-fp-border dark:border-slate-700 text-center text-xs text-fp-text-secondary dark:text-slate-400">
            New here?{" "}
            <Link href="/pricing" className="font-semibold text-fp-primary hover:underline">
              View plans &amp; create your organization
            </Link>
          </p>
        </div>

        {/* Footer Security & Legal Links */}
        <footer className="w-full max-w-md mx-auto mt-4 pt-3 sm:mt-6 sm:pt-4 border-t border-fp-border flex flex-col items-center gap-2 sm:flex-row sm:justify-between text-[11px] text-fp-text-secondary shrink-0 dark:border-slate-700">
          <div className="flex items-center gap-1.5 font-medium text-fp-text-secondary">
            <ShieldCheck className="w-3.5 h-3.5 text-fp-primary shrink-0" />
            <span>256-Bit SSL Workspace</span>
          </div>

          <div className="flex items-center gap-2.5 justify-center whitespace-nowrap">
            <Link href="/terms" className="hover:text-fp-text-primary transition">
              Terms
            </Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-fp-text-primary transition">
              Privacy
            </Link>
            <span>•</span>
            <Link href="/refund" className="hover:text-fp-text-primary transition">
              Refunds
            </Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-fp-text-primary transition">
              Contact
            </Link>
          </div>
        </footer>
      </section>

      {/* =========================================================================
          RIGHT SECTION: Full-Height Solid Muted Teal (#3a8890) Visual Panel (50%)
          ========================================================================= */}
      <section className="w-full lg:w-1/2 h-full lg:min-h-full bg-fp-primary p-6 sm:p-10 lg:p-12 xl:p-16 relative hidden lg:flex flex-col justify-between overflow-hidden text-white box-border">
        <LogisticsIllustration />
      </section>
    </main>
  );
};

export default LoginPage;