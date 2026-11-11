// TASK-034 — Frontend wrapper over the TASK-033 backend endpoints.
//
// All functions throw a `GstServiceError` carrying `{code, message}` on any
// `{success:false}` backend response. Callers do `try { … } catch (e) { … }`
// and read `e.code` to route to the mapped human string in `gstErrorMessages.ts`.

import { ApiError, baseService } from "./baseservice";
import {
  CreateGstRegistrationRequest,
  GstRegistrationDto,
  GstRegistrationProfileDto,
  SetLocationRegistrationResponse,
  SetUserHomeLocationResponse,
  UpdateGstRegistrationRequest,
  UpsertGstRegistrationProfileRequest,
} from "@/types/gstRegistration";

export class GstServiceError extends Error {
  public readonly code?: string;
  public readonly status?: number;
  public readonly traceId?: string;
  constructor(message: string, opts: { code?: string; status?: number; traceId?: string } = {}) {
    super(message);
    this.name = "GstServiceError";
    this.code = opts.code;
    this.status = opts.status;
    this.traceId = opts.traceId;
  }
}

function rethrow(e: unknown): never {
  if (e instanceof ApiError) {
    throw new GstServiceError(e.message, { code: e.code, status: e.status, traceId: e.traceId });
  }
  if (e instanceof Error) {
    throw new GstServiceError(e.message);
  }
  throw new GstServiceError(String(e ?? "Unknown error"));
}

export const gstRegistrationService = {
  list: async (): Promise<GstRegistrationDto[]> => {
    try {
      const res = await baseService.get<GstRegistrationDto[]>("/gst-registrations");
      return Array.isArray(res) ? res : [];
    } catch (e) {
      rethrow(e);
    }
  },

  get: async (id: number): Promise<GstRegistrationDto> => {
    try {
      return await baseService.get<GstRegistrationDto>(`/gst-registrations/${id}`);
    } catch (e) {
      rethrow(e);
    }
  },

  create: async (req: CreateGstRegistrationRequest): Promise<GstRegistrationDto> => {
    try {
      return await baseService.post<GstRegistrationDto>("/gst-registrations", req);
    } catch (e) {
      rethrow(e);
    }
  },

  update: async (
    id: number,
    patch: UpdateGstRegistrationRequest,
  ): Promise<GstRegistrationDto> => {
    try {
      return await baseService.patch<GstRegistrationDto>(`/gst-registrations/${id}`, patch);
    } catch (e) {
      rethrow(e);
    }
  },

  deactivate: async (id: number): Promise<void> => {
    try {
      await baseService.delete<void>(`/gst-registrations/${id}`);
    } catch (e) {
      rethrow(e);
    }
  },

  makePrincipal: async (id: number): Promise<GstRegistrationDto> => {
    try {
      return await baseService.patch<GstRegistrationDto>(`/gst-registrations/${id}/make-principal`);
    } catch (e) {
      rethrow(e);
    }
  },

  // 404 means "no active profile on that date" (per TASK-033 contract) → surface as null
  // so detail pages can render the "no profile yet" state without a hard error.
  getProfile: async (
    id: number,
    onDate?: string,
  ): Promise<GstRegistrationProfileDto | null> => {
    try {
      const q = onDate ? `?onDate=${encodeURIComponent(onDate)}` : "";
      return await baseService.get<GstRegistrationProfileDto>(`/gst-registrations/${id}/profile${q}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      rethrow(e);
    }
  },

  upsertProfile: async (
    id: number,
    body: UpsertGstRegistrationProfileRequest,
  ): Promise<GstRegistrationProfileDto> => {
    try {
      return await baseService.post<GstRegistrationProfileDto>(`/gst-registrations/${id}/profile`, body);
    } catch (e) {
      rethrow(e);
    }
  },

  getProfileHistory: async (id: number): Promise<GstRegistrationProfileDto[]> => {
    try {
      const res = await baseService.get<GstRegistrationProfileDto[]>(`/gst-registrations/${id}/profile/history`);
      return Array.isArray(res) ? res : [];
    } catch (e) {
      rethrow(e);
    }
  },

  setLocationRegistration: async (
    locationId: number,
    gstRegistrationId: number | null,
  ): Promise<SetLocationRegistrationResponse> => {
    try {
      return await baseService.put<SetLocationRegistrationResponse>(
        `/fleet/locations/${locationId}/gst-registration`,
        { gstRegistrationId },
      );
    } catch (e) {
      rethrow(e);
    }
  },

  setUserHomeLocation: async (
    userId: number,
    homeLocationId: number | null,
  ): Promise<SetUserHomeLocationResponse> => {
    try {
      return await baseService.put<SetUserHomeLocationResponse>(
        `/users/${userId}/home-location`,
        { homeLocationId },
      );
    } catch (e) {
      rethrow(e);
    }
  },
};
