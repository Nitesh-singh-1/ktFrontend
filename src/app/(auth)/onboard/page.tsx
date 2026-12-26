"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Building2, Zap, Eye, EyeOff, User, Lock, ArrowRight, AlertCircle, CheckCircle2, Tag } from "lucide-react";
import { tenantService } from "services/tenantService";
import { authService } from "services/authService";
import { TenantOnboardingRequest } from "@/types/shipment";
import BrandLogo from "@/app/components/ui/BrandLogo";
import { sanitizeMobile, validateMobile, validateEmail, firstError } from "@/utils/validation";
import { useUsernameAvailability } from "@/utils/useUsernameAvailability";

function OnboardForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Plan chosen on the public pricing page (/pricing?plan=Professional). Carried through signup so
  // the new tenant lands on its plan, then straight into the payment step. Absent ⇒ the backend
  // applies its own default and we send the customer to the dashboard as before.
  const chosenPlan = (searchParams.get("plan") || "").trim();
  // Carried through from /pricing so someone who came for the annual rate isn't silently
  // handed a monthly checkout two screens later.
  const chosenCycle = (searchParams.get("cycle") || "").trim();

  // Public self-signup is for logged-out prospects only. A signed-in user already belongs to an org
  // and must not create another one here; platform operators onboard clients from the in-app console.
  useEffect(() => {
    if (authService.isAuthenticated()) {
      router.replace("/dashboard");
    }
  }, [router]);

  const [formData, setFormData] = useState<TenantOnboardingRequest>({
    organizationName: "",
    organizationCode: "",
    adminUsername: "",
    adminPassword: "",
    adminFullName: "",
    adminMobile: "",
    adminEmail: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const usernameAvailability = useUsernameAvailability(formData.adminUsername);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    let normalized = value;
    if (name === "organizationCode") {
      normalized = value.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    } else if (name === "adminMobile") {
      normalized = sanitizeMobile(value);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: normalized,
    }));
  };

  const handleOrgNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormData((prev) => {
      // Auto-generate code if empty or pristine
      const autoCode = val
        .trim()
        .replace(/[^a-zA-Z0-9]/g, "")
        .substring(0, 6)
        .toUpperCase();
      return {
        ...prev,
        organizationName: val,
        organizationCode: prev.organizationCode === "" || prev.organizationCode === autoCode.substring(0, prev.organizationCode.length)
          ? autoCode
          : prev.organizationCode,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!formData.organizationName.trim()) {
      setError("Please enter your organization or company name.");
      return;
    }
    if (!formData.organizationCode.trim()) {
      setError("Organization code is required (e.g. ACME).");
      return;
    }
    if (!formData.adminFullName.trim()) {
      setError("Please provide the primary administrator's full name.");
      return;
    }
    if (!formData.adminUsername.trim()) {
      setError("Admin username is required.");
      return;
    }
    if (usernameAvailability.status === "taken") {
      setError(`Username '${formData.adminUsername}' is already taken. Please pick a different one.`);
      return;
    }
    if (!formData.adminPassword || formData.adminPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    const valErr = firstError(
      validateMobile(formData.adminMobile || "", "Admin mobile number"),
      validateEmail(formData.adminEmail || "", "Admin email"),
    );
    if (valErr) {
      setError(valErr);
      return;
    }

    try {
      setLoading(true);
      const res = await tenantService.onboard(
        chosenPlan ? { ...formData, planTier: chosenPlan } : formData,
      );

      if (res.success) {
        // onboard() already stored the session, so the new admin is signed in. When they picked a
        // plan on /pricing, hand off to the payment step instead of dropping them in the app.
        if (chosenPlan) {
          setSuccessMsg("Organization created! Taking you to payment...");
          setTimeout(() => {
            router.push(
              `/onboard/payment?plan=${encodeURIComponent(chosenPlan)}` +
                (chosenCycle ? `&cycle=${encodeURIComponent(chosenCycle)}` : ""),
            );
          }, 1000);
        } else {
          setSuccessMsg("Organization provisioned successfully! Directing to dashboard...");
          setTimeout(() => {
            router.push("/dashboard");
          }, 1200);
        }
      } else {
        setError(res.message || "Failed to onboard organization. Please try again.");
      }
    } catch (err: any) {
      console.error("Onboarding error:", err);
      setError(err?.message || "Failed to register organization. Please check network connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-fp-background text-fp-text-primary font-sans">
      {/* Left Column: Enterprise Value Proposition (desktop only) */}
      <div className="md:w-5/12 lg:w-1/2 bg-fp-text-primary text-white relative hidden md:flex flex-col justify-between p-8 md:p-12 lg:p-16 overflow-hidden">
        {/* Top: Brand Header */}
        <div className="relative z-10">
          <BrandLogo size="lg" variant="light" name="FleetPulse" tagline="Multi-Tenant TMS Platform" />
        </div>

        {/* Middle: Onboarding Highlights */}
        <div className="relative z-10 my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 mb-6">
            <span className="w-2 h-2 rounded-full bg-fp-primary"></span>
            Tenant Provisioning Engine
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-black tracking-tight leading-[1.15] text-white">
            Onboard Your Transport &{" "}
            <span className="text-fp-primary">
              Logistics Fleet
            </span>
          </h1>

          <p className="mt-4 text-sm md:text-base text-slate-400 max-w-lg leading-relaxed">
            Create an isolated cloud workspace for your branch or freight organization with automated waybill series, customized GST compliance, and dynamic rate calculation.
          </p>

          {/* Value points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-8 max-w-lg">
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-fp-primary" />
                <span>Isolated Workspace</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">Dedicated tenant scope & secure data segregation</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-fp-accent" />
                <span>Instant Activation</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">Ready-to-use consignment and dispatch workflows</p>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 pt-6 border-t border-slate-900">
          <span>Multi-Tenant Architecture v2.0</span>
          <span>Fast, Scalable, Secure</span>
        </div>
      </div>

      {/* Right Column: Onboarding Form */}
      <div className="md:w-7/12 lg:w-1/2 flex items-center justify-center p-6 md:p-10 lg:p-14 bg-fp-surface overflow-y-auto">
        <div className="w-full max-w-xl">
          {/* Header */}
          <div className="mb-6">
            <h2 className="text-2xl md:text-3xl font-extrabold text-fp-text-primary tracking-tight">
              Register Organization
            </h2>
            <p className="text-sm text-fp-text-secondary mt-1.5">
              Set up your fleet company account and provision your master administrator credentials.
            </p>

            {/* Plan carried over from /pricing — confirms what they're about to pay for. */}
            {chosenPlan && (
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-fp-primary-soft border border-fp-primary/30 rounded-xl">
                <Tag className="w-3.5 h-3.5 text-fp-primary shrink-0" />
                <span className="text-xs font-semibold text-fp-primary-dark">
                  {chosenPlan} plan selected — you&apos;ll pay after this step
                </span>
                <Link href="/pricing" className="text-[11px] font-semibold text-fp-text-secondary hover:text-fp-text-primary underline">
                  change
                </Link>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Organization Info Box */}
            <div className="p-4 bg-fp-background rounded-xl border border-fp-border-light space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-fp-primary" />
                Organization Details
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-fp-text-secondary mb-1">
                    Organization Name *
                  </label>
                  <input
                    type="text"
                    required
                    name="organizationName"
                    placeholder="e.g. Acme Express Cargo"
                    value={formData.organizationName}
                    onChange={handleOrgNameChange}
                    className="w-full px-3.5 py-2.5 bg-fp-surface border border-fp-border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-fp-text-secondary mb-1">
                    Org Code *
                  </label>
                  <input
                    type="text"
                    required
                    name="organizationCode"
                    maxLength={10}
                    placeholder="ACME"
                    value={formData.organizationCode}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-fp-surface border border-fp-border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary font-mono font-bold tracking-wider"
                  />
                </div>
              </div>
            </div>

            {/* Admin Info Box */}
            <div className="p-4 bg-fp-background rounded-xl border border-fp-border-light space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary flex items-center gap-1.5">
                <User className="w-4 h-4 text-fp-primary" />
                Primary Administrator
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-fp-text-secondary mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    name="adminFullName"
                    placeholder="e.g. Ramesh Kumar"
                    value={formData.adminFullName}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-fp-surface border border-fp-border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-fp-text-secondary mb-1">
                    Mobile Number (10 Digits)
                  </label>
                  <input
                    type="tel"
                    name="adminMobile"
                    placeholder="9876543210"
                    maxLength={10}
                    inputMode="numeric"
                    value={formData.adminMobile || ""}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-fp-surface border border-fp-border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary font-medium font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-fp-text-secondary mb-1">
                    Admin Email
                  </label>
                  <input
                    type="email"
                    name="adminEmail"
                    placeholder="admin@yourcompany.com"
                    value={formData.adminEmail || ""}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-fp-surface border border-fp-border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary font-medium"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-fp-text-secondary">
                      Username *
                    </label>
                    {usernameAvailability.status === "checking" && (
                      <span className="text-[10px] font-semibold text-fp-text-secondary">Checking…</span>
                    )}
                    {usernameAvailability.status === "available" && (
                      <span className="text-[10px] font-bold text-fp-success">Available ✓</span>
                    )}
                    {usernameAvailability.status === "taken" && (
                      <span className="text-[10px] font-bold text-fp-error">Already taken</span>
                    )}
                    {usernameAvailability.status === "invalid" && (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">{usernameAvailability.message || "Invalid"}</span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    name="adminUsername"
                    placeholder="admin_acme"
                    value={formData.adminUsername}
                    onChange={handleChange}
                    aria-invalid={usernameAvailability.status === "taken" || usernameAvailability.status === "invalid"}
                    className={`w-full px-3.5 py-2.5 bg-fp-surface border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 font-medium transition ${
                      usernameAvailability.status === "taken" || usernameAvailability.status === "invalid"
                        ? "border-fp-error focus:ring-fp-error/20 focus:border-fp-error"
                        : usernameAvailability.status === "available"
                        ? "border-fp-success focus:ring-fp-success/20 focus:border-fp-success"
                        : "border-fp-border focus:ring-fp-primary/20 focus:border-fp-primary"
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-fp-text-secondary mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      name="adminPassword"
                      placeholder="••••••••••••"
                      value={formData.adminPassword}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 pr-10 bg-fp-surface border border-fp-border rounded-lg text-sm text-fp-text-primary placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-fp-text-muted hover:text-fp-text-secondary cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 text-fp-error text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-fp-error mt-0.5 shrink-0" />
                <div className="leading-snug">{error}</div>
              </div>
            )}

            {/* Success Message */}
            {successMsg && (
              <div className="p-3.5 rounded-xl bg-fp-primary-soft border border-fp-success/40 text-fp-success text-xs font-semibold flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-fp-success shrink-0" />
                <div>{successMsg}</div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-sm transition-all duration-150 flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                  <span>Provisioning Organization...</span>
                </>
              ) : (
                <>
                  <span>Create Organization & Launch</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Login Link */}
          <div className="mt-6 pt-5 border-t border-fp-border-light text-center">
            <p className="text-xs text-fp-text-secondary">
              Already have an organization workspace?{" "}
              <Link href="/login" className="font-bold text-fp-primary hover:text-fp-primary-dark hover:underline">
                Sign in to existing account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// useSearchParams (for the ?plan= handoff from /pricing) must sit under a Suspense
// boundary, otherwise the app-router build bails out of static prerendering.
export default function OnboardPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-fp-background">
          <div className="w-10 h-10 border-3 border-fp-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <OnboardForm />
    </React.Suspense>
  );
}
