"use client";

import React, { useState } from "react";
import { MessageCircle, ChevronDown, Loader2 } from "lucide-react";
import { shipmentShareService } from "services/shipmentShareService";
import { ShipmentWhatsAppShareDto } from "@/types/whatsapp";
import {
  orderShareLinks,
  shareRecipientHint,
  openShareLink,
} from "@/utils/whatsapp/whatsappShare";

interface Props {
  shipmentId: number;
}

/**
 * "Share on WhatsApp" dropdown for a shipment. Fetches free wa.me click-to-chat
 * links on first open and opens WhatsApp with the message pre-filled — no
 * messaging API, no cost. The ordering / recipient-hint / open logic lives in
 * the unit-tested util; this component is a thin shell.
 */
export default function WhatsAppShareMenu({ shipmentId }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ShipmentWhatsAppShareDto | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await shipmentShareService.getWhatsAppShareLinks(shipmentId);
      setData(res);
    } catch {
      setError("Couldn't load WhatsApp links.");
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !data && !loading) void load();
  };

  const links = orderShareLinks(data);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        className="px-4 py-2.5 bg-[#25D366] hover:bg-[#1FB457] text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        <span>Share on WhatsApp</span>
        <ChevronDown className="w-3.5 h-3.5" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 bg-fp-surface border border-fp-border rounded-xl shadow-lg z-20 p-1.5">
            {loading && (
              <div className="flex items-center gap-2 px-3 py-3 text-xs text-fp-text-secondary">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading…
              </div>
            )}

            {error && (
              <div className="px-3 py-3 text-xs text-red-600">
                {error}{" "}
                <button type="button" onClick={() => void load()} className="underline cursor-pointer">
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && links.length === 0 && (
              <div className="px-3 py-3 text-xs text-fp-text-secondary">No share actions available.</div>
            )}

            {!loading &&
              !error &&
              links.map((link) => (
                <button
                  key={link.kind}
                  type="button"
                  onClick={() => {
                    openShareLink(link.url);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-fp-primary-soft transition flex items-start gap-2.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#25D366] mt-0.5 shrink-0" />
                  <span className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{link.label}</span>
                    <span className="text-[10px] text-fp-text-secondary">{shareRecipientHint(link)}</span>
                  </span>
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
