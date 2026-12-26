"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { trackingService } from "services/trackingService";
import { PublicTrackingDto } from "@/types/tms";
import { AlertTriangle, CheckCircle2, MapPin, ArrowRight, Search, Truck } from "lucide-react";
import BrandLogo from "@/app/components/ui/BrandLogo";

export default function PublicTrackingPage() {
  const [lrNo, setLrNo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackingData, setTrackingData] = useState<PublicTrackingDto | null>(null);

  // Auto-search if query param ?lrNo= is present
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const queryLr = params.get("lrNo") || params.get("lr") || params.get("no");
      if (queryLr) {
        setLrNo(queryLr);
        handleTrack(queryLr);
      }
    }
  }, []);

  const handleTrack = async (searchLr: string) => {
    if (!searchLr.trim()) {
      setError("Please enter a valid Waybill / Consignment / GR Number.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setTrackingData(null);
      const res = await trackingService.getPublicTracking(searchLr.trim());
      if (res && res.trackingNumber) {
        setTrackingData(res);
      } else {
        setError(`No tracking record found for "${searchLr}". Please verify your Waybill number.`);
      }
    } catch (err: any) {
      console.error("Tracking error:", err);
      setError(err?.message || `Unable to locate consignment "${searchLr}". Please check the number.`);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleTrack(lrNo);
  };

  return (
    <div className="min-h-screen bg-fp-background text-fp-text-primary flex flex-col font-sans">
      {/* Top Brand Bar */}
      <header className="bg-fp-surface border-b border-fp-border-light py-3.5 px-6 sm:px-12 flex items-center justify-between shadow-2xs">
        <BrandLogo size="md" variant="auto" name="FleetPulse" tagline="Consignment Tracking Radar" />

        <Link
          href="/login"
          className="px-3.5 py-1.5 bg-fp-background hover:bg-fp-primary-soft text-fp-primary-dark font-semibold border border-fp-border rounded-lg text-xs transition flex items-center gap-1.5"
        >
          <span>Staff Login</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      {/* Hero Search Section */}
      <div className="bg-fp-surface border-b border-fp-border-light py-10 px-6 text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <span className="text-xs uppercase font-bold tracking-widest px-3 py-1 bg-fp-primary-soft text-fp-primary-dark border border-fp-border rounded-full inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-fp-primary" />
            Universal Consignment Tracker
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-fp-text-primary">
            Track Your Consignment in Real-Time
          </h2>
          <p className="text-xs sm:text-sm text-fp-text-secondary max-w-lg mx-auto">
            Enter your Goods Receipt (GR) or Lorry Receipt (LR) number to monitor route dispatch, hub transit, and proof of delivery.
          </p>

          <form onSubmit={handleSubmit} className="pt-2 max-w-lg mx-auto flex gap-2">
            <input
              type="text"
              placeholder="e.g. GR-2026-0001 or LR Number..."
              value={lrNo}
              onChange={(e) => setLrNo(e.target.value)}
              className="flex-1 px-4 py-3 bg-fp-surface text-fp-text-primary rounded-xl text-xs sm:text-sm font-mono font-bold placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary shadow-2xs border border-fp-border"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-xs sm:text-sm shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? "Tracking..." : "Track Now"}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 sm:p-8 space-y-6">
        {/* Error Notice */}
        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-fp-error text-xs font-semibold flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-fp-error shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="p-16 text-center">
            <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-fp-primary mx-auto mb-3" />
            <p className="text-xs text-fp-text-secondary font-medium">Querying consignment satellite timeline...</p>
          </div>
        )}

        {/* Tracking Details & Visual Timeline */}
        {trackingData && !loading && (
          <div className="space-y-6 animate-in fade-in zoom-in duration-200">
            {/* Summary Card */}
            <div className="bg-fp-surface rounded-xl p-6 border border-fp-border-light shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-fp-border-light gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-fp-text-secondary">Waybill / LR Number</div>
                  <div className="text-xl font-mono font-black text-fp-primary">{trackingData.trackingNumber}</div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-3 py-1 bg-blue-50 dark:bg-blue-950/30 text-fp-info border border-blue-200 dark:border-blue-800/40 rounded-lg">
                    {trackingData.currentStatus || "In Transit"}
                  </span>
                </div>
              </div>

              {/* Route & Cargo Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <p className="text-[10px] font-bold text-fp-text-secondary uppercase">Origin Hub</p>
                  <p className="font-bold text-fp-text-primary mt-0.5">{trackingData.fromLocation || "Origin Station"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-fp-text-secondary uppercase">Destination</p>
                  <p className="font-bold text-fp-text-primary mt-0.5">{trackingData.toLocation || "Destination City"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-fp-text-secondary uppercase">Booking Date</p>
                  <p className="font-semibold text-fp-text-primary mt-0.5">{trackingData.bookingDate ? trackingData.bookingDate.split("T")[0] : "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-fp-text-secondary uppercase">Total Packages</p>
                  <p className="font-bold text-fp-text-primary mt-0.5">{trackingData.totalPackages || 1} PKGS ({trackingData.totalWeightKg || 0} Kg)</p>
                </div>
              </div>

              {/* Delivery Receipt Details if Delivered */}
              {trackingData.deliveredToPerson && (
                <div className="p-3 bg-fp-primary-soft rounded-xl border border-fp-success/30 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-fp-success shrink-0" />
                    <div>
                      <span className="font-bold text-fp-success">Delivered Successfully</span>
                      <p className="text-[11px] text-fp-primary-dark mt-0.5">
                        Received by: <span className="font-bold">{trackingData.deliveredToPerson}</span>
                      </p>
                    </div>
                  </div>
                  {trackingData.deliveredAt && (
                    <span className="text-[10px] text-fp-success font-mono">
                      {trackingData.deliveredAt.split("T")[0]}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Event Timeline Stepper */}
            <div className="bg-fp-surface rounded-xl p-6 border border-fp-border-light shadow-2xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary flex items-center gap-2 border-b border-fp-border-light pb-3">
                <MapPin className="w-4 h-4 text-fp-info" />
                Waybill Journey & Milestone Audit Log
              </h3>

              {trackingData.timeline && trackingData.timeline.length > 0 ? (
                <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-fp-border-light">
                  {trackingData.timeline.map((event, idx) => (
                    <div key={idx} className="relative group">
                      {/* Node Bullet */}
                      <div
                        className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 bg-white ${
                          event.isCompleted ? "border-fp-info bg-fp-info ring-2 ring-fp-info/20" : "border-fp-border"
                        }`}
                      />

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-fp-text-primary">{event.eventTitle}</span>
                          <span className="text-[10px] text-fp-text-muted font-mono">{event.timestamp ? event.timestamp.split("T")[0] : ""}</span>
                        </div>
                        {event.location && (
                          <p className="text-[11px] text-fp-info font-semibold mt-0.5">
                            Station / Hub: {event.location}
                          </p>
                        )}
                        {event.description && (
                          <p className="text-[11px] text-fp-text-secondary mt-0.5 leading-relaxed">
                            {event.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-fp-text-muted text-xs">
                  Consignment booked and scheduled for dispatch.
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-fp-surface border-t border-fp-border-light py-4 text-center text-xs text-fp-text-muted">
        Enterprise Freight Dispatch System • Powered by FleetPulse TMS
      </footer>
    </div>
  );
}
