"use client";

import React from "react";
import { CreditCard, Landmark, Smartphone, Wallet } from "lucide-react";
import { PaymentMethod, PAYMENT_METHODS } from "@/hooks/useCheckoutSession";
import {
  BANKS,
  InstrumentErrors,
  InstrumentState,
  UPI_HANDLES,
  WALLETS,
} from "./instrumentState";
import {
  detectCardBrand,
  digitsOnly,
  formatCardNumber,
  formatExpiry,
  sanitizeCardHolder,
  sanitizeVpa,
} from "@/utils/cardValidation";

// The instrument side of /checkout: method tabs plus the fields that method needs.
// Fully controlled — it holds no state of its own, so the page can mirror what's typed into
// the card preview. Nothing here is transmitted; see instrumentState.ts for why.

const METHOD_META: Record<
  PaymentMethod,
  { label: string; hint: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  card: { label: "Card", hint: "Credit or debit", Icon: CreditCard },
  upi: { label: "UPI", hint: "GPay, PhonePe, Paytm", Icon: Smartphone },
  netbanking: { label: "Netbanking", hint: "All major banks", Icon: Landmark },
  wallet: { label: "Wallet", hint: "Prepaid balance", Icon: Wallet },
};

/**
 * Eye / eye-off, inline SVG on purpose: this control sits on the one field whose contents
 * are masked, so its meaning must not depend on an icon package resolving correctly.
 * 24x24 viewBox, currentColor stroke — matches the rest of the form's line weight.
 */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {off ? (
        <>
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="M6.61 6.61A18.15 18.15 0 0 0 2 12s3 8 10 8a9.12 9.12 0 0 0 5.39-1.61" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <path d="M2 2l20 20" />
        </>
      ) : (
        <>
          <path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

const inputBase =
  "w-full px-3.5 py-2.5 text-sm rounded-xl bg-fp-background dark:bg-slate-800/80 border text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted dark:placeholder:text-slate-500 outline-none transition focus:ring-2 focus:ring-fp-primary/30 focus:border-fp-primary";
const inputOk = "border-fp-border dark:border-slate-700";
const inputBad = "border-fp-error dark:border-red-700";

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-[11px] font-bold uppercase tracking-wider text-fp-text-secondary dark:text-slate-400"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-[11px] font-medium text-fp-error">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-fp-text-muted dark:text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

interface Props {
  method: PaymentMethod;
  onMethodChange: (m: PaymentMethod) => void;
  value: InstrumentState;
  onChange: (patch: Partial<InstrumentState>) => void;
  /** Only the errors that should currently be visible (touched or submit-attempted). */
  errors: InstrumentErrors;
  onBlurField: (field: keyof InstrumentState) => void;
  /** Flips the card preview while the code is being entered. */
  onCvvFocus: (focused: boolean) => void;
  /**
   * Whether the security code is shown in clear text. Owned by the page, not by this
   * panel, because the card preview on the other side of the layout has to agree with
   * the input — one eye toggle, one truth.
   */
  cvvRevealed: boolean;
  onCvvRevealChange: (revealed: boolean) => void;
  disabled: boolean;
}

export default function InstrumentPanel({
  method,
  onMethodChange,
  value,
  onChange,
  errors,
  onBlurField,
  onCvvFocus,
  cvvRevealed,
  onCvvRevealChange,
  disabled,
}: Props) {
  const brand = detectCardBrand(value.cardNumber);
  const showCvv = cvvRevealed;

  return (
    <div className="space-y-5">
      {/* ── Method tabs ───────────────────────────────────────────────────── */}
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PAYMENT_METHODS.map((m) => {
          const { label, hint, Icon } = METHOD_META[m];
          const active = m === method;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onMethodChange(m)}
              className={`flex flex-col items-start gap-1 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                active
                  ? "border-fp-primary bg-fp-primary-soft/60 dark:bg-slate-800 dark:border-teal-700 ring-1 ring-fp-primary/30"
                  : "border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-fp-background dark:hover:bg-slate-800"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${active ? "text-fp-primary dark:text-teal-400" : "text-fp-text-muted"}`}
              />
              <span
                className={`text-xs font-bold ${
                  active ? "text-fp-primary-dark dark:text-teal-300" : "text-fp-text-primary dark:text-slate-200"
                }`}
              >
                {label}
              </span>
              <span className="text-[10px] text-fp-text-muted dark:text-slate-500 truncate w-full">
                {hint}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Card ──────────────────────────────────────────────────────────── */}
      {method === "card" && (
        <div className="space-y-4">
          <Field
            label="Card number"
            htmlFor="card-number"
            error={errors.cardNumber}
            hint={
              brand.brand === "unknown"
                ? "Visa, Mastercard and RuPay are 16 digits; Amex is 15."
                : `${brand.label} · ${brand.lengths.join(" or ")} digits`
            }
          >
            <div className="relative">
              <input
                id="card-number"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="1234 5678 9012 3456"
                disabled={disabled}
                aria-invalid={!!errors.cardNumber}
                aria-describedby={errors.cardNumber ? "card-number-error" : undefined}
                value={value.cardNumber}
                onChange={(e) => onChange({ cardNumber: formatCardNumber(e.target.value) })}
                onBlur={() => onBlurField("cardNumber")}
                className={`${inputBase} ${errors.cardNumber ? inputBad : inputOk} pr-20 font-mono tracking-wider tabular-nums`}
              />
              {brand.brand !== "unknown" && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-wider text-fp-primary-dark dark:text-teal-300">
                  {brand.label === "American Express" ? "Amex" : brand.label}
                </span>
              )}
            </div>
          </Field>

          <Field
            label="Name on card"
            htmlFor="card-holder"
            error={errors.cardHolder}
            hint="Letters only, as embossed on the card"
          >
            <input
              id="card-holder"
              autoComplete="cc-name"
              placeholder="As printed on the card"
              disabled={disabled}
              aria-invalid={!!errors.cardHolder}
              aria-describedby={errors.cardHolder ? "card-holder-error" : undefined}
              value={value.cardHolder}
              // Sanitised on the way in: a digit or symbol never lands in the field at all,
              // so there is no invalid state to report. validateCardHolder stays as the
              // backstop for anything that reaches state by another route.
              onChange={(e) => onChange({ cardHolder: sanitizeCardHolder(e.target.value) })}
              maxLength={40}
              autoCapitalize="characters"
              spellCheck={false}
              onBlur={() => onBlurField("cardHolder")}
              className={`${inputBase} ${errors.cardHolder ? inputBad : inputOk} uppercase`}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry" htmlFor="card-expiry" error={errors.expiry} hint="MM / YY">
              <input
                id="card-expiry"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/YY"
                disabled={disabled}
                aria-invalid={!!errors.expiry}
                aria-describedby={errors.expiry ? "card-expiry-error" : undefined}
                value={value.expiry}
                onChange={(e) => onChange({ expiry: formatExpiry(e.target.value) })}
                onBlur={() => onBlurField("expiry")}
                className={`${inputBase} ${errors.expiry ? inputBad : inputOk} font-mono tabular-nums`}
              />
            </Field>

            <Field
              label="CVV"
              htmlFor="card-cvv"
              error={errors.cvv}
              hint={`${brand.cvvLength} digits, back of the card`}
            >
              <div className="relative">
                <input
                  id="card-cvv"
                  type={showCvv ? "text" : "password"}
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder={"•".repeat(brand.cvvLength)}
                  maxLength={brand.cvvLength}
                  disabled={disabled}
                  aria-invalid={!!errors.cvv}
                  aria-describedby={errors.cvv ? "card-cvv-error" : undefined}
                  value={value.cvv}
                  onChange={(e) => onChange({ cvv: digitsOnly(e.target.value).slice(0, brand.cvvLength) })}
                  onFocus={() => onCvvFocus(true)}
                  onBlur={() => {
                    onCvvFocus(false);
                    onBlurField("cvv");
                  }}
                  className={`${inputBase} ${errors.cvv ? inputBad : inputOk} pr-10 font-mono tracking-[0.3em]`}
                />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onCvvRevealChange(!showCvv)}
                  aria-label={showCvv ? "Hide the security code" : "Show the security code"}
                  aria-pressed={showCvv}
                  // Keep focus in the input so the card preview stays flipped while peeking.
                  onMouseDown={(e) => e.preventDefault()}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-fp-text-muted hover:text-fp-primary-dark dark:hover:text-teal-300 hover:bg-fp-primary-soft dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <EyeIcon off={showCvv} />
                </button>
              </div>
            </Field>
          </div>
        </div>
      )}

      {/* ── UPI ───────────────────────────────────────────────────────────── */}
      {method === "upi" && (
        <div className="space-y-3">
          <Field
            label="UPI ID"
            htmlFor="upi-vpa"
            error={errors.vpa}
            hint="The address your UPI app shows, e.g. name@okhdfcbank."
          >
            <input
              id="upi-vpa"
              inputMode="email"
              autoComplete="off"
              placeholder="yourname@bank"
              disabled={disabled}
              aria-invalid={!!errors.vpa}
              aria-describedby={errors.vpa ? "upi-vpa-error" : undefined}
              value={value.vpa}
              onChange={(e) => onChange({ vpa: sanitizeVpa(e.target.value) })}
              maxLength={100}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onBlur={() => onBlurField("vpa")}
              className={`${inputBase} ${errors.vpa ? inputBad : inputOk}`}
            />
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {UPI_HANDLES.map((h) => (
              <button
                key={h}
                type="button"
                disabled={disabled}
                onClick={() => {
                  const handle = value.vpa.split("@")[0];
                  onChange({ vpa: `${handle}${h}` });
                }}
                className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-fp-border dark:border-slate-700 text-fp-text-secondary dark:text-slate-400 hover:bg-fp-primary-soft dark:hover:bg-slate-800 hover:text-fp-primary-dark transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {h}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Netbanking ────────────────────────────────────────────────────── */}
      {method === "netbanking" && (
        <Field label="Your bank" htmlFor="nb-bank" error={errors.bank}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" id="nb-bank">
            {BANKS.map((b) => {
              const active = value.bank === b.code;
              return (
                <button
                  key={b.code}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => {
                    onChange({ bank: b.code });
                    onBlurField("bank");
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    active
                      ? "border-fp-primary bg-fp-primary-soft/60 dark:bg-slate-800 dark:border-teal-700 text-fp-primary-dark dark:text-teal-300"
                      : "border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 text-fp-text-primary dark:text-slate-200 hover:bg-fp-background dark:hover:bg-slate-800"
                  }`}
                >
                  <span
                    className={`w-7 h-7 shrink-0 grid place-items-center rounded-lg text-[10px] font-black ${
                      active
                        ? "bg-fp-primary text-white"
                        : "bg-fp-primary-wash dark:bg-slate-800 text-fp-text-secondary dark:text-slate-400"
                    }`}
                  >
                    {b.code.slice(0, 2)}
                  </span>
                  <span className="truncate">{b.name}</span>
                </button>
              );
            })}
          </div>
        </Field>
      )}

      {/* ── Wallet ────────────────────────────────────────────────────────── */}
      {method === "wallet" && (
        <Field label="Wallet" htmlFor="wallet-choice" error={errors.wallet}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" id="wallet-choice">
            {WALLETS.map((w) => {
              const active = value.wallet === w.code;
              return (
                <button
                  key={w.code}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => {
                    onChange({ wallet: w.code });
                    onBlurField("wallet");
                  }}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    active
                      ? "border-fp-primary bg-fp-primary-soft/60 dark:bg-slate-800 dark:border-teal-700 text-fp-primary-dark dark:text-teal-300"
                      : "border-fp-border dark:border-slate-700 bg-white dark:bg-slate-900 text-fp-text-primary dark:text-slate-200 hover:bg-fp-background dark:hover:bg-slate-800"
                  }`}
                >
                  {w.name}
                </button>
              );
            })}
          </div>
        </Field>
      )}
    </div>
  );
}
