import { describe, expect, it } from "vitest";
import { amount, formatDateOnly, isBalanced, toDateOnly, voucherTypeLabel } from "./accounting";

describe("toDateOnly", () => {
  it("formats as YYYY-MM-DD with zero padding", () => {
    expect(toDateOnly(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toDateOnly(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("uses local calendar date, not UTC", () => {
    // 1 Jan 00:30 local is still 31 Dec in UTC for IST. toISOString() would report the
    // wrong day here, which is the whole reason this helper exists.
    const d = new Date(2027, 0, 1, 0, 30);
    expect(toDateOnly(d)).toBe("2027-01-01");
  });
});

describe("formatDateOnly", () => {
  it("renders a readable date", () => {
    expect(formatDateOnly("2026-03-31")).toContain("2026");
    expect(formatDateOnly("2026-03-31")).toContain("Mar");
  });

  it("accepts a full timestamp by reading only the date part", () => {
    expect(formatDateOnly("2026-03-31T18:30:00Z")).toContain("Mar");
  });

  it("returns a dash for empty input and echoes anything unparseable", () => {
    expect(formatDateOnly(null)).toBe("—");
    expect(formatDateOnly("")).toBe("—");
    expect(formatDateOnly("not a date")).toBe("not a date");
  });
});

describe("amount", () => {
  it("always shows two decimals", () => {
    expect(amount(1000)).toBe("1,000.00");
    expect(amount(0.5)).toBe("0.50");
  });

  it("groups in the Indian system", () => {
    expect(amount(1234567)).toBe("12,34,567.00");
  });

  it("treats null and undefined as zero", () => {
    expect(amount(null)).toBe("0.00");
    expect(amount(undefined)).toBe("0.00");
  });

  it("blanks a zero only when asked", () => {
    expect(amount(0, { blankZero: true })).toBe("");
    expect(amount(0)).toBe("0.00");
    expect(amount(5, { blankZero: true })).toBe("5.00");
  });
});

describe("isBalanced", () => {
  it("accepts equal sides", () => {
    expect(isBalanced(100, 100)).toBe(true);
  });

  it("tolerates float noise but not a real difference", () => {
    // 0.1 + 0.2 === 0.30000000000000004; a strict === would call this out of balance.
    expect(isBalanced(0.1 + 0.2, 0.3)).toBe(true);
    expect(isBalanced(100, 100.01)).toBe(false);
  });

  it("treats a one-paisa gap as out of balance", () => {
    expect(isBalanced(2847.0, 2847.01)).toBe(false);
  });
});

describe("voucherTypeLabel", () => {
  it("splits the PascalCase names the API sends", () => {
    expect(voucherTypeLabel("CreditNote")).toBe("Credit Note");
    expect(voucherTypeLabel("DebitNote")).toBe("Debit Note");
  });

  it("leaves single words alone", () => {
    expect(voucherTypeLabel("Journal")).toBe("Journal");
    expect(voucherTypeLabel("Payment")).toBe("Payment");
  });
});
