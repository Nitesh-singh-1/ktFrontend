import { describe, expect, it } from "vitest";
import {
  cardFaceDigits,
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
  luhnCheck,
  maskCardNumber,
  validateCardHolder,
  validateCardNumber,
  validateCvv,
  validateExpiry,
  validateVpa,
  sanitizeCardHolder,
  sanitizeVpa,
} from "./cardValidation";

// Test PANs only — these are the public, non-routable numbers published by the schemes
// for exactly this purpose. No real instrument appears in this repository.
const VISA = "4111111111111111";
const MASTERCARD = "5555555555554444";
const AMEX = "378282246310005";
const RUPAY = "6521111111111110"; // Luhn-valid 65-prefixed PAN

describe("detectCardBrand", () => {
  it("identifies the major schemes from their prefix", () => {
    expect(detectCardBrand(VISA).brand).toBe("visa");
    expect(detectCardBrand(MASTERCARD).brand).toBe("mastercard");
    expect(detectCardBrand(AMEX).brand).toBe("amex");
    expect(detectCardBrand("6011111111111117").brand).toBe("discover");
  });

  it("treats 60/65/81/82 as RuPay, which is the Indian reality", () => {
    expect(detectCardBrand("6080").brand).toBe("rupay");
    expect(detectCardBrand("8171").brand).toBe("rupay");
  });

  it("reports unknown for an empty or unrecognised prefix", () => {
    expect(detectCardBrand("").brand).toBe("unknown");
    expect(detectCardBrand("9999").brand).toBe("unknown");
  });

  it("gives Amex a 15-digit length and a 4-digit code", () => {
    const meta = detectCardBrand(AMEX);
    expect(meta.lengths).toEqual([15]);
    expect(meta.cvvLength).toBe(4);
  });
});

describe("luhnCheck", () => {
  it("accepts scheme test numbers", () => {
    expect(luhnCheck(VISA)).toBe(true);
    expect(luhnCheck(MASTERCARD)).toBe(true);
    expect(luhnCheck(AMEX)).toBe(true);
    expect(luhnCheck(RUPAY)).toBe(true);
  });

  it("rejects a single transposed digit", () => {
    expect(luhnCheck("4111111111111112")).toBe(false);
  });

  it("rejects anything too short to be a PAN", () => {
    expect(luhnCheck("4111")).toBe(false);
    expect(luhnCheck("")).toBe(false);
  });
});

describe("formatCardNumber", () => {
  it("groups in fours for a 16-digit card", () => {
    expect(formatCardNumber(VISA)).toBe("4111 1111 1111 1111");
  });

  it("groups 4-6-5 for Amex", () => {
    expect(formatCardNumber(AMEX)).toBe("3782 822463 10005");
  });

  it("formats partial input without padding it", () => {
    expect(formatCardNumber("41111")).toBe("4111 1");
  });

  it("drops non-digits and caps at the brand length", () => {
    expect(formatCardNumber("4111-1111 1111 1111 9999")).toBe("4111 1111 1111 1111");
  });
});

describe("formatExpiry", () => {
  it("inserts the slash", () => {
    expect(formatExpiry("0924")).toBe("09/24");
  });

  it("pads a month that can only be single-digit", () => {
    expect(formatExpiry("4")).toBe("04/");
    expect(formatExpiry("1")).toBe("1");
  });

  it("accepts a four-digit year and keeps the last two", () => {
    expect(formatExpiry("092027")).toBe("09/27");
  });

  it("returns empty for empty input", () => {
    expect(formatExpiry("")).toBe("");
  });
});

describe("validateCardNumber", () => {
  it("accepts a valid PAN", () => {
    expect(validateCardNumber(VISA).valid).toBe(true);
    expect(validateCardNumber("3782 822463 10005").valid).toBe(true);
  });

  it("rejects a wrong-length PAN with the expected length in the message", () => {
    const r = validateCardNumber("411111111111");
    expect(r.valid).toBe(false);
    expect(r.error).toContain("16");
  });

  it("rejects a Luhn failure", () => {
    expect(validateCardNumber("4111111111111112").valid).toBe(false);
  });

  it("rejects empty input", () => {
    expect(validateCardNumber("").valid).toBe(false);
  });
});

describe("validateExpiry", () => {
  const now = new Date(2026, 11, 26); // 26 Dec 2026

  it("accepts a future month", () => {
    expect(validateExpiry("01/27", now).valid).toBe(true);
  });

  it("accepts the current month — a card is good through its printed month", () => {
    expect(validateExpiry("12/26", now).valid).toBe(true);
  });

  it("rejects a past month", () => {
    expect(validateExpiry("11/26", now).valid).toBe(false);
    expect(validateExpiry("09/22", now).valid).toBe(false);
  });

  it("rejects an impossible month", () => {
    expect(validateExpiry("13/28", now).error).toContain("01 and 12");
  });

  it("rejects an incomplete entry", () => {
    expect(validateExpiry("09", now).valid).toBe(false);
  });
});

describe("validateCvv", () => {
  it("wants three digits on a Visa", () => {
    expect(validateCvv("327", "visa").valid).toBe(true);
    expect(validateCvv("32", "visa").valid).toBe(false);
  });

  it("wants four digits on an Amex", () => {
    expect(validateCvv("3271", "amex").valid).toBe(true);
    expect(validateCvv("327", "amex").valid).toBe(false);
  });

  it("rejects empty input", () => {
    expect(validateCvv("", "visa").valid).toBe(false);
  });
});

describe("validateCardHolder", () => {
  it("accepts ordinary names", () => {
    expect(validateCardHolder("Jonathan Michael").valid).toBe(true);
    expect(validateCardHolder("D'Souza").valid).toBe(true);
  });

  it("rejects digits and near-empty input", () => {
    expect(validateCardHolder("R2D2").valid).toBe(false);
    expect(validateCardHolder(" ").valid).toBe(false);
  });
});

describe("validateVpa", () => {
  it("accepts a normal UPI ID", () => {
    expect(validateVpa("nitesh@okhdfcbank").valid).toBe(true);
    expect(validateVpa("9876543210@ybl").valid).toBe(true);
  });

  it("rejects a missing or malformed handle", () => {
    expect(validateVpa("nitesh").valid).toBe(false);
    expect(validateVpa("@ybl").valid).toBe(false);
    expect(validateVpa("nitesh@1").valid).toBe(false);
    expect(validateVpa("").valid).toBe(false);
  });
});

describe("display helpers", () => {
  it("masks everything but the last four", () => {
    expect(maskCardNumber(VISA)).toBe("•••• •••• •••• 1111");
    expect(maskCardNumber("41")).toBe("•••• •••• •••• ••••");
  });

  it("fills the card face with dots as you type", () => {
    expect(cardFaceDigits("4111")).toBe("4111 •••• •••• ••••");
    expect(cardFaceDigits(AMEX)).toBe("3782 822463 10005");
  });
});

// ── Input sanitisers ────────────────────────────────────────────────────────────
// These run on every keystroke, so the field can never *hold* an impossible value.
// The validators above are the backstop; these are the thing that actually stops it.

describe("sanitizeCardHolder", () => {
  it("drops digits", () => {
    expect(sanitizeCardHolder("JOHN4 SMITH9")).toBe("JOHN SMITH");
  });

  it("drops symbols that cannot be embossed", () => {
    expect(sanitizeCardHolder("J@HN #SM!TH$")).toBe("JHN SMTH");
  });

  it("keeps the punctuation that occurs in real names", () => {
    expect(sanitizeCardHolder("MARY-JANE O'NEILL JR.")).toBe("MARY-JANE O'NEILL JR.");
  });

  it("keeps one trailing space so the space bar works between names", () => {
    expect(sanitizeCardHolder("JOHN ")).toBe("JOHN ");
  });

  it("collapses runs of whitespace and refuses a leading space", () => {
    expect(sanitizeCardHolder("   JOHN    SMITH")).toBe("JOHN SMITH");
    expect(sanitizeCardHolder("JOHN\t\nSMITH")).toBe("JOHN SMITH");
  });

  it("caps the length", () => {
    expect(sanitizeCardHolder("A".repeat(80))).toHaveLength(40);
  });

  it("leaves nothing a pasted card number could survive as", () => {
    expect(sanitizeCardHolder("4111 1111 1111 1111")).toBe("");
  });
});

describe("sanitizeVpa", () => {
  it("strips spaces and symbols outside the UPI alphabet", () => {
    expect(sanitizeVpa(" nitesh singh#@ok hdfcbank! ")).toBe("niteshsingh@okhdfcbank");
  });

  it("keeps only the first @", () => {
    expect(sanitizeVpa("name@bank@evil")).toBe("name@bankevil");
  });

  it("preserves the legal punctuation", () => {
    expect(sanitizeVpa("first.last-99_x@okaxis")).toBe("first.last-99_x@okaxis");
  });
});

describe("formatExpiry month clamping", () => {
  it("pads a leading 2-9 into a month", () => {
    expect(formatExpiry("4")).toBe("04/");
    expect(formatExpiry("225")).toBe("02/25");
  });

  it("waits on an ambiguous 0 or 1", () => {
    expect(formatExpiry("0")).toBe("0");
    expect(formatExpiry("1")).toBe("1");
  });

  it("clamps an impossible month instead of holding it", () => {
    expect(formatExpiry("19")).toBe("12/");
    expect(formatExpiry("13")).toBe("12/");
    expect(formatExpiry("00")).toBe("01/");
    // Not a clamp: a leading 9 can only be month 09, so the second digit starts the year.
    expect(formatExpiry("99")).toBe("09/9");
  });

  it("accepts a valid month untouched", () => {
    expect(formatExpiry("1228")).toBe("12/28");
    expect(formatExpiry("0128")).toBe("01/28");
  });

  it("drops the century from a pasted four-digit year", () => {
    expect(formatExpiry("122028")).toBe("12/28");
  });

  it("strips letters and symbols", () => {
    expect(formatExpiry("1a2/b28!")).toBe("12/28");
  });
});
