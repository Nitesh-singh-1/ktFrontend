/**
 * Single source of truth for the legal / contact details shown on the public
 * pages (Terms, Privacy, Refund & Cancellation, Contact).
 *
 * ⚠ PAYMENT-GATEWAY VERIFICATION
 * Razorpay (and every other gateway) cross-checks these details against the
 * registered business. They must be real and must match the entity that owns
 * the settlement bank account. The values marked TODO below are placeholders —
 * fill them in before this goes to production or is submitted for review.
 *
 * Keeping them here, rather than inline in each page, means there is exactly
 * one place to change when the entity, address or support desk changes.
 */

export const COMPANY = {
  /** Trading / product name shown to users. */
  brandName: "FleetPulse",

  /** Registered legal entity name, exactly as on the GST / incorporation certificate. */
  legalName: "TODO — REGISTERED LEGAL ENTITY NAME",

  /** Registered office address, exactly as registered. */
  address: {
    line1: "TODO — BUILDING / STREET",
    line2: "TODO — AREA / LANDMARK",
    city: "TODO — CITY",
    state: "TODO — STATE",
    pincode: "TODO — PIN",
    country: "India",
  },

  /** Support desk. These mailboxes must actually receive mail — a gateway may write to them. */
  email: {
    support: "support@nitsoltech.com",
    privacy: "privacy@nitsoltech.com",
    billing: "billing@nitsoltech.com",
  },

  /** Public contact number, in international format. */
  phone: "TODO — +91 XXXXXXXXXX",

  /** Support hours, shown on the Contact page. */
  supportHours: "Monday to Saturday, 10:00 — 19:00 IST",

  /** Canonical public URL of the product. */
  websiteUrl: "https://fleetpulse.nitsoltech.com",
} as const;

/** True while any placeholder is still unfilled — pages use this to warn instead of showing "TODO". */
export const COMPANY_DETAILS_INCOMPLETE: boolean = JSON.stringify(COMPANY).includes("TODO");

/** Address as a single display string, skipping any unfilled line. */
export function formatCompanyAddress(): string {
  const a = COMPANY.address;
  return [a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`, a.country]
    .filter((part) => part && !part.includes("TODO"))
    .join(", ");
}
