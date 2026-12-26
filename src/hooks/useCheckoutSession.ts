"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { billingDevService, billingService } from "services/billingService";
import { ApiError } from "services/baseservice";
import {
  BillingPlan,
  CheckoutPurpose,
  CheckoutResponse,
  SimulatedOutcome,
} from "@/types/billing";

// The state machine behind the dedicated /checkout page. It owns ONE responsibility: take a
// chosen plan and drive it to a settled payment outcome.
//
// Two mutually exclusive payment modes, decided by the server, never by the UI:
//
//   gateway    A public Razorpay key is configured. Razorpay Checkout collects the
//              instrument — we never see a card number. Our page is the branded
//              review-and-pay step, which is how every PCI-conscious SaaS does it.
//   simulator  No key, and the backend reports the dev simulator is live. The page renders
//              its own instrument fields so the flow can be exercised end to end; those
//              fields stay in the browser and only the method name reaches the server,
//              which stamps it on the real billing_payments row.
//
// Entitlement is NEVER granted here. The signed webhook is authoritative; after the gateway
// settles we poll for the grant and report what actually landed.

const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const s = document.createElement("script");
    s.src = RAZORPAY_SCRIPT;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Instruments the page can offer. Sent verbatim to the simulator and stored on the payment. */
export const PAYMENT_METHODS = ["card", "upi", "netbanking", "wallet"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** How the page is allowed to take payment, as decided by the backend. */
export type CheckoutMode = "gateway" | "simulator" | "unavailable";

/**
 * Where the page is. Each value is a real phase, so the UI can say what it is waiting on
 * instead of showing an opaque spinner:
 *   loading      resolving the plan and creating the order
 *   ready        waiting on the customer
 *   authorizing  the gateway (or the signed simulated webhook) is being processed
 *   confirming   settled at the gateway; polling for the webhook-driven entitlement grant
 *   settled      finished — see `result`
 */
export type CheckoutStage = "loading" | "ready" | "authorizing" | "confirming" | "settled";

export type CheckoutResult =
  // paymentRef is the gateway's payment id. It only exists AFTER a payment is captured —
  // the order id and receipt are minted when the order is created, this one is the proof
  // that money moved, so it is what support and the Razorpay dashboard are asked for.
  | { kind: "activated"; message: string; expiresAt?: string | null; paymentRef?: string }
  | { kind: "pending"; message: string; paymentRef?: string }
  | { kind: "declined"; message: string }
  | { kind: "dismissed"; message: string }
  | { kind: "error"; message: string };

export interface UseCheckoutSession {
  plan: BillingPlan | null;
  order: CheckoutResponse | null;
  /** Expiry BEFORE this payment, so the page can show what the month is being added to. */
  currentExpiry: string | null;
  mode: CheckoutMode;
  stage: CheckoutStage;
  /** Why checkout can't proceed at all (bad plan id, order creation failed, no gateway). */
  fatalError: string | null;
  result: CheckoutResult | null;
  /** Pay with the chosen instrument. In gateway mode the argument is ignored by Razorpay. */
  pay: (method: PaymentMethod) => Promise<void>;
  /** Simulator only: drive a declined payment through the same webhook path. */
  decline: (method: PaymentMethod) => Promise<void>;
  /** Clear a non-terminal result (declined / dismissed / error) and let the user retry. */
  retry: () => void;
}

export function useCheckoutSession(
  planId: string | null,
  purpose: CheckoutPurpose,
  cycleMonths: number = 1,
): UseCheckoutSession {
  const [plan, setPlan] = useState<BillingPlan | null>(null);
  const [order, setOrder] = useState<CheckoutResponse | null>(null);
  const [currentExpiry, setCurrentExpiry] = useState<string | null>(null);
  const [mode, setMode] = useState<CheckoutMode>("unavailable");
  const [stage, setStage] = useState<CheckoutStage>("loading");
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckoutResult | null>(null);

  // The expiry as it was before payment: the grant poll compares against it. A ref keeps the
  // comparison correct regardless of render timing.
  const expiryRef = useRef<string | null>(null);

  // ── Prepare: resolve the plan, read the current expiry, create the order ──────
  useEffect(() => {
    let cancelled = false;

    (async () => {
      setFatalError(null);
      setResult(null);
      setStage("loading");

      if (!planId) {
        setFatalError("No plan was selected. Pick a plan and try again.");
        setStage("ready");
        return;
      }
      try {
        const [plans, sub] = await Promise.all([
          billingService.getPlans(),
          billingService.getSubscription().catch(() => null),
        ]);
        if (cancelled) return;

        const chosen = plans.find((p) => p.id === planId) ?? null;
        if (!chosen) {
          setFatalError("That plan is no longer available. Choose another one.");
          setStage("ready");
          return;
        }
        setPlan(chosen);
        setCurrentExpiry(sub?.expiresAt ?? null);
        expiryRef.current = sub?.expiresAt ?? null;

        // The server prices the cycle from its own rows; we only say how many months.
        const created = await billingService.checkout({
          planId: chosen.id,
          purpose,
          cycleMonths,
        });
        if (cancelled) return;
        setOrder(created);

        if (created.keyId) {
          setMode("gateway");
        } else {
          // No public key: only a dev box with a signing secret can take this payment.
          const dev = await billingDevService.getStatus();
          if (cancelled) return;
          if (!dev?.enabled) {
            setMode("unavailable");
            setFatalError(
              "Online payment isn't configured on this environment yet. Your order was created but can't be paid here — contact support to settle it.",
            );
          } else if (!dev.hasWebhookSecret) {
            setMode("unavailable");
            setFatalError(
              "The local payment simulator needs a webhook secret to sign with. Set Razorpay:WebhookSecret in kt_backend/KTransport.API/appsettings.Development.json, then restart the API.",
            );
          } else {
            setMode("simulator");
          }
        }
        setStage("ready");
      } catch (e) {
        if (cancelled) return;
        const err = e as ApiError;
        setFatalError(err?.message || "Couldn't start checkout. Please try again.");
        setStage("ready");
      }
    })();

    return () => {
      cancelled = true;
    };
    // cycleMonths is a dependency on purpose: changing the duration is a different purchase,
    // so it must mint a different order rather than repaint the old one's amount.
  }, [planId, purpose, cycleMonths]);

  /**
   * Settled at the gateway — wait for the webhook's grant. Returns the new expiry, or null
   * when it hasn't landed inside the window (the payment is still good, just not applied
   * yet, which the caller reports as "pending" rather than as a failure).
   */
  const awaitGrant = useCallback(async (): Promise<string | null> => {
    const before = expiryRef.current;
    for (let attempt = 0; attempt < 4; attempt++) {
      await wait(attempt === 0 ? 1200 : 1800);
      try {
        const sub = await billingService.getSubscription();
        if (sub.expiresAt !== before) {
          expiryRef.current = sub.expiresAt;
          return sub.expiresAt;
        }
      } catch {
        /* a transient read failure shouldn't abort the wait */
      }
    }
    return null;
  }, []);

  const settle = useCallback(async (paymentRef?: string): Promise<void> => {
    setStage("confirming");
    const expiresAt = await awaitGrant();
    setResult(
      expiresAt
        ? {
            kind: "activated",
            expiresAt,
            paymentRef,
            message: `Payment received — your subscription is active until ${new Date(
              expiresAt,
            ).toLocaleDateString()}.`,
          }
        : {
            kind: "pending",
            paymentRef,
            message:
              "Payment received. Your subscription activates as soon as the gateway confirms it, usually within a minute.",
          },
    );
    setStage("settled");
  }, [awaitGrant]);

  const runSimulator = useCallback(
    async (outcome: SimulatedOutcome, method: PaymentMethod): Promise<void> => {
      if (!order) return;
      setStage("authorizing");
      try {
        const res = await billingDevService.simulatePayment({
          billingOrderId: order.billingOrderId,
          outcome,
          method,
        });
        if (!res.success) {
          setResult({
            kind: "error",
            message: `The simulated webhook was rejected (${res.result}). Check that Razorpay:WebhookSecret matches on the server.`,
          });
          setStage("settled");
          return;
        }
        if (outcome === "failed") {
          setResult({
            kind: "declined",
            message:
              "The payment was declined. The order is marked Failed and nothing was granted — exactly what a real decline does. You can try a different method.",
          });
          setStage("settled");
          return;
        }
        await settle(res.razorpayPaymentId);
      } catch (e) {
        const err = e as ApiError;
        setResult({
          kind: "error",
          message: err?.message || "The payment simulator failed. Is the backend running in Development?",
        });
        setStage("settled");
      }
    },
    [order, settle],
  );

  const runGateway = useCallback(async (): Promise<void> => {
    if (!order) return;
    setStage("authorizing");
    const ready = await loadRazorpayScript();
    if (!ready || !window.Razorpay) {
      setResult({
        kind: "error",
        message: "Couldn't load the payment window. Check your connection and try again.",
      });
      setStage("settled");
      return;
    }

    await new Promise<void>((resolve) => {
      const rzp = new window.Razorpay!({
        key: order.keyId,
        order_id: order.razorpayOrderId,
        amount: order.amount, // paise
        currency: order.currency,
        name: "KTransport",
        description: `${order.planName} subscription`,
        handler: async (resp: RazorpaySuccess) => {
          try {
            await billingService.verify({
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
          } catch {
            /* verify is optimistic; the webhook is authoritative, so ignore its failure */
          }
          await settle(resp.razorpay_payment_id);
          resolve();
        },
        modal: {
          ondismiss: () => {
            setResult({ kind: "dismissed", message: "Checkout was cancelled. No payment was made." });
            setStage("settled");
            resolve();
          },
        },
        theme: { color: "#2F8E86" },
      });
      rzp.open();
    });
  }, [order, settle]);

  const pay = useCallback(
    async (method: PaymentMethod): Promise<void> => {
      if (mode === "gateway") return runGateway();
      if (mode === "simulator") return runSimulator("captured", method);
    },
    [mode, runGateway, runSimulator],
  );

  const decline = useCallback(
    async (method: PaymentMethod): Promise<void> => {
      if (mode === "simulator") return runSimulator("failed", method);
    },
    [mode, runSimulator],
  );

  const retry = useCallback(() => {
    setResult(null);
    setStage("ready");
  }, []);

  return { plan, order, currentExpiry, mode, stage, fatalError, result, pay, decline, retry };
}
