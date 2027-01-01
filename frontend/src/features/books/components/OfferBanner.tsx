'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { useCart } from '@/store/useCart';
import { lastDay, useOffer } from '@/lib/offer';

/** Festive coupon strip in the style of the offer poster. Renders nothing when no offer is running. */
export const OfferBanner = ({ className = '' }: { className?: string }) => {
  const offer = useOffer();
  const applied = useCart((s) => s.coupon) === offer?.code;
  const setCoupon = useCart((s) => s.setCoupon);
  if (!offer) return null;

  return (
    <section aria-label="Offer" className={`rounded-3xl border border-[#d8bd7a] bg-gradient-to-br from-[#fffdf7] to-[#f3e7c9] p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 ${className}`}>
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#8a6212]">{offer.label}</p>
        <p className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#3a2410]"><span className="text-[#a32a17]">{offer.percent}% off</span> on all books</p>
        <p className="mt-1 text-sm font-semibold text-[#7a1a10]">Valid till {lastDay(offer)} only</p>
      </div>
      <button type="button" onClick={() => setCoupon(offer.code)} disabled={applied}
        className="w-full md:w-auto shrink-0 rounded-xl border border-[#c9a84c] bg-black px-7 py-3 text-center">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e9d9ac]">
          {applied ? <span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Applied to your cart</span> : 'Tap to apply code'}
        </span>
        <span className="block text-xl font-bold tracking-[0.12em] text-[#f6d98b]">{offer.code}</span>
      </button>
    </section>
  );
};
