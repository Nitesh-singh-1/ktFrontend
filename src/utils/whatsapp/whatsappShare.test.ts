import { describe, expect, it, vi } from "vitest";
import { orderShareLinks, shareRecipientHint, openShareLink } from "./whatsappShare";
import { ShipmentWhatsAppShareDto, WhatsAppShareLinkDto } from "@/types/whatsapp";

const link = (kind: string, extra: Partial<WhatsAppShareLinkDto> = {}): WhatsAppShareLinkDto => ({
  kind,
  label: kind,
  toMobile: null,
  message: "m",
  url: `https://wa.me/?text=${kind}`,
  ...extra,
});

const dto = (links: WhatsAppShareLinkDto[]): ShipmentWhatsAppShareDto => ({
  shipmentId: 1,
  shipmentNo: "GR-1",
  trackingUrl: null,
  links,
});

describe("orderShareLinks", () => {
  it("orders booking → status → delivered → payment, unknown kinds last", () => {
    const d = dto([link("PaymentReminder"), link("Zzz"), link("Status"), link("Delivered"), link("Booking")]);
    expect(orderShareLinks(d).map((l) => l.kind)).toEqual([
      "Booking",
      "Status",
      "Delivered",
      "PaymentReminder",
      "Zzz",
    ]);
  });

  it("returns [] for null / undefined / empty", () => {
    expect(orderShareLinks(null)).toEqual([]);
    expect(orderShareLinks(undefined)).toEqual([]);
    expect(orderShareLinks(dto([]))).toEqual([]);
  });

  it("does not mutate the source links array", () => {
    const links = [link("Status"), link("Booking")];
    orderShareLinks(dto(links));
    expect(links.map((l) => l.kind)).toEqual(["Status", "Booking"]);
  });
});

describe("shareRecipientHint", () => {
  it("names the recipient number when present", () => {
    expect(shareRecipientHint(link("Status", { toMobile: "919876543210" }))).toBe("To +919876543210");
  });

  it("falls back to the contact picker when there is no number", () => {
    expect(shareRecipientHint(link("Status", { toMobile: null }))).toBe("Pick a contact in WhatsApp");
  });
});

describe("openShareLink", () => {
  it("opens the given url via the injected opener", () => {
    const opener = vi.fn();
    openShareLink("https://wa.me/919?text=hi", opener);
    expect(opener).toHaveBeenCalledWith("https://wa.me/919?text=hi");
  });

  it("does nothing for an empty url", () => {
    const opener = vi.fn();
    openShareLink("", opener);
    expect(opener).not.toHaveBeenCalled();
  });
});
