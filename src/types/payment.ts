// One money-in event against a bilty (GR), mirrored from the backend ShipmentPaymentDto.
export interface ShipmentPayment {
  id: number;
  shipmentId: number;
  amount: number;
  paymentMode?: string | null;
  referenceNo?: string | null;
  paymentDate: string;
  /** Raw enum name: Receipt | OnSpot | BillBook | DeliverySettlement | OpeningBackfill. */
  source: string;
  /** Friendly label for display, e.g. "Money Receipt", "Delivery Settlement". */
  sourceLabel: string;
  /** True when this payment can be reversed from the bilty screen (false for Bill Book). */
  canReverseHere: boolean;
  invoiceId?: number | null;
  isReversed: boolean;
  reversedAt?: string | null;
  reversalReason?: string | null;
  createdAt: string;
}
