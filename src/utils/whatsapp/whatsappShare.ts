import { ShipmentWhatsAppShareDto, WhatsAppShareLinkDto } from "@/types/whatsapp";

// Display order for the share actions, regardless of the order the API returns.
const KIND_ORDER: Record<string, number> = {
  Booking: 0,
  Status: 1,
  Delivered: 2,
  PaymentReminder: 3,
};

/**
 * Returns the share links in a stable, sensible order. Unknown kinds sort last.
 * Null/empty input yields an empty list (never throws).
 */
export function orderShareLinks(
  dto: ShipmentWhatsAppShareDto | null | undefined
): WhatsAppShareLinkDto[] {
  const links = dto?.links ?? [];
  return [...links].sort(
    (a, b) => (KIND_ORDER[a.kind] ?? 99) - (KIND_ORDER[b.kind] ?? 99)
  );
}

/**
 * Human hint shown under each action: who the message goes to, or that WhatsApp
 * will ask the operator to pick a contact when no number is on file.
 */
export function shareRecipientHint(link: WhatsAppShareLinkDto): string {
  return link.toMobile ? `To +${link.toMobile}` : "Pick a contact in WhatsApp";
}

/**
 * Opens a wa.me link. The opener is injectable so this is unit-testable without
 * a DOM; the default opens a new tab with safe rel attributes.
 */
export function openShareLink(
  url: string,
  opener: (u: string) => void = defaultOpener
): void {
  if (!url) return;
  opener(url);
}

function defaultOpener(url: string): void {
  if (typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
