import { baseService } from "./baseservice";
import { ShipmentPayment } from "@/types/payment";

export const paymentsService = {
  /** All money-in events for a bilty (GR), newest first. */
  getForShipment: (shipmentId: number): Promise<ShipmentPayment[]> =>
    baseService.get<ShipmentPayment[]>(`/shipment/${shipmentId}/payments`),

  /** Reverse one payment (full restore). Returns the backend's {success, message}. */
  reverse: (paymentId: number, reason: string): Promise<{ success: boolean; message: string }> =>
    baseService.post<{ success: boolean; message: string }>(`/payment/${paymentId}/reverse`, { reason }),
};
