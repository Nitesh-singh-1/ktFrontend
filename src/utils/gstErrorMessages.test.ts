import { describe, expect, it } from "vitest";
import {
  gstErrorMessage,
  bookingLocationErrorMessage,
  locationStateMismatchMessage,
  GST_ERROR_CODES,
} from "./gstErrorMessages";

describe("gstErrorMessage", () => {
  it("maps a known backend code to friendly copy", () => {
    expect(gstErrorMessage(GST_ERROR_CODES.GST_REGISTRATION_DUPLICATE_GSTIN)).toContain(
      "already exists"
    );
  });

  it("uses the fallback for an unknown code", () => {
    expect(gstErrorMessage("NOPE", "custom fallback")).toBe("custom fallback");
  });

  it("uses the fallback when no code is given", () => {
    expect(gstErrorMessage(undefined, "no code")).toBe("no code");
  });

  it("has a default when neither code nor fallback resolve", () => {
    expect(gstErrorMessage()).toBe("Something went wrong.");
  });
});

describe("bookingLocationErrorMessage", () => {
  it("returns copy for the booking-location codes", () => {
    expect(bookingLocationErrorMessage(GST_ERROR_CODES.BOOKING_LOCATION_REQUIRED)).toContain(
      "booking location"
    );
    expect(bookingLocationErrorMessage(GST_ERROR_CODES.BOOKING_LOCATION_UNLINKED)).toContain(
      "not linked"
    );
  });

  it("returns undefined for any other code", () => {
    expect(bookingLocationErrorMessage(GST_ERROR_CODES.GST_REGISTRATION_IN_USE)).toBeUndefined();
    expect(bookingLocationErrorMessage(undefined)).toBeUndefined();
  });
});

describe("locationStateMismatchMessage", () => {
  it("interpolates the expected state when provided", () => {
    expect(locationStateMismatchMessage("Bihar")).toContain("Pick a Bihar registration");
  });

  it("falls back to the generic message when state is empty", () => {
    expect(locationStateMismatchMessage("  ")).toContain("matching-state registration");
    expect(locationStateMismatchMessage(null)).toContain("matching-state registration");
  });
});
