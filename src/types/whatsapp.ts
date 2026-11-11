// Mirrors the backend ShipmentWhatsAppShareDto (GET /api/shipment/{id}/whatsapp-share).
// Free WhatsApp click-to-chat (wa.me) links — no messaging API, no per-message cost.

export interface WhatsAppShareLinkDto {
  /** Booking | Status | Delivered | PaymentReminder */
  kind: string;
  /** Button caption, e.g. "Send booking + tracking to consignee". */
  label: string;
  /** Normalised recipient number, or null when WhatsApp's contact picker is used. */
  toMobile: string | null;
  /** The plain-text message that will be pre-filled in WhatsApp. */
  message: string;
  /** The wa.me deep link to open. */
  url: string;
}

export interface ShipmentWhatsAppShareDto {
  shipmentId: number;
  shipmentNo: string;
  trackingUrl: string | null;
  links: WhatsAppShareLinkDto[];
}
