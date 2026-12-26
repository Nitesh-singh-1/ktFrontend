"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import SessionWatcher from "@/app/components/SessionWatcher";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Download,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { authService } from "services/authService";
import { billingService } from "services/billingService";
import { ApiError } from "services/baseservice";
import { printReceipt } from "@/utils/print/printReceipt";
import { sweetAlert } from "@/app/components/ui/SweetAlert";
import BrandLogo from "@/app/components/ui/BrandLogo";
import CyclePicker, { cycleLabel, cycleOptionsFor } from "@/app/components/billing/CyclePicker";
import CardFace from "@/app/components/checkout/CardFace";
import InstrumentPanel from "@/app/components/checkout/InstrumentPanel";
import OrderSummary from "@/app/components/checkout/OrderSummary";
import {
  EMPTY_INSTRUMENT,
  fieldsFor,
  InstrumentErrors,
  InstrumentState,
  instrumentErrors,
} from "@/app/components/checkout/instrumentState";
import {
  CheckoutStage,
  PaymentMethod,
  useCheckoutSession,
} from "@/hooks/useCheckoutSession";
import { CheckoutPurpose } from "@/types/billing";
import { formatCurrency, formatDate } from "@/utils/configFormatter";

// The dedicated payment page. Replaces the old in-page modal: checkout is a destination,
// not an overlay, because it is a decision the customer should be able to sit on, link to,
// and come back to without the app's chrome competing for attention.
//
//   /checkout?planId=<guid>&purpose=PlanRenew&returnTo=/subscription
//
// Two payment modes, chosen by the server (see useCheckoutSession):
//   gateway    Razorpay Checkout collects the instrument. This page is the review step —
//              it must not render card fields, because taking a PAN on our own origin puts
//              the app in PCI-DSS SAQ-D scope.
//   simulator  Dev only. The instrument fields below are real inputs that stay in the
//              browser; only the method name goes to the server, which drives a signed
//              webhook through the genuine ingest path.

const PURPOSES: CheckoutPurpose[] = ["PlanSubscribe", "PlanRenew", "PlanUpgrade"];

function CheckoutScreen() {
  const router = useRouter();
  const params = useSearchParams();

  const planId = params.get("planId");
  const purposeParam = (params.get("purpose") || "") as CheckoutPurpose;
  const purpose: CheckoutPurpose = PURPOSES.includes(purposeParam) ? purposeParam : "PlanSubscribe";
  // The duration can be deep-linked (the plan cards pass it through), but it stays editable
  // here — changing your mind about the term shouldn't mean going back a page.
  const cycleParam = Number.parseInt(params.get("cycle") || "", 10);
  const [months, setMonths] = useState<number>(
    Number.isFinite(cycleParam) && cycleParam > 0 ? cycleParam : 1,
  );
  const returnToRaw = params.get("returnTo") || "/subscription";
  // Only ever navigate back inside this app — an attacker-supplied absolute URL here would
  // turn the checkout link into an open redirect.
  const returnTo = /^\/(?!\/)/.test(returnToRaw) ? returnToRaw : "/subscription";

  const { plan, order, currentExpiry, mode, stage, fatalError, result, pay, decline, retry } =
    useCheckoutSession(planId, purpose, months);

  const cycleOptions = useMemo(() => (plan ? cycleOptionsFor([plan]) : []), [plan]);

  const [method, setMethod] = useState<PaymentMethod>("card");
  const [form, setForm] = useState<InstrumentState>(EMPTY_INSTRUMENT);
  const [touched, setTouched] = useState<Set<keyof InstrumentState>>(new Set());
  const [cvvFocused, setCvvFocused] = useState(false);
  // The eye toggle lives next to the input but the card preview sits in the other column,
  // so the reveal flag is owned here and handed to both. Transient — never persisted.
  const [cvvRevealed, setCvvRevealed] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);

  // A direct hit on this URL without a session has no organization to bill.
  React.useEffect(() => {
    if (!authService.isAuthenticated()) router.replace("/login");
  }, [router]);

  const allErrors = useMemo(() => instrumentErrors(method, form), [method, form]);
  const visibleErrors: InstrumentErrors = useMemo(() => {
    const out: InstrumentErrors = {};
    for (const [k, v] of Object.entries(allErrors)) {
      if (touched.has(k as keyof InstrumentState)) out[k as keyof InstrumentState] = v;
    }
    return out;
  }, [allErrors, touched]);

  // Fetched on demand rather than returned with the checkout response: the receipt only
  // exists once the webhook has recorded the capture, which is usually a moment after this
  // screen first renders. Asking for it when the button is pressed always reads the settled
  // state instead of a snapshot taken too early.
  const downloadReceipt = async (orderId: number) => {
    setReceiptBusy(true);
    try {
      printReceipt(await billingService.getReceipt(orderId));
    } catch (err) {
      sweetAlert.error({
        title: "Receipt not ready",
        message:
          err instanceof ApiError && err.status === 404
            ? "The payment is still being confirmed by the gateway. The receipt will be available from your billing history shortly."
            : err instanceof Error
              ? err.message
              : "Could not fetch the receipt.",
      });
    } finally {
      setReceiptBusy(false);
    }
  };

  const busy = stage === "authorizing" || stage === "confirming";
  const amount = order ? order.amount / 100 : (plan?.monthlyPrice ?? 0);

  const markTouched = (field: keyof InstrumentState) =>
    setTouched((prev) => new Set(prev).add(field));

  /** Reveal every error the chosen method has, so a blocked Pay button explains itself. */
  const revealAll = () => setTouched((prev) => new Set([...prev, ...fieldsFor(method)]));

  const submit = async (outcome: "pay" | "decline") => {
    // In gateway mode Razorpay owns the instrument, so there is nothing of ours to validate.
    if (mode === "simulator" && Object.keys(allErrors).length > 0) {
      revealAll();
      return;
    }
    if (outcome === "decline") await decline(method);
    else await pay(method);
  };

  // ── Settled: a full-page outcome, not a toast ──────────────────────────────
  if (stage === "settled" && result) {
    const good = result.kind === "activated" || result.kind === "pending";
    return (
      <Shell mode={mode}>
        <div className="max-w-lg mx-auto bg-fp-surface border border-fp-border-light dark:border-slate-800 rounded-2xl shadow-xs p-6 sm:p-8 text-center space-y-5">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl grid place-items-center text-white ${
              good ? "bg-fp-primary" : "bg-fp-error"
            }`}
          >
            {good ? <CheckCircle2 className="w-7 h-7" /> : <XCircle className="w-7 h-7" />}
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-fp-text-primary dark:text-white">
              {result.kind === "activated"
                ? "Payment successful"
                : result.kind === "pending"
                  ? "Payment received"
                  : result.kind === "declined"
                    ? "Payment declined"
                    : result.kind === "dismissed"
                      ? "Checkout cancelled"
                      : "Checkout failed"}
            </h1>
            <p className="text-sm text-fp-text-secondary dark:text-slate-400">{result.message}</p>
            {good && order && order.cycleMonths > 1 && (
              <p className="text-xs text-fp-text-secondary dark:text-slate-400">
                {cycleLabel(order.cycleMonths)} of access was added.
              </p>
            )}
            {result.kind === "activated" && result.expiresAt && (
              <p className="text-xs font-semibold text-fp-primary-dark dark:text-teal-300">
                Active until {formatDate(result.expiresAt)}
              </p>
            )}
          </div>

          {/* The references, kept on the outcome screen because this is the moment someone
              screenshots or writes them down. The payment id exists only once money has
              actually been captured; the order id and receipt were minted with the order. */}
          {good && order && (
            <dl className="text-left rounded-xl bg-fp-background dark:bg-slate-800/60 border border-fp-border-light dark:border-slate-700 divide-y divide-fp-border-light dark:divide-slate-700 text-xs">
              {"paymentRef" in result && result.paymentRef && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                  <dt className="text-fp-text-secondary dark:text-slate-400 shrink-0">Payment ID</dt>
                  <dd className="font-mono text-[10px] text-fp-text-primary dark:text-slate-200 truncate">
                    {result.paymentRef}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="text-fp-text-secondary dark:text-slate-400 shrink-0">Order</dt>
                <dd className="font-mono text-[10px] text-fp-text-primary dark:text-slate-200 truncate">
                  {order.razorpayOrderId}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="text-fp-text-secondary dark:text-slate-400 shrink-0">Receipt</dt>
                <dd className="font-mono text-[10px] text-fp-text-secondary dark:text-slate-400 truncate">
                  {order.receipt}
                </dd>
              </div>
            </dl>
          )}

          <div className="flex flex-col gap-2 pt-1">
            {good ? (
              <>
                <Link
                  href={returnTo}
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 bg-fp-primary hover:bg-fp-primary-dark text-white text-sm font-bold rounded-xl transition"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {/* Only once the capture is confirmed. On "pending" the payment row may not
                    exist yet, and a receipt for money we cannot yet see is worse than none. */}
                {result.kind === "activated" && order && (
                  <button
                    type="button"
                    onClick={() => downloadReceipt(order.billingOrderId)}
                    disabled={receiptBusy}
                    className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 border border-fp-border text-fp-text-primary text-sm font-semibold rounded-xl hover:bg-fp-surface-muted transition disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {receiptBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span>{receiptBusy ? "Preparing receipt…" : "Download receipt"}</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={retry}
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 bg-fp-primary hover:bg-fp-primary-dark text-white text-sm font-bold rounded-xl transition cursor-pointer"
                >
                  Try another payment method
                </button>
                <Link
                  href={returnTo}
                  className="inline-flex items-center justify-center min-h-11 px-5 py-2.5 text-xs font-semibold text-fp-text-secondary dark:text-slate-400 hover:text-fp-text-primary dark:hover:text-white rounded-xl transition"
                >
                  Back without paying
                </Link>
              </>
            )}
          </div>
        </div>
      </Shell>
    );
  }

  // ── Preparing the order ────────────────────────────────────────────────────
  if (stage === "loading") {
    return (
      <Shell mode={mode}>
        <div className="flex flex-col items-center gap-4 py-24">
          <Loader2 className="w-8 h-8 animate-spin text-fp-primary" />
          <p className="text-sm text-fp-text-secondary dark:text-slate-400">Preparing your order…</p>
        </div>
      </Shell>
    );
  }

  // ── Can't take payment at all ──────────────────────────────────────────────
  if (fatalError) {
    return (
      <Shell mode={mode}>
        <div className="max-w-lg mx-auto bg-fp-surface border border-fp-border-light dark:border-slate-800 rounded-2xl shadow-xs p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-fp-error shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-fp-text-primary dark:text-white">
                This payment can&apos;t be taken here
              </h1>
              <p className="text-sm text-fp-text-secondary dark:text-slate-400">{fatalError}</p>
            </div>
          </div>
          <Link
            href={returnTo}
            className="inline-flex items-center gap-2 text-xs font-semibold text-fp-primary hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Go back</span>
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell mode={mode}>
      <div className="mb-5">
        <Link
          href={returnTo}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-fp-text-secondary dark:text-slate-400 hover:text-fp-text-primary dark:hover:text-white transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-fp-text-primary dark:text-white mt-2">
          Complete your payment
        </h1>
        <p className="text-sm text-fp-text-secondary dark:text-slate-400 mt-1">
          One payment covers one month. There&apos;s no auto-debit — you renew when you choose to.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        {/* ── Left: how long, then how you want to pay ──────────────────── */}
        <div className="space-y-5">
        {cycleOptions.length > 1 && (
          <section className="bg-fp-surface border border-fp-border-light dark:border-slate-800 rounded-2xl shadow-xs px-5 sm:px-6 py-4">
            <h2 className="text-sm font-bold text-fp-text-primary dark:text-white">Billing period</h2>
            <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5 mb-3">
              Pay for longer up front and the rate drops. Still no auto-debit — the term simply
              runs out and you choose whether to renew.
            </p>
            <CyclePicker
              options={cycleOptions}
              value={months}
              onChange={setMonths}
              disabled={busy}
              label="How long to pay for"
            />
          </section>
        )}

        <section className="bg-fp-surface border border-fp-border-light dark:border-slate-800 rounded-2xl shadow-xs">
          <div className="px-5 sm:px-6 py-4 border-b border-fp-border-light dark:border-slate-800">
            <h2 className="text-sm font-bold text-fp-text-primary dark:text-white">Payment method</h2>
            <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">
              {mode === "gateway"
                ? "You'll enter your card or UPI details in Razorpay's secure window."
                : "Choose how you'd like to pay."}
            </p>
          </div>

          <div className="px-5 sm:px-6 py-5">
            {busy ? (
              <ProgressPanel stage={stage} method={method} mode={mode} />
            ) : mode === "gateway" ? (
              <GatewayHandoff />
            ) : (
              <InstrumentPanel
                method={method}
                onMethodChange={(m) => {
                  setMethod(m);
                  setTouched(new Set());
                  setCvvRevealed(false);
                }}
                value={form}
                onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
                errors={visibleErrors}
                onBlurField={markTouched}
                onCvvFocus={setCvvFocused}
                cvvRevealed={cvvRevealed}
                onCvvRevealChange={setCvvRevealed}
                disabled={busy}
              />
            )}
          </div>

          {/* ── Pay ──────────────────────────────────────────────────────── */}
          <div className="px-5 sm:px-6 pb-5 space-y-2.5 border-t border-fp-border-light dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => submit("pay")}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold text-white bg-fp-primary hover:bg-fp-primary-dark disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition cursor-pointer"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{stage === "confirming" ? "Confirming…" : "Processing…"}</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {mode === "gateway" ? "Pay securely" : "Pay"} {formatCurrency(amount)}
                  </span>
                </>
              )}
            </button>

            {mode === "simulator" && (
              <button
                type="button"
                onClick={() => submit("decline")}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-[11px] font-semibold text-fp-error bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/60 border border-fp-error/30 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Simulate a declined payment</span>
              </button>
            )}

            <p className="flex items-center justify-center gap-1.5 text-[10px] text-fp-text-muted dark:text-slate-500 pt-0.5">
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>
                {mode === "gateway"
                  ? "Card details go straight to Razorpay — they never touch our servers."
                  : "Details stay in your browser. Only the method name reaches the server."}
              </span>
            </p>

            {/* The terms that govern this purchase, reachable at the moment of paying. */}
            <p className="text-center text-[10px] text-fp-text-muted dark:text-slate-500">
              By paying you accept our{" "}
              <Link href="/terms" className="font-semibold text-fp-primary hover:underline">Terms</Link>
              {" and "}
              <Link href="/refund" className="font-semibold text-fp-primary hover:underline">
                Refund &amp; Cancellation Policy
              </Link>
              . Nothing is auto-debited.
            </p>
          </div>
        </section>
        </div>

        {/* ── Right: what you're buying ─────────────────────────────────── */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          {mode === "simulator" && method === "card" && (
            <CardFace
              number={form.cardNumber}
              holder={form.cardHolder}
              expiry={form.expiry}
              cvv={form.cvv}
              revealCvv={cvvRevealed}
              // Revealing is a deliberate act, so hold the card turned over for as long as
              // it lasts — otherwise the digits you asked to see vanish the moment you tab away.
              showBack={cvvFocused || cvvRevealed}
            />
          )}
          <OrderSummary plan={plan} order={order} currentExpiry={currentExpiry} months={months} />
        </aside>
      </div>
    </Shell>
  );
}

/** Gateway mode: there is nothing for us to collect, so say what happens next instead. */
function GatewayHandoff() {
  return (
    <div className="flex items-start gap-3 px-4 py-4 rounded-xl bg-fp-background dark:bg-slate-800/60 border border-fp-border-light dark:border-slate-700">
      <ShieldCheck className="w-5 h-5 text-fp-primary shrink-0 mt-0.5" />
      <div className="space-y-1">
        <p className="text-xs font-bold text-fp-text-primary dark:text-white">
          Card, UPI, netbanking and wallets — all in one secure window
        </p>
        <p className="text-[11px] text-fp-text-secondary dark:text-slate-400">
          Pressing Pay opens Razorpay&apos;s payment window, where you choose the method and enter
          the details. We never see or store your card number.
        </p>
      </div>
    </div>
  );
}

/** The two real server-side phases, so a slow grant reads as progress, not a freeze. */
function ProgressPanel({
  stage,
  method,
  mode,
}: {
  stage: CheckoutStage;
  method: PaymentMethod;
  mode: string;
}) {
  const label =
    mode === "gateway" ? "Authorizing with Razorpay" : `Authorizing via ${method.toUpperCase()}`;
  const steps = [
    { key: "authorizing", label, detail: "Verifying the signed gateway event server-side" },
    {
      key: "confirming",
      label: "Confirming your subscription",
      detail: "Waiting for the webhook to grant access",
    },
  ];
  const activeIndex = steps.findIndex((s) => s.key === stage);

  return (
    <ol className="space-y-3" aria-live="polite">
      {steps.map((s, i) => {
        const done = activeIndex > i;
        const active = activeIndex === i;
        return (
          <li key={s.key} className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0">
              {done ? (
                <CheckCircle2 className="w-4 h-4 text-fp-primary" />
              ) : active ? (
                <Loader2 className="w-4 h-4 animate-spin text-fp-primary" />
              ) : (
                <span className="block w-4 h-4 rounded-full border-2 border-fp-border dark:border-slate-700" />
              )}
            </span>
            <span className="min-w-0">
              <span
                className={`block text-xs font-bold ${
                  done || active
                    ? "text-fp-text-primary dark:text-white"
                    : "text-fp-text-muted dark:text-slate-500"
                }`}
              >
                {s.label}
              </span>
              <span className="block text-[10px] text-fp-text-secondary dark:text-slate-400">{s.detail}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Shell({ mode, children }: { mode: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-fp-background dark:bg-slate-950 text-fp-text-primary dark:text-white font-sans flex flex-col">
      {/* The test-mode banner sits above everything and is never conditional on state: a
          simulated payment must be impossible to mistake for a real one. */}
      {mode === "simulator" && (
        <div className="flex items-center justify-center gap-2.5 px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900">
          <FlaskConical className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <p className="text-[10px] font-bold tracking-wide text-amber-800 dark:text-amber-300 uppercase text-center">
            Test mode — simulated payment, no money moves
          </p>
        </div>
      )}

      <header className="border-b border-fp-border-light dark:border-slate-800 bg-fp-surface">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
          <BrandLogo size="md" name="FleetPulse" tagline="Multi-Tenant TMS Platform" />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-fp-text-secondary dark:text-slate-400">
            <Lock className="w-3.5 h-3.5 text-fp-primary" />
            Secure checkout
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-6 py-6 sm:py-8 pb-16">{children}</main>
    </div>
  );
}

export default function CheckoutPage() {
  // useSearchParams needs a Suspense boundary under the app router.
  //
  // SessionWatcher is mounted here, not inherited: this route is outside the dashboard
  // layout that normally carries it. Paying is the longest a signed-in user stays on one
  // page — card entry, OTP, a bank page, a retry after a decline — so without it the
  // access token expired here with no refresh ever attempted, and the user was dropped
  // at /login the moment they navigated back.
  return (
    <SessionWatcher>
    <React.Suspense
      fallback={
        <div className="min-h-screen grid place-items-center bg-fp-background dark:bg-slate-950">
          <Loader2 className="w-8 h-8 animate-spin text-fp-primary" />
        </div>
      }
    >
      <CheckoutScreen />
    </React.Suspense>
    </SessionWatcher>
  );
}
