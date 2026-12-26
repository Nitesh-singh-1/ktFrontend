"use client";

import React from "react";
import { useSessionHeartbeat } from "@/hooks/useSessionHeartbeat";

/**
 * Zero-DOM wrapper that keeps the signed-in session alive for whatever it wraps.
 *
 * It lives here, rather than inside the dashboard layout, because it is needed on
 * routes outside that layout too. /checkout is the clearest case: it sits in its own
 * route group, and it is the page a user stays on longest — entering card details,
 * waiting on an OTP, sitting on a bank page, retrying after a decline, and switching
 * tabs the whole time. Without the heartbeat the access token simply expired there
 * with no refresh ever attempted, and the logout only surfaced on the next dashboard
 * page, as "session expired" out of nowhere.
 */
export default function SessionWatcher({ children }: { children?: React.ReactNode }) {
  useSessionHeartbeat();
  return <>{children ?? null}</>;
}
