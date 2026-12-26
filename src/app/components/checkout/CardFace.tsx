"use client";

import React from "react";
import { Wifi } from "lucide-react";
import { CardBrand, cardFaceDigits, detectCardBrand } from "@/utils/cardValidation";

// A live preview of the card being typed. Purely presentational: it reads the same
// component state the form holds and never stores or transmits anything. Its job is
// feedback — you can see the scheme light up and the digits land in the right groups,
// which is what makes a card form feel like a real payment screen rather than a text box.

const BRAND_MARK: Record<CardBrand, { label: string; className: string }> = {
  visa: { label: "VISA", className: "italic font-black tracking-tight" },
  mastercard: { label: "Mastercard", className: "font-bold tracking-tight" },
  amex: { label: "AMEX", className: "font-black tracking-widest" },
  rupay: { label: "RuPay", className: "font-bold tracking-tight" },
  discover: { label: "Discover", className: "font-bold tracking-tight" },
  unknown: { label: "", className: "" },
};

interface Props {
  number: string;
  holder: string;
  expiry: string;
  /** Flips the card to show the signature strip + CVV while the code is being typed. */
  showBack: boolean;
  cvv: string;
  /**
   * Mirrors the eye toggle next to the CVV input. When it is on, the strip prints the
   * digits instead of dots, so the preview answers the same question the toggle asks:
   * "did I type that right?"
   */
  revealCvv: boolean;
}

export default function CardFace({ number, holder, expiry, showBack, cvv, revealCvv }: Props) {
  const meta = detectCardBrand(number);
  const mark = BRAND_MARK[meta.brand];

  return (
    <div className="[perspective:1200px]">
      <div
        className={`relative w-full aspect-[1.586/1] transition-transform duration-500 [transform-style:preserve-3d] ${
          showBack ? "[transform:rotateY(180deg)]" : ""
        }`}
      >
        {/* ── Front ───────────────────────────────────────────────────────── */}
        <div className="absolute inset-0 [backface-visibility:hidden] rounded-2xl p-5 flex flex-col justify-between bg-gradient-to-br from-fp-primary via-fp-primary-dark to-fp-primary-active text-white shadow-lg overflow-hidden">
          {/* Soft sheen, so the face doesn't read as a flat teal rectangle */}
          <div
            aria-hidden
            className="absolute -top-16 -right-10 w-48 h-48 rounded-full bg-white/10 blur-2xl"
          />
          <div className="relative flex items-start justify-between">
            {/* EMV chip */}
            <div className="w-10 h-7 rounded-md bg-gradient-to-br from-amber-200 to-amber-400 border border-amber-300/60 grid grid-cols-3 grid-rows-3 gap-px p-0.5">
              {Array.from({ length: 9 }).map((_, i) => (
                <span key={i} className="bg-amber-500/30 rounded-[1px]" />
              ))}
            </div>
            <Wifi className="w-5 h-5 rotate-90 opacity-70" aria-hidden />
          </div>

          <div className="relative font-mono text-[15px] sm:text-lg tracking-[0.14em] tabular-nums">
            {cardFaceDigits(number)}
          </div>

          <div className="relative flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[8px] uppercase tracking-widest opacity-60">Card holder</div>
              <div className="text-[11px] font-semibold uppercase truncate">
                {holder.trim() || "YOUR NAME"}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[8px] uppercase tracking-widest opacity-60">Expires</div>
              <div className="text-[11px] font-semibold tabular-nums">{expiry || "MM/YY"}</div>
            </div>
            <div className={`shrink-0 text-sm ${mark.className}`}>{mark.label}</div>
          </div>
        </div>

        {/* ── Back ────────────────────────────────────────────────────────── */}
        <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] rounded-2xl flex flex-col bg-gradient-to-br from-fp-primary-dark to-fp-primary-active text-white shadow-lg overflow-hidden">
          <div className="h-9 bg-slate-900/80 mt-5" />
          <div className="px-5 mt-4 flex items-center gap-3">
            <div className="flex-1 h-8 rounded bg-white/90" />
            <div
              className={`h-8 rounded bg-white grid place-items-center text-slate-900 font-mono text-sm tabular-nums transition-all ${
                revealCvv ? "px-2.5 min-w-14 tracking-[0.18em]" : "w-14 tracking-widest"
              }`}
            >
              {cvv ? (revealCvv ? cvv : "•".repeat(cvv.length)) : "•••"}
            </div>
          </div>
          <p className="px-5 mt-3 text-[9px] leading-snug opacity-70">
            {revealCvv && cvv
              ? "Showing your code — tap the eye again to hide it. It is never stored."
              : "The code is the short number printed beside the signature strip. It is never stored."}
          </p>
        </div>
      </div>
    </div>
  );
}
