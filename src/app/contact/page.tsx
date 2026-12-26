"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Phone, MapPin, Clock3, Building2, LifeBuoy, CreditCard, ShieldCheck, AlertTriangle } from "lucide-react";
import BrandLogo from "@/app/components/ui/BrandLogo";
import { COMPANY, formatCompanyAddress } from "@/app/config/company";

/** Renders a configured value, or an unmissable badge when it is still a placeholder. */
function Detail({ value }: { value: string }) {
  if (!value || value.includes("TODO")) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/40 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        Not yet configured
      </span>
    );
  }
  return <>{value}</>;
}

export default function ContactPage() {
  const address = formatCompanyAddress();

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-[#111827] dark:text-slate-100 flex flex-col font-sans selection:bg-[#3a8890] selection:text-white">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 group">
            <BrandLogo size="sm" variant="auto" accent="teal" name="FleetPulse" tagline="Enterprise Cloud TMS" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/terms"
              className="hidden sm:inline text-xs font-semibold text-[#64748B] hover:text-[#2F8E86] dark:text-slate-400 transition"
            >
              Terms of Service
            </Link>
            <Link
              href="/refund"
              className="text-xs font-semibold text-[#64748B] hover:text-[#2F8E86] dark:text-slate-400 transition"
            >
              Refund Policy
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2F8E86] hover:bg-[#25776F] text-white text-xs font-bold transition shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Login</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Hero Title */}
        <div className="mb-8 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E7F1F2] dark:bg-slate-800 text-[#25776F] dark:text-[#2F8E86] text-xs font-bold mb-3 border border-[#D9E2E3] dark:border-slate-700">
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>Get in Touch</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#111827] dark:text-white tracking-tight">
            Contact Us
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-2">
            We answer every message. Pick the desk that fits and we will route it from there.
          </p>
        </div>

        {/* Registered business card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-slate-800 shadow-xs mb-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#E7F1F2] dark:bg-slate-800 text-[#2F8E86] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-[#2F8E86]" />
            </div>
            <div className="min-w-0 text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              <p className="font-semibold text-[#111827] dark:text-white mb-1">Registered business</p>
              <p className="font-medium text-[#111827] dark:text-slate-100">
                <Detail value={COMPANY.legalName} />
              </p>
              <p className="mt-1 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
                <span><Detail value={address} /></span>
              </p>
              <p className="mt-1 text-[#64748B] dark:text-slate-400">
                Operating the {COMPANY.brandName} Cloud TMS platform at{" "}
                <a href={COMPANY.websiteUrl} className="text-[#2F8E86] font-semibold hover:underline">
                  {COMPANY.websiteUrl.replace(/^https:\/\//, "")}
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Contact channels */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          {/* Support */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[#E2E8F0] dark:border-slate-800 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-[#E7F1F2] dark:bg-slate-800 text-[#2F8E86] flex items-center justify-center mb-3">
              <LifeBuoy className="w-4.5 h-4.5 text-[#2F8E86]" />
            </div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-white mb-1">Product support</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mb-2 leading-relaxed">
              Anything about using the platform — bilties, trips, settlements, users and permissions.
            </p>
            <a
              href={`mailto:${COMPANY.email.support}`}
              className="text-xs font-semibold text-[#2F8E86] hover:underline break-all"
            >
              {COMPANY.email.support}
            </a>
          </div>

          {/* Billing */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[#E2E8F0] dark:border-slate-800 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-[#E7F1F2] dark:bg-slate-800 text-[#2F8E86] flex items-center justify-center mb-3">
              <CreditCard className="w-4.5 h-4.5 text-[#2F8E86]" />
            </div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-white mb-1">Billing &amp; refunds</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mb-2 leading-relaxed">
              Subscription payments, receipts, and anything covered by our{" "}
              <Link href="/refund" className="text-[#2F8E86] font-semibold hover:underline">Refund Policy</Link>.
            </p>
            <a
              href={`mailto:${COMPANY.email.billing}`}
              className="text-xs font-semibold text-[#2F8E86] hover:underline break-all"
            >
              {COMPANY.email.billing}
            </a>
          </div>

          {/* Privacy */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[#E2E8F0] dark:border-slate-800 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-[#E7F1F2] dark:bg-slate-800 text-[#2F8E86] flex items-center justify-center mb-3">
              <ShieldCheck className="w-4.5 h-4.5 text-[#2F8E86]" />
            </div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-white mb-1">Privacy &amp; data</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mb-2 leading-relaxed">
              Data requests, deletion and anything in our{" "}
              <Link href="/privacy" className="text-[#2F8E86] font-semibold hover:underline">Privacy Policy</Link>.
            </p>
            <a
              href={`mailto:${COMPANY.email.privacy}`}
              className="text-xs font-semibold text-[#2F8E86] hover:underline break-all"
            >
              {COMPANY.email.privacy}
            </a>
          </div>

          {/* Phone */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[#E2E8F0] dark:border-slate-800 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-[#E7F1F2] dark:bg-slate-800 text-[#2F8E86] flex items-center justify-center mb-3">
              <Phone className="w-4.5 h-4.5 text-[#2F8E86]" />
            </div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-white mb-1">Call us</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mb-2 leading-relaxed flex items-center gap-1.5">
              <Clock3 className="w-3.5 h-3.5 shrink-0" />
              {COMPANY.supportHours}
            </p>
            <p className="text-xs font-semibold text-[#2F8E86]">
              <Detail value={COMPANY.phone} />
            </p>
          </div>
        </div>

        {/* Response expectations */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] dark:border-slate-800 shadow-xs text-xs sm:text-sm leading-relaxed text-[#334155] dark:text-slate-300 space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#111827] dark:text-white flex items-center gap-2">
            <Mail className="w-4.5 h-4.5 text-[#2F8E86]" />
            What to expect
          </h2>
          <p>
            Email reaches us fastest. We reply to support and billing mail within{" "}
            <strong>1 working day</strong>, and we acknowledge every refund request within{" "}
            <strong>2 working days</strong> whether or not it is approved.
          </p>
          <p>
            Writing from the email address registered on your workspace, and quoting your organization name,
            lets us find your account straight away. For a payment query, add the order number and payment
            reference from your receipt.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-center text-xs text-[#64748B] dark:text-slate-400">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} {COMPANY.brandName} TMS. All rights reserved.</p>
          <div className="flex items-center gap-4 flex-wrap justify-center">
            <Link href="/terms" className="hover:text-[#111827] dark:hover:text-white font-medium">Terms</Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-[#111827] dark:hover:text-white font-medium">Privacy Policy</Link>
            <span>•</span>
            <Link href="/refund" className="hover:text-[#111827] dark:hover:text-white font-medium">Refund Policy</Link>
            <span>•</span>
            <Link href="/login" className="hover:text-[#111827] dark:hover:text-white font-medium">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
