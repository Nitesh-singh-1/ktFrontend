// TASK-034 — GST Registration frontend types
// Mirrors the DTOs declared in `.agent/contracts/TASK-033-gst-registration.yaml`.

export const PLACEHOLDER_STATE_CODE = "00";

export type GtaTaxScheme = "NotApplicable" | "Fcm5NoItc" | "Fcm12WithItc" | "Rcm";

export interface GstRegistrationProfileDto {
  id: string;
  gstRegistrationId: number;
  gstin?: string | null;
  gstRegistered: boolean;
  isGta: boolean;
  issuesConsignmentNote: boolean;
  gtaTaxScheme: GtaTaxScheme;
  effectiveFrom: string; // ISO date
  effectiveTo?: string | null;
}

export interface GstRegistrationDto {
  id: number;
  tenantId: string;
  name: string;
  state: string;
  stateCode: string;
  address?: string | null;
  pincode?: string | null;
  isPrincipal: boolean;
  isActive: boolean;
  activeProfile?: GstRegistrationProfileDto | null;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface UpsertGstRegistrationProfileRequest {
  gstin?: string | null;
  gstRegistered: boolean;
  isGta?: boolean;
  issuesConsignmentNote?: boolean;
  gtaTaxScheme: GtaTaxScheme;
  effectiveFrom?: string | null;
}

export interface CreateGstRegistrationRequest {
  name: string;
  state: string;
  stateCode: string;
  address?: string | null;
  pincode?: string | null;
  isPrincipal?: boolean;
  initialProfile?: UpsertGstRegistrationProfileRequest | null;
}

export interface UpdateGstRegistrationRequest {
  name?: string;
  address?: string | null;
  pincode?: string | null;
  isActive?: boolean;
}

export interface SetLocationRegistrationResponse {
  locationId: number;
  gstRegistrationId: number | null;
}

export interface SetUserHomeLocationResponse {
  userId: number;
  homeLocationId: number | null;
}

/**
 * Convenience display for the GTA tax scheme segmented picker.
 * Keep in sync with the enum returned by TASK-033.
 */
export const GTA_TAX_SCHEME_OPTIONS: Array<{ value: GtaTaxScheme; label: string; sublabel: string }> = [
  { value: "NotApplicable", label: "Not Applicable", sublabel: "Not a GTA" },
  { value: "Fcm5NoItc", label: "5% FCM", sublabel: "Forward charge, no ITC" },
  { value: "Fcm12WithItc", label: "12% FCM", sublabel: "Forward charge, with ITC" },
  { value: "Rcm", label: "RCM", sublabel: "Reverse charge by consignee" },
];
