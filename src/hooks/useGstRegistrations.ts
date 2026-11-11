"use client";

import { useCallback, useEffect, useState } from "react";
import { gstRegistrationService, GstServiceError } from "services/gstRegistrationService";
import { gstErrorMessage } from "@/utils/gstErrorMessages";
import { GstRegistrationDto } from "@/types/gstRegistration";

export function useGstRegistrations() {
  const [data, setData] = useState<GstRegistrationDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const list = await gstRegistrationService.list();
      setData(list);
    } catch (e) {
      const err = e as GstServiceError;
      setError(gstErrorMessage(err?.code, err?.message || "Failed to load GST registrations."));
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return { data, loading, error, refetch: fetchAll };
}
