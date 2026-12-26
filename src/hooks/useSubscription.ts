"use client";

import { useCallback, useEffect, useState } from "react";
import { billingService } from "services/billingService";
import { tenantService, TenantUsageDto } from "services/tenantService";
import { ApiError } from "services/baseservice";
import { BillingOrder, BillingPlan, SubscriptionStatus } from "@/types/billing";

// TASK-008 — the logic/state layer for the subscription page: what the tenant is on, what
// they could move to, and what they've paid. It deliberately owns NO payment logic. Paying
// is a destination (/checkout, driven by useCheckoutSession), not something a page-data hook
// reaches into, which is what let the old modal-based flow sprawl across two pages.

export interface UseSubscription {
  subscription: SubscriptionStatus | null;
  plans: BillingPlan[];
  orders: BillingOrder[];
  /**
   * Plan consumption (vehicles / users / month-to-date shipments) from TASK-007's
   * /tenant/usage. Null when it couldn't be read — it is supporting context for the
   * upgrade decision, so a failure here must never block the billing page.
   */
  usage: TenantUsageDto | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useSubscription(): UseSubscription {
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [orders, setOrders] = useState<BillingOrder[]>([]);
  const [usage, setUsage] = useState<TenantUsageDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [sub, pls, ords] = await Promise.all([
        billingService.getSubscription(),
        billingService.getPlans(),
        billingService.getOrders(),
      ]);
      setSubscription(sub);
      setPlans(pls);
      setOrders(ords);
    } catch (e) {
      const err = e as ApiError;
      setError(err?.message || "Failed to load your subscription.");
    } finally {
      setLoading(false);
    }

    // Usage is supplementary context for the upgrade decision, fetched separately so a
    // permission or availability problem here degrades the panel instead of the page.
    try {
      setUsage(await tenantService.getMyUsage());
    } catch {
      setUsage(null);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { subscription, plans, orders, usage, loading, error, refetch };
}
