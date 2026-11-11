import { baseService } from "./baseservice";
import { ShipmentWhatsAppShareDto } from "@/types/whatsapp";

export const shipmentShareService = {
  /**
   * Fetch ready-to-use WhatsApp click-to-chat links for a shipment
   * (booking / status / delivery / payment reminder). The endpoint returns the
   * DTO directly (not the {success,data} envelope), same as trackingService.
   */
  getWhatsAppShareLinks: async (shipmentId: number): Promise<ShipmentWhatsAppShareDto> => {
    return baseService.get<ShipmentWhatsAppShareDto>(`/shipment/${shipmentId}/whatsapp-share`);
  },
};
