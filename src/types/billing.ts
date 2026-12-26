// TASK-008 — tenant subscription billing (Razorpay). Shapes mirror
// .agent/contracts/api/razorpay-billing.yaml and contracts/ui/TASK-008-subscription-billing-ui.yaml.
// Money fields here are RUPEES (human-facing); only CheckoutResponse.amount is paise (gateway unit).

export type CheckoutPurpose = "PlanSubscribe" | "PlanRenew" | "PlanUpgrade";

export interface SubscriptionStatus {
  planTier: string;
  planName: string;
  /** None | Active | Trialing | Expired | Suspended */
  status: string;
  expiresAt: string | null;
  isAutoRenew: boolean;
  monthlyPrice: number;
  currency: string;
  lastPaymentAt: string | null;
}

export interface BillingPlan {
  id: string;
  name: string;
  tier: string;
  monthlyPrice: number;
  currency: string;
  isCurrent: boolean;
  /** Purchasable durations. Always at least the 1-month entry. */
  cycles: BillingPlanCycle[];
}

/**
 * One purchasable duration of a plan. Every field is computed server-side from the stored
 * cycle price — the UI must never derive a discount of its own, or the badge could disagree
 * with the amount actually charged. See ADR multi-month-billing-cycles.md.
 */
export interface BillingPlanCycle {
  months: number;
  /** TOTAL for the whole cycle, in rupees. */
  price: number;
  /** price ÷ months, for the "₹X/month" line. */
  pricePerMonth: number;
  /** (monthlyPrice × months) − price. Zero on the 1-month cycle. */
  savings: number;
  /** Whole-number percentage, for the "Save 20%" badge. Zero means show no badge. */
  savingsPercent: number;
}

export interface BillingOrder {
  id: number;
  razorpayOrderId: string;
  purpose: string;
  planName: string;
  amount: number;
  currency: string;
  /** Created | Paid | Failed | Expired */
  status: string;
  createdAt: string;
  paidAt: string | null;
}

export interface CheckoutResponse {
  billingOrderId: number;
  razorpayOrderId: string;
  /** PUBLIC Razorpay key id (never the secret). Empty in Mock mode. */
  /**
   * Public Razorpay key, or null when this environment has no usable gateway key.
   * Null is the signal to fall back to the dev simulator or report payment unavailable —
   * the server withholds the key rather than sending a placeholder Razorpay would reject.
   */
  keyId: string | null;
  /** Amount in paise (Razorpay smallest unit). */
  amount: number;
  currency: string;
  receipt: string;
  planName: string;
  /** Months this order buys, echoed by the server. */
  cycleMonths: number;
}

export interface VerifyResponse {
  acknowledged: boolean;
  orderStatus: string;
  message: string;
}

// ── Dev payment simulator (local testing only) ────────────────────────────────
// Mirrors BillingDevController. In any non-development environment, or whenever the
// Razorpay adapter is Live, the backend answers 404 and the UI simply never offers it.

export interface DevBillingStatus {
  enabled: boolean;
  adapter: string;
  /** True when a public Razorpay key is configured (the real widget can open). */
  hasKeyId: boolean;
  /** False ⇒ the simulator cannot sign a webhook; the UI shows the fix instead of a dead button. */
  hasWebhookSecret: boolean;
}

export type SimulatedOutcome = "captured" | "failed";

export interface SimulatePaymentRequest {
  billingOrderId: number;
  outcome: SimulatedOutcome;
  /** Reuse a previous id to exercise the exactly-once guard. */
  razorpayPaymentId?: string;
  /** Reuse a previous id to exercise duplicate-delivery short-circuiting. */
  eventId?: string;
  method?: string;
}

export interface SimulatePaymentResponse {
  success: boolean;
  /** "Processed" | "Duplicate" | "SignatureInvalid" | "Error" — the real webhook ingest result. */
  result: string;
  razorpayPaymentId: string;
  eventId: string;
  razorpayOrderId: string;
  amount: number;
}

/**
 * Receipt for one captured payment. Mirrors PaymentReceiptDto.
 *
 * A receipt, not a tax invoice: subscription pricing is plan-bundled with no GST
 * component, so there is nothing to itemise as tax and naming it an invoice would
 * misstate the document.
 *
 * It carries transactional facts only. The seller's own legal identity comes from
 * src/app/config/company.ts, which is the single source for it across the policy
 * pages too.
 */
export interface PaymentReceipt {
  receiptNo: string;
  issuedAt: string;
  buyerName: string;
  planName: string;
  planTier: string;
  cycleMonths: number;
  /** The access window bought. Null only for payments captured before it was recorded. */
  periodStart: string | null;
  periodEnd: string | null;
  amount: number;
  currency: string;
  method: string | null;
  paidAt: string | null;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  orderId: number;
  refunded: boolean;
  refundedAmount: number;
}
