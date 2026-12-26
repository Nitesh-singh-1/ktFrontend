// Pure, framework-free validation for the checkout page's instrument fields.
//
// IMPORTANT — scope. These helpers exist so the checkout page can behave like a real
// payment screen (brand detection, inline errors, a live card preview) WITHOUT ever
// transmitting an instrument. In simulator mode the values stay in component state and are
// discarded; only the method name ("card" / "upi" / …) is sent to the backend. With a live
// Razorpay key the card fields are never rendered at all — Razorpay Checkout collects them,
// because accepting a PAN on our own origin would put this app in PCI-DSS SAQ-D scope.

export type CardBrand = "visa" | "mastercard" | "amex" | "rupay" | "discover" | "unknown";

export interface CardBrandMeta {
  brand: CardBrand;
  label: string;
  /** Digit groups used for display spacing, e.g. [4,4,4,4] → "4111 1111 1111 1111". */
  groups: number[];
  /** Accepted PAN lengths for this brand. */
  lengths: number[];
  cvvLength: number;
}

const BRANDS: Record<CardBrand, CardBrandMeta> = {
  visa: { brand: "visa", label: "Visa", groups: [4, 4, 4, 4], lengths: [16], cvvLength: 3 },
  mastercard: { brand: "mastercard", label: "Mastercard", groups: [4, 4, 4, 4], lengths: [16], cvvLength: 3 },
  amex: { brand: "amex", label: "American Express", groups: [4, 6, 5], lengths: [15], cvvLength: 4 },
  rupay: { brand: "rupay", label: "RuPay", groups: [4, 4, 4, 4], lengths: [16], cvvLength: 3 },
  discover: { brand: "discover", label: "Discover", groups: [4, 4, 4, 4], lengths: [16], cvvLength: 3 },
  unknown: { brand: "unknown", label: "Card", groups: [4, 4, 4, 4], lengths: [16, 19], cvvLength: 3 },
};

/** Strip everything that isn't a digit. Safe on partial input. */
export function digitsOnly(value: string): string {
  return (value || "").replace(/\D+/g, "");
}

/**
 * Identify the scheme from the leading digits. Deliberately prefix-based (the same approach
 * the gateways' own widgets use) so the UI can react while the user is still typing.
 */
export function detectCardBrand(value: string): CardBrandMeta {
  const n = digitsOnly(value);
  if (!n) return BRANDS.unknown;
  if (/^4/.test(n)) return BRANDS.visa;
  if (/^3[47]/.test(n)) return BRANDS.amex;
  // Discover's 6011 / 644-649 are matched first because they are the more specific prefixes;
  // the wider 60 / 65 ranges then fall to RuPay, which is the right call in an Indian TMS.
  if (/^6(011|4[4-9])/.test(n)) return BRANDS.discover;
  if (/^(60|65|81|82|508)/.test(n)) return BRANDS.rupay;
  if (/^(5[1-5]|2[2-7])/.test(n)) return BRANDS.mastercard;
  return BRANDS.unknown;
}

/** Luhn mod-10 checksum — the same check every gateway runs before it talks to the network. */
export function luhnCheck(value: string): boolean {
  const n = digitsOnly(value);
  if (n.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = n.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Space-group a (possibly partial) PAN per its brand, and cap it at the brand's max length. */
export function formatCardNumber(value: string): string {
  const meta = detectCardBrand(value);
  const max = Math.max(...meta.lengths);
  const n = digitsOnly(value).slice(0, max);
  const out: string[] = [];
  let i = 0;
  for (const size of meta.groups) {
    if (i >= n.length) break;
    out.push(n.slice(i, i + size));
    i += size;
  }
  if (i < n.length) out.push(n.slice(i));
  return out.join(" ");
}

/** "0924" / "09/24" / "9/2024" → "09/24". Returns the input's digits when still too short. */
/**
 * Keeps a half-typed month inside 01-12 so the field can never hold a month that does
 * not exist. Clamping beats rejecting here: a card's month is always two digits, so the
 * only thing a value like "99" can be is a typo, and snapping it to "12" keeps the
 * caret moving instead of silently swallowing the keystroke.
 */
function clampMonth(mm: string): string {
  if (mm === "00") return "01";
  const n = Number(mm);
  return n > 12 ? "12" : mm;
}

export function formatExpiry(value: string): string {
  const n = digitsOnly(value).slice(0, 6);
  if (n.length === 0) return "";

  let month: string;
  let rest: string;
  if (/[2-9]/.test(n[0])) {
    // A leading 2-9 cannot begin a month, so it IS the month ("4" → "04/", "225" → "02/25").
    month = `0${n[0]}`;
    rest = n.slice(1);
  } else {
    // "0" and "1" are both live prefixes — wait for the second digit before committing.
    if (n.length === 1) return n;
    month = clampMonth(n.slice(0, 2));
    rest = n.slice(2);
  }

  // A pasted four-digit year arrives as "2026"; keep the century off the face of the field.
  const yy = rest.length > 2 ? rest.slice(2, 4) : rest;
  return yy ? `${month}/${yy}` : `${month}/`;
}

/**
 * The name as it can actually be embossed on a card: letters, spaces, and the three
 * punctuation marks that appear in real names. Digits and symbols are not "invalid
 * input" to be reported later — they cannot occur, so they never enter the field.
 *
 * Note this is deliberately ASCII. Card tracks are ASCII, so an accented name is
 * embossed transliterated, and the gateway wants what is on the card.
 */
export function sanitizeCardHolder(value: string): string {
  return (value || "")
    // Any whitespace becomes a plain space FIRST, so a name pasted across a tab or a line
    // break still separates into words instead of fusing into one.
    .replace(/\s+/g, " ")
    .replace(/[^A-Za-z .'-]+/g, "")
    // One space between words, and none at the front — but a single trailing space has to
    // survive, otherwise the space bar does nothing between first and last name.
    .replace(/ {2,}/g, " ")
    .replace(/^ +/, "")
    .slice(0, 40);
}

/**
 * A UPI address is `handle@bank`. Spaces and symbols outside that alphabet are never
 * part of one, and a second "@" cannot be either, so none of them are accepted.
 */
export function sanitizeVpa(value: string): string {
  const cleaned = (value || "").replace(/[^A-Za-z0-9.\-_@]+/g, "").slice(0, 100);
  const at = cleaned.indexOf("@");
  if (at === -1) return cleaned;
  return cleaned.slice(0, at + 1) + cleaned.slice(at + 1).replace(/@/g, "");
}

export interface FieldResult {
  valid: boolean;
  /** User-facing message; empty when valid. Phrased as the fix, not the failure. */
  error: string;
}

const ok: FieldResult = { valid: true, error: "" };
const bad = (error: string): FieldResult => ({ valid: false, error });

export function validateCardNumber(value: string): FieldResult {
  const n = digitsOnly(value);
  if (!n) return bad("Enter the 16-digit number printed on the card.");
  const meta = detectCardBrand(n);
  if (!meta.lengths.includes(n.length)) {
    const expected = meta.lengths.join(" or ");
    return bad(`${meta.label} numbers are ${expected} digits — this one has ${n.length}.`);
  }
  if (!luhnCheck(n)) return bad("That card number doesn't check out. Re-read the digits.");
  return ok;
}

export function validateExpiry(value: string, now: Date = new Date()): FieldResult {
  const n = digitsOnly(value);
  if (n.length < 4) return bad("Enter the expiry as MM/YY.");
  const mm = Number(n.slice(0, 2));
  if (mm < 1 || mm > 12) return bad("Month must be between 01 and 12.");
  const rawYear = n.length >= 6 ? Number(n.slice(2, 6)) : 2000 + Number(n.slice(2, 4));
  // Last instant of the expiry month — a card is valid through the whole month printed.
  const expires = new Date(rawYear, mm, 1);
  const floor = new Date(now.getFullYear(), now.getMonth(), 1);
  if (expires <= floor) return bad("That card has expired.");
  if (rawYear > now.getFullYear() + 25) return bad("Check the expiry year.");
  return ok;
}

export function validateCvv(value: string, brand: CardBrand = "unknown"): FieldResult {
  const n = digitsOnly(value);
  const want = BRANDS[brand]?.cvvLength ?? 3;
  if (!n) return bad(`Enter the ${want}-digit code from the back of the card.`);
  if (n.length !== want) return bad(`${BRANDS[brand]?.label ?? "This card"} uses a ${want}-digit code.`);
  return ok;
}

export function validateCardHolder(value: string): FieldResult {
  const v = (value || "").trim();
  if (v.length < 2) return bad("Enter the name exactly as it appears on the card.");
  if (!/^[A-Za-z][A-Za-z .'-]*$/.test(v)) return bad("Use letters only — no digits or symbols.");
  return ok;
}

/** UPI VPA: handle@psp. Deliberately permissive on the handle, strict on the shape. */
export function validateVpa(value: string): FieldResult {
  const v = (value || "").trim();
  if (!v) return bad("Enter your UPI ID, e.g. name@okhdfcbank.");
  if (!/^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z][a-zA-Z0-9.\-]{1,32}$/.test(v)) {
    return bad("A UPI ID looks like name@bank — check the part after the @.");
  }
  return ok;
}

/** Mask all but the last four, for the stored-reference line and the card preview. */
export function maskCardNumber(value: string): string {
  const n = digitsOnly(value);
  if (n.length < 4) return "•••• •••• •••• ••••";
  return `•••• •••• •••• ${n.slice(-4)}`;
}

/** The live card-face number: typed digits, dots for the rest, grouped per brand. */
export function cardFaceDigits(value: string): string {
  const meta = detectCardBrand(value);
  const want = meta.lengths[0];
  const n = digitsOnly(value).slice(0, want).padEnd(want, "•");
  const out: string[] = [];
  let i = 0;
  for (const size of meta.groups) {
    out.push(n.slice(i, i + size));
    i += size;
  }
  return out.filter(Boolean).join(" ");
}
