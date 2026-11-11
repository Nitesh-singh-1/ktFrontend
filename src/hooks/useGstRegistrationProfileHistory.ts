"use client";

import { useCallback, useEffect, useState } from "react";
import { gstRegistrationService, GstServiceError } from "services/gstRegistrationService";
import { gstErrorMessage } from "@/utils/gstErrorMessages";
import { GstRegistrationProfileDto } from "@/types/gstRegistration";

export function useGstRegistrationProfileHistory(id: number | null | undefined) {
  const [data, setData] = useState<GstRegistrationProfileDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!id) {
      setData([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const list = await gstRegistrationService.getProfileHistory(id);
      setData(list);
    } catch (e) {
      const err = e as GstServiceError;
      setError(gstErrorMessage(err?.code, err?.message || "Failed to load profile history."));
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return { data, loading, error, refetch: fetchHistory };
}
