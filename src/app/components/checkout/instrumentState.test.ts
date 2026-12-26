import { describe, expect, it } from "vitest";
import {
  EMPTY_INSTRUMENT,
  fieldsFor,
  InstrumentState,
  instrumentErrors,
  isInstrumentReady,
} from "./instrumentState";

const goodCard: InstrumentState = {
  ...EMPTY_INSTRUMENT,
  cardNumber: "4111 1111 1111 1111",
  cardHolder: "Nitesh Singh",
  expiry: "09/30",
  cvv: "327",
};

describe("instrumentErrors", () => {
  it("passes a complete card", () => {
    expect(instrumentErrors("card", goodCard)).toEqual({});
    expect(isInstrumentReady("card", goodCard)).toBe(true);
  });

  it("flags every empty card field at once", () => {
    const errors = instrumentErrors("card", EMPTY_INSTRUMENT);
    expect(Object.keys(errors).sort()).toEqual(["cardHolder", "cardNumber", "cvv", "expiry"]);
  });

  it("checks the CVV length against the detected scheme", () => {
    const amex: InstrumentState = { ...goodCard, cardNumber: "3782 822463 10005", cvv: "327" };
    expect(instrumentErrors("card", amex).cvv).toBeTruthy();
    expect(instrumentErrors("card", { ...amex, cvv: "3271" })).toEqual({});
  });

  it("ignores fields the chosen method doesn't use", () => {
    // A junk card number must not block a UPI payment.
    const upi: InstrumentState = { ...EMPTY_INSTRUMENT, cardNumber: "9999", vpa: "nitesh@ybl" };
    expect(instrumentErrors("upi", upi)).toEqual({});
  });

  it("requires a bank for netbanking and a wallet for wallet", () => {
    expect(instrumentErrors("netbanking", EMPTY_INSTRUMENT).bank).toBeTruthy();
    expect(instrumentErrors("netbanking", { ...EMPTY_INSTRUMENT, bank: "HDFC" })).toEqual({});
    expect(instrumentErrors("wallet", EMPTY_INSTRUMENT).wallet).toBeTruthy();
    expect(instrumentErrors("wallet", { ...EMPTY_INSTRUMENT, wallet: "paytm" })).toEqual({});
  });
});

describe("fieldsFor", () => {
  it("lists only the method's own fields", () => {
    expect(fieldsFor("card")).toEqual(["cardNumber", "cardHolder", "expiry", "cvv"]);
    expect(fieldsFor("upi")).toEqual(["vpa"]);
    expect(fieldsFor("netbanking")).toEqual(["bank"]);
    expect(fieldsFor("wallet")).toEqual(["wallet"]);
  });
});
