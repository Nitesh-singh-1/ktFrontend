"use client";

import { useCallback, useEffect, useState } from "react";
import { gstRegistrationService, GstServiceError } from "services/gstRegistrationService";
import { gstErrorMessage } from "@/utils/gstErrorMessages";
import { GstRegistrationProfileDto } from "@/types/gstRegistration";

export function useGstRegistrationProfile(id: number | null | undefined, onDate?: string) {
  const [data, setData] = useState<GstRegistrationProfileDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!id) {
      setData(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const dto = await gstRegistrationService.getProfile(id, onDate);
      setData(dto);
    } catch (e) {
      const err = e as GstServiceError;
      setError(gstErrorMessage(err?.code, err?.message || "Failed to load GST profile."));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id, onDate]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return { data, loading, error, refetch: fetchProfile };
}
