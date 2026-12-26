import { COMPANY, COMPANY_DETAILS_INCOMPLETE, formatCompanyAddress } from "@/app/config/company";
import type { PaymentReceipt } from "@/types/billing";

// A payment receipt for a subscription charge.
//
// Deliberately headed "Payment Receipt" and not "Tax Invoice": subscription pricing is
// plan-bundled with no GST component, so there is no tax to itemise, and the two documents
// carry different legal weight. If GST is ever charged on subscriptions this needs a tax
// breakdown, a place of supply and a different title.
//
// Rendered as a self-contained HTML document and handed to the browser's print dialog,
// matching how every other document in this app is produced. That gives a real PDF through
// "Save as PDF" without shipping a PDF library, and it prints identically.

function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function date(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function dateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${date(value)}, ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
}

function cycle(months: number): string {
  if (months === 12) return "1 year";
  if (months === 1) return "1 month";
  return `${months} months`;
}

const METHOD_LABEL: Record<string, string> = {
  card: "Card",
  upi: "UPI",
  netbanking: "Net banking",
  wallet: "Wallet",
  emi: "EMI",
};

export function generateReceiptTemplate(r: PaymentReceipt): string {
  const period =
    r.periodStart && r.periodEnd
      ? `${date(r.periodStart)} — ${date(r.periodEnd)}`
      : // Null only for payments captured before the window was recorded. Saying so is
        // better than printing a period inferred from today's expiry, which a later
        // renewal would have already moved.
        "Not recorded for this payment";

  const sellerBlock = COMPANY_DETAILS_INCOMPLETE
    ? `<p class="muted">${esc(COMPANY.brandName)}</p>`
    : `<p class="strong">${esc(COMPANY.legalName)}</p>
       <p class="muted">${esc(formatCompanyAddress())}</p>
       <p class="muted">${esc(COMPANY.email.billing)}${COMPANY.phone ? " · " + esc(COMPANY.phone) : ""}</p>`;

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" />
<title>Receipt ${esc(r.receiptNo)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Inter', -apple-system, 'Segoe UI', Roboto, sans-serif; color: #111827;
         margin: 0; font-size: 12px; line-height: 1.5; }
  .sheet { max-width: 720px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px;
          border-bottom: 2px solid #2F8E86; padding-bottom: 14px; }
  .brand { font-size: 19px; font-weight: 800; color: #2F8E86; letter-spacing: -0.2px; }
  .doc { text-align: right; }
  .doc h1 { font-size: 13px; margin: 0 0 4px; text-transform: uppercase; letter-spacing: 1.2px; color: #64748B; font-weight: 700; }
  .doc .no { font-family: ui-monospace, 'SF Mono', Menlo, monospace; font-size: 14px; font-weight: 700; }
  .parties { display: flex; gap: 32px; margin: 18px 0 20px; }
  .parties > div { flex: 1; }
  .label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #64748B; font-weight: 700; margin-bottom: 5px; }
  .strong { font-weight: 700; margin: 0 0 2px; }
  .muted { color: #475569; margin: 0 0 2px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th { text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #64748B;
       border-bottom: 1px solid #D9E2E3; padding: 7px 8px; font-weight: 700; }
  td { padding: 11px 8px; border-bottom: 1px solid #E5EAEB; vertical-align: top; }
  .right { text-align: right; }
  .total td { border-bottom: none; border-top: 2px solid #111827; font-size: 14px; font-weight: 800; padding-top: 11px; }
  .meta { margin-top: 20px; border: 1px solid #E5EAEB; border-radius: 8px; overflow: hidden; }
  .meta div { display: flex; justify-content: space-between; gap: 16px; padding: 7px 11px; border-bottom: 1px solid #F1F5F5; }
  .meta div:last-child { border-bottom: none; }
  .meta dt { color: #64748B; }
  .meta dd { margin: 0; font-family: ui-monospace, 'SF Mono', Menlo, monospace; font-size: 11px; text-align: right; word-break: break-all; }
  .note { margin-top: 16px; font-size: 10px; color: #64748B; }
  .refund { margin-top: 14px; padding: 9px 12px; border: 1px solid #F8B4B4; background: #FDF2F2;
            border-radius: 8px; color: #B23C3C; font-size: 11px; }
  .foot { margin-top: 24px; padding-top: 12px; border-top: 1px solid #E5EAEB; font-size: 10px; color: #64748B;
          display: flex; justify-content: space-between; gap: 16px; }
</style></head>
<body><div class="sheet">

  <div class="head">
    <div>
      <div class="brand">${esc(COMPANY.brandName)}</div>
      <div class="muted" style="margin-top:2px">Transport Management System</div>
    </div>
    <div class="doc">
      <h1>Payment Receipt</h1>
      <div class="no">${esc(r.receiptNo)}</div>
      <div class="muted" style="margin-top:3px">${esc(date(r.issuedAt))}</div>
    </div>
  </div>

  <div class="parties">
    <div>
      <div class="label">From</div>
      ${sellerBlock}
    </div>
    <div>
      <div class="label">Billed to</div>
      <p class="strong">${esc(r.buyerName) || "—"}</p>
    </div>
  </div>

  <table>
    <thead><tr>
      <th style="width:52%">Description</th>
      <th style="width:30%">Period of access</th>
      <th class="right" style="width:18%">Amount</th>
    </tr></thead>
    <tbody>
      <tr>
        <td>
          <strong>${esc(r.planName)}</strong>${r.planTier ? ` <span class="muted">(${esc(r.planTier)})</span>` : ""}
          <div class="muted">Subscription — ${esc(cycle(r.cycleMonths))}</div>
        </td>
        <td>${esc(period)}</td>
        <td class="right">${esc(money(r.amount, r.currency))}</td>
      </tr>
      <tr class="total">
        <td colspan="2" class="right">Total paid</td>
        <td class="right">${esc(money(r.amount, r.currency))}</td>
      </tr>
    </tbody>
  </table>

  ${
    r.refunded
      ? `<div class="refund"><strong>${esc(money(r.refundedAmount, r.currency))} refunded.</strong>
          A refund does not end the access this payment granted; the period above still stands.</div>`
      : ""
  }

  <div class="meta">
    <div><dt>Paid on</dt><dd>${esc(dateTime(r.paidAt ?? r.issuedAt))}</dd></div>
    <div><dt>Payment method</dt><dd>${esc(r.method ? (METHOD_LABEL[r.method] ?? r.method) : "—")}</dd></div>
    <div><dt>Payment ID</dt><dd>${esc(r.razorpayPaymentId)}</dd></div>
    <div><dt>Order ID</dt><dd>${esc(r.razorpayOrderId)}</dd></div>
  </div>

  <p class="note">
    No GST is charged on this subscription, so this is a payment receipt and not a tax invoice.
    Payment was collected through Razorpay; the payment ID above can be quoted to either party.
  </p>

  <div class="foot">
    <span>Computer generated — valid without a signature.</span>
    <span>${esc(COMPANY.email.billing)}</span>
  </div>

</div></body></html>`;
}
