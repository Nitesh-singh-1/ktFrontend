// TASK-034 — Shared mapper from TASK-033 backend error codes to UI copy.
//
// The service layer throws { code, message } on `{success:false}` responses.
// Call sites that want friendly, user-facing wording look it up here instead
// of leaking raw server strings into the UI.

export const GST_ERROR_CODES = {
  GST_REGISTRATION_PRINCIPAL_CONFLICT: "GST_REGISTRATION_PRINCIPAL_CONFLICT",
  GST_REGISTRATION_DUPLICATE_GSTIN: "GST_REGISTRATION_DUPLICATE_GSTIN",
  GST_REGISTRATION_IN_USE: "GST_REGISTRATION_IN_USE",
  GST_REGISTRATION_IS_PRINCIPAL: "GST_REGISTRATION_IS_PRINCIPAL",
  GST_PROFILE_EFFECTIVE_FROM_INVALID: "GST_PROFILE_EFFECTIVE_FROM_INVALID",
  LOCATION_STATE_MISMATCH: "LOCATION_STATE_MISMATCH",
  BOOKING_LOCATION_REQUIRED: "BOOKING_LOCATION_REQUIRED",
  BOOKING_LOCATION_UNLINKED: "BOOKING_LOCATION_UNLINKED",
} as const;

export type GstErrorCode = keyof typeof GST_ERROR_CODES;

const MESSAGES: Record<string, string> = {
  GST_REGISTRATION_PRINCIPAL_CONFLICT:
    "Another registration is already the principal. Promote it from the list instead.",
  GST_REGISTRATION_DUPLICATE_GSTIN:
    "A registration with this GSTIN already exists for your tenant.",
  GST_REGISTRATION_IN_USE:
    "This registration is still linked to one or more locations. Unlink them before deactivating.",
  GST_REGISTRATION_IS_PRINCIPAL:
    "This is the principal registration. Promote another registration first, then deactivate.",
  GST_PROFILE_EFFECTIVE_FROM_INVALID:
    "Effective From must be after the current active profile's effective date.",
  LOCATION_STATE_MISMATCH:
    "This registration's state doesn't match the location's state. Pick a matching-state registration.",
  BOOKING_LOCATION_REQUIRED:
    "Pick a booking location before saving — it determines the GSTIN this bilty is issued under.",
  BOOKING_LOCATION_UNLINKED:
    "This booking location is not linked to a GST Registration. Ask an admin to link it in Settings → Locations.",
};

export function gstErrorMessage(code?: string, fallback?: string): string {
  if (!code) return fallback || "Something went wrong.";
  const msg = MESSAGES[code];
  if (msg) return msg;
  return fallback || "Something went wrong.";
}

/**
 * Narrow helper used by the shipment form — returns a copy string only when
 * the error is one of the "pick a booking location" codes, else undefined.
 */
export function bookingLocationErrorMessage(code?: string): string | undefined {
  if (code === GST_ERROR_CODES.BOOKING_LOCATION_REQUIRED) return MESSAGES.BOOKING_LOCATION_REQUIRED;
  if (code === GST_ERROR_CODES.BOOKING_LOCATION_UNLINKED) return MESSAGES.BOOKING_LOCATION_UNLINKED;
  return undefined;
}

/**
 * Variant of LOCATION_STATE_MISMATCH that interpolates the expected state.
 */
export function locationStateMismatchMessage(expectedState?: string | null): string {
  if (expectedState && expectedState.trim()) {
    return `This registration's state doesn't match the location's state. Pick a ${expectedState} registration.`;
  }
  return MESSAGES.LOCATION_STATE_MISMATCH;
}
