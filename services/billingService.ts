import { baseService, ApiError } from "./baseservice";
import {
  BillingOrder,
  BillingPlan,
  CheckoutPurpose,
  CheckoutResponse,
  DevBillingStatus,
  SimulatePaymentRequest,
  SimulatePaymentResponse,
  SubscriptionStatus,
  PaymentReceipt,
  VerifyResponse,
} from "@/types/billing";

// TASK-008 — tenant subscription billing. One file per backend controller
// (BillingController, api/billing). All calls go through baseService so the
// JWT, 401-refresh, and traceId plumbing apply. Checkout/verify/plans require
// the `billing.subscription.manage` permission (enforced server-side).

export interface CheckoutRequest {
  planId: string;
  purpose: CheckoutPurpose;
  /**
   * Months to buy. The server prices this from its own subscription_plan_cycles row — the
   * client says how long, never how much. Omitted means 1.
   */
  cycleMonths?: number;
  notes?: string;
}

export interface VerifyRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export const billingService = {
  /** GET /api/billing/subscription — the tenant's current plan/status/expiry. */
  getSubscription: () => baseService.get<SubscriptionStatus>("/billing/subscription"),

  /** GET /api/billing/plans — purchasable plans (with ids) for the picker. */
  getPlans: () => baseService.get<BillingPlan[]>("/billing/plans"),

  /** GET /api/billing/orders — billing history (most recent first). */
  getOrders: (status?: string) =>
    baseService.get<BillingOrder[]>(
      `/billing/orders${status ? `?status=${encodeURIComponent(status)}` : ""}`,
    ),

  /** POST /api/billing/checkout — create (or reuse) a Razorpay order. Grants nothing. */
  checkout: (req: CheckoutRequest) => baseService.post<CheckoutResponse>("/billing/checkout", req),

  /** POST /api/billing/verify — optimistic client-callback ack. The webhook is authoritative. */
  verify: (req: VerifyRequest) => baseService.post<VerifyResponse>("/billing/verify", req),

  /** 404s when the order is not this tenant's, or when no payment was ever captured. */
  getReceipt: (orderId: number) => baseService.get<PaymentReceipt>(`/billing/orders/${orderId}/receipt`),
};

// ── Public (pre-signup) + dev-simulator calls ─────────────────────────────────

export const billingPublicService = {
  /** GET /api/billing/public/plans — anonymous plan catalogue for the pricing page. */
  getPublicPlans: () => baseService.get<BillingPlan[]>("/billing/public/plans"),
};

export const billingDevService = {
  /**
   * GET /api/billing/dev/status — is the local payment simulator available?
   * Resolves to null when the backend answers 404, which is what every non-dev
   * environment does, so callers can treat "no simulator" as the normal case.
   */
  getStatus: async (): Promise<DevBillingStatus | null> => {
    try {
      return await baseService.get<DevBillingStatus>("/billing/dev/status");
    } catch (e) {
      const err = e as ApiError;
      if (err?.status === 404 || err?.status === 403) return null;
      return null; // never let a probe break checkout
    }
  },

  /** POST /api/billing/dev/simulate-payment — signs + ingests a real webhook. DEV ONLY. */
  simulatePayment: (req: SimulatePaymentRequest) =>
    baseService.post<SimulatePaymentResponse>("/billing/dev/simulate-payment", req),
};
