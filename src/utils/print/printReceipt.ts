import type { PaymentReceipt } from "@/types/billing";
import { generateReceiptTemplate } from "./receiptTemplate";
import { openPrintWindow } from "./printHeader";
import { toast } from "@/context/ToastContext";

/**
 * Opens the receipt in a print window. "Save as PDF" in that dialog produces the
 * downloadable copy, which is why no PDF library is needed here.
 */
export function printReceipt(receipt: PaymentReceipt): void {
  try {
    openPrintWindow(generateReceiptTemplate(receipt));
  } catch (err) {
    console.error("Print receipt error:", err);
    toast.error(err instanceof Error ? err.message : "Could not produce the receipt.");
  }
}
