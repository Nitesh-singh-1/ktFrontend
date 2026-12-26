// The instrument the customer is entering on /checkout, plus its validation.
//
// This state NEVER leaves the browser. It exists so the simulator-mode checkout behaves
// like a real payment screen — scheme detection, inline errors, a disabled Pay button until
// the form is sound. Only the method name is sent to the server. With a live Razorpay key
// none of these fields are rendered: Razorpay Checkout collects the instrument, because
// accepting a PAN on our own origin would drag this app into PCI-DSS SAQ-D scope.

import { PaymentMethod } from "@/hooks/useCheckoutSession";
import {
  detectCardBrand,
  validateCardHolder,
  validateCardNumber,
  validateCvv,
  validateExpiry,
  validateVpa,
} from "@/utils/cardValidation";

export interface InstrumentState {
  cardNumber: string;
  cardHolder: string;
  expiry: string;
  cvv: string;
  vpa: string;
  bank: string;
  wallet: string;
}

export const EMPTY_INSTRUMENT: InstrumentState = {
  cardNumber: "",
  cardHolder: "",
  expiry: "",
  cvv: "",
  vpa: "",
  bank: "",
  wallet: "",
};

export type InstrumentErrors = Partial<Record<keyof InstrumentState, string>>;

/** The banks Razorpay's netbanking page lists first for Indian merchants. */
export const BANKS: { code: string; name: string }[] = [
  { code: "HDFC", name: "HDFC Bank" },
  { code: "ICIC", name: "ICICI Bank" },
  { code: "SBIN", name: "State Bank of India" },
  { code: "UTIB", name: "Axis Bank" },
  { code: "KKBK", name: "Kotak Mahindra Bank" },
  { code: "PUNB", name: "Punjab National Bank" },
  { code: "BARB", name: "Bank of Baroda" },
  { code: "YESB", name: "Yes Bank" },
  { code: "INDB", name: "IndusInd Bank" },
  { code: "IDFB", name: "IDFC First Bank" },
];

export const WALLETS: { code: string; name: string }[] = [
  { code: "paytm", name: "Paytm" },
  { code: "phonepe", name: "PhonePe" },
  { code: "amazonpay", name: "Amazon Pay" },
  { code: "mobikwik", name: "MobiKwik" },
  { code: "freecharge", name: "Freecharge" },
];

/** Common UPI handles, offered as one-tap suffixes under the VPA field. */
export const UPI_HANDLES = ["@okhdfcbank", "@okicici", "@oksbi", "@ybl", "@paytm", "@apl"];

/**
 * Validate only the fields the chosen method actually uses. Returns an empty object when
 * the instrument is ready to pay with.
 */
export function instrumentErrors(method: PaymentMethod, s: InstrumentState): InstrumentErrors {
  const errors: InstrumentErrors = {};

  if (method === "card") {
    const number = validateCardNumber(s.cardNumber);
    if (!number.valid) errors.cardNumber = number.error;

    const holder = validateCardHolder(s.cardHolder);
    if (!holder.valid) errors.cardHolder = holder.error;

    const expiry = validateExpiry(s.expiry);
    if (!expiry.valid) errors.expiry = expiry.error;

    // The CVV length depends on the scheme, so it is validated against the detected brand.
    const cvv = validateCvv(s.cvv, detectCardBrand(s.cardNumber).brand);
    if (!cvv.valid) errors.cvv = cvv.error;
  }

  if (method === "upi") {
    const vpa = validateVpa(s.vpa);
    if (!vpa.valid) errors.vpa = vpa.error;
  }

  if (method === "netbanking" && !s.bank) {
    errors.bank = "Choose the bank you want to pay from.";
  }

  if (method === "wallet" && !s.wallet) {
    errors.wallet = "Choose a wallet.";
  }

  return errors;
}

export function isInstrumentReady(method: PaymentMethod, s: InstrumentState): boolean {
  return Object.keys(instrumentErrors(method, s)).length === 0;
}

/** The fields a given method shows — used to decide which errors to reveal on submit. */
export function fieldsFor(method: PaymentMethod): (keyof InstrumentState)[] {
  switch (method) {
    case "card":
      return ["cardNumber", "cardHolder", "expiry", "cvv"];
    case "upi":
      return ["vpa"];
    case "netbanking":
      return ["bank"];
    case "wallet":
      return ["wallet"];
  }
}
