"use client";

import { useGstRegistrations } from "./useGstRegistrations";
import { PLACEHOLDER_STATE_CODE } from "@/types/gstRegistration";

export type NeedsGstSetupReason =
  | "no-registration"
  | "placeholder-state"
  | "no-profile"
  | null;

export interface NeedsGstSetupResult {
  needsSetup: boolean;
  reason: NeedsGstSetupReason;
  principalId: number | null;
  loading: boolean;
}

/**
 * Dashboard banner trigger. Computed from `useGstRegistrations` client-side,
 * so this hook makes no extra network call when both the banner and the
 * settings list page are mounted.
 *
 * Reasons:
 *   - no-registration   : tenant has zero registrations yet
 *   - placeholder-state : the principal still uses the backfill "00" state code
 *   - no-profile        : the principal has no active profile written
 */
export function useNeedsGstSetup(): NeedsGstSetupResult {
  const { data, loading } = useGstRegistrations();

  if (loading) {
    return { needsSetup: false, reason: null, principalId: null, loading: true };
  }

  if (!data || data.length === 0) {
    return { needsSetup: true, reason: "no-registration", principalId: null, loading: false };
  }

  const principal = data.find((r) => r.isPrincipal && r.isActive) || data.find((r) => r.isPrincipal) || null;
  if (!principal) {
    // No principal flagged — treat as "no-registration" so the CTA takes them to the list.
    return { needsSetup: true, reason: "no-registration", principalId: null, loading: false };
  }

  if (principal.stateCode === PLACEHOLDER_STATE_CODE) {
    return { needsSetup: true, reason: "placeholder-state", principalId: principal.id, loading: false };
  }

  if (!principal.activeProfile) {
    return { needsSetup: true, reason: "no-profile", principalId: principal.id, loading: false };
  }

  return { needsSetup: false, reason: null, principalId: principal.id, loading: false };
}
