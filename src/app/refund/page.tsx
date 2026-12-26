"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, RotateCcw, CalendarX2, Clock3, AlertCircle, CheckCircle2, Mail } from "lucide-react";
import BrandLogo from "@/app/components/ui/BrandLogo";
import { COMPANY } from "@/app/config/company";

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-fp-surface-muted dark:bg-slate-950 text-fp-text-primary dark:text-slate-100 flex flex-col font-sans selection:bg-fp-primary selection:text-white">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-fp-border-light dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 group">
            <BrandLogo size="sm" variant="auto" accent="teal" name="FleetPulse" tagline="Enterprise Cloud TMS" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/terms"
              className="hidden sm:inline text-xs font-semibold text-fp-text-secondary hover:text-fp-primary dark:text-slate-400 transition"
            >
              Terms of Service
            </Link>
            <Link
              href="/contact"
              className="text-xs font-semibold text-fp-text-secondary hover:text-fp-primary dark:text-slate-400 transition"
            >
              Contact Us
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-fp-primary hover:bg-fp-primary-dark text-white text-xs font-bold transition shadow-xs"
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fp-primary-soft dark:bg-slate-800 text-fp-primary-dark dark:text-fp-primary text-xs font-bold mb-3 border border-fp-border dark:border-slate-700">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Billing Policy</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-fp-text-primary dark:text-white tracking-tight">
            Refund &amp; Cancellation Policy
          </h1>
          <p className="text-xs sm:text-sm text-fp-text-secondary dark:text-slate-400 mt-2">
            Last Updated: December 2026 • Applies to FleetPulse subscription payments made to {COMPANY.brandName}
          </p>
        </div>

        {/* Highlight Card — the single most important fact */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-fp-border-light dark:border-slate-800 shadow-xs mb-8 flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-fp-primary-soft dark:bg-slate-800 text-fp-primary flex items-center justify-center shrink-0">
            <CalendarX2 className="w-5 h-5 text-fp-primary" />
          </div>
          <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p className="font-semibold text-fp-text-primary dark:text-white mb-1">
              Nothing is ever auto-debited. There is no subscription to cancel.
            </p>
            FleetPulse subscriptions are paid one billing term at a time. We do not store a mandate, we do not
            set up auto-pay, and we never charge your card or bank account again without you starting a new
            payment yourself. To stop using FleetPulse, simply do not pay for the next term.
          </div>
        </div>

        {/* Policy Sections */}
        <div className="space-y-6 sm:space-y-8 bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-10 border border-fp-border-light dark:border-slate-800 shadow-xs text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {/* Section 1 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">1</span>
              What you are paying for
            </h2>
            <p>
              A FleetPulse payment buys your organization access to a subscription plan for a fixed billing term —
              1 month, 3 months, 6 months or 12 months, as selected at checkout. Longer terms are offered at a
              discount, which is shown on the checkout page before you pay.
            </p>
            <p>
              The amount charged is always the amount displayed on the checkout page at the moment of payment,
              in Indian Rupees (INR). Your order number and payment reference are shown on screen immediately
              after a successful payment and remain available under <strong>Subscription → Payment history</strong>{" "}
              inside your workspace. Please quote them in any billing correspondence.
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">2</span>
              How to cancel
            </h2>
            <p>
              Because there is no recurring mandate, cancellation requires no form, no notice period and no phone
              call. Your plan runs until the expiry date shown on your Subscription page and then simply lapses.
            </p>
            <p>
              You keep full access until that expiry date — cancelling does not cut your term short. After expiry,
              access to paid features stops, and your data is retained in line with the retention terms in our{" "}
              <Link href="/privacy" className="text-fp-primary font-semibold hover:underline">Privacy Policy</Link>{" "}
              so you can export it or resume later.
            </p>
          </section>

          {/* Section 3 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">3</span>
              When we refund
            </h2>
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-fp-primary shrink-0 mt-0.5" />
                <p>
                  <strong>Duplicate payments.</strong> If the same billing term was paid for more than once, the
                  extra payment is refunded in full. You do not need to ask — our reconciliation process looks for
                  these — but please write to us if you spot one first.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-fp-primary shrink-0 mt-0.5" />
                <p>
                  <strong>Money debited without access.</strong> If an amount left your account but your plan was
                  not activated or extended, we refund it in full, or activate the plan — whichever you prefer.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-fp-primary shrink-0 mt-0.5" />
                <p>
                  <strong>Incorrect amount.</strong> If you were charged more than the price shown at checkout,
                  the difference is refunded in full.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-fp-primary shrink-0 mt-0.5" />
                <p>
                  <strong>Within 7 days of your organization&apos;s first paid subscription.</strong> If FleetPulse
                  is not right for you, write to us within 7 days of that first payment and we will refund it in
                  full. This applies once per organization.
                </p>
              </div>
            </div>
          </section>

          {/* Section 4 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">4</span>
              When we do not refund
            </h2>
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p>
                  <strong>Part-used billing terms.</strong> Once a term is under way beyond the 7-day window above,
                  it is not refunded pro-rata. You retain access for the whole term you paid for, including any
                  discount applied for choosing a longer term.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p>
                  <strong>Accounts suspended for breach.</strong> Where access is withdrawn under the{" "}
                  <Link href="/terms" className="text-fp-primary font-semibold hover:underline">Terms of Service</Link>,
                  fees already paid are not refunded.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p>
                  <strong>Charges by third parties.</strong> Bank, card-network or payment-gateway charges levied
                  by your own provider are not ours to return.
                </p>
              </div>
            </div>
          </section>

          {/* Section 5 — matches how the platform actually behaves */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">5</span>
              A refund does not switch off your workspace
            </h2>
            <p>
              Returning money and withdrawing access are two separate actions, and we keep them separate on
              purpose. A partial refund never cuts off a term that is already running, and a full refund does not
              lock you out the moment it is issued. If a refund is meant to end your subscription as well, we will
              say so in writing and agree the end date with you first.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">6</span>
              How to request a refund
            </h2>
            <p>
              Write to{" "}
              <a href={`mailto:${COMPANY.email.billing}`} className="text-fp-primary font-semibold hover:underline">
                {COMPANY.email.billing}
              </a>{" "}
              from the email address registered on your workspace, and include:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>your organization name as it appears in FleetPulse;</li>
              <li>the order number and payment reference shown on your payment receipt;</li>
              <li>the date and amount of the payment;</li>
              <li>a short description of the problem.</li>
            </ul>
            <p>
              We acknowledge every refund request within 2 working days and tell you whether it is approved,
              together with the reason if it is not.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">7</span>
              How long a refund takes
            </h2>
            <div className="flex items-start gap-3 rounded-xl bg-fp-surface-muted dark:bg-slate-800/60 border border-fp-border-light dark:border-slate-700 p-4">
              <Clock3 className="w-5 h-5 text-fp-primary shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>
                  Approved refunds are sent back through our payment gateway to the <strong>original payment
                  method</strong> — the same card, UPI handle, bank account or wallet you paid from. We cannot
                  redirect a refund to a different instrument.
                </p>
                <p>
                  We initiate the refund within <strong>3 working days</strong> of approving it. Your bank or card
                  issuer then typically takes a further <strong>5 to 7 working days</strong> to credit it. That
                  second leg is outside our control; if it has not arrived after 10 working days, contact us with
                  your refund reference and we will chase it with the gateway.
                </p>
              </div>
            </div>
          </section>

          {/* Section 8 */}
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-fp-text-primary dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-fp-primary-soft text-fp-primary text-xs font-bold flex items-center justify-center dark:bg-slate-800">8</span>
              Failed payments
            </h2>
            <p>
              If a payment fails, no plan is activated and, in almost every case, no money leaves your account.
              Where a bank temporarily holds an amount against a failed payment, that hold is released by the bank
              itself, usually within 5 to 7 working days, with no refund request needed. If the amount has not come
              back after that, write to us with the payment reference and we will take it up with the gateway.
            </p>
          </section>
        </div>

        {/* Contact Strip */}
        <div className="mt-8 text-center text-xs text-fp-text-secondary dark:text-slate-400">
          <Mail className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" />
          Billing questions? Write to{" "}
          <a href={`mailto:${COMPANY.email.billing}`} className="text-fp-primary font-semibold hover:underline">
            {COMPANY.email.billing}
          </a>{" "}
          or see our{" "}
          <Link href="/contact" className="text-fp-primary font-semibold hover:underline">Contact page</Link>.
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-fp-border-light dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-center text-xs text-fp-text-secondary dark:text-slate-400">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} {COMPANY.brandName} TMS. All rights reserved.</p>
          <div className="flex items-center gap-4 flex-wrap justify-center">
            <Link href="/terms" className="hover:text-fp-text-primary dark:hover:text-white font-medium">Terms</Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-fp-text-primary dark:hover:text-white font-medium">Privacy Policy</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-fp-text-primary dark:hover:text-white font-medium">Contact</Link>
            <span>•</span>
            <Link href="/login" className="hover:text-fp-text-primary dark:hover:text-white font-medium">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
