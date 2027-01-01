'use client';

import { useEffect, useState } from 'react';
import { api } from './api';
import { CartLine, cartTotals, useCart } from '@/store/useCart';

/** The book store coupon running now. Dates and percent come from the server, which also checks the code on every order. */
export interface Offer { code: string; label: string; percent: number; endsAt: string }

let request: Promise<Offer | null> | null = null;
const load = () => (request ??= api<Offer | null>('/coupons/active').catch(() => { request = null; return null; }));

/** Current offer, or null when there is none (also while loading). Disappears by itself when it ends. */
export function useOffer() {
  const [offer, setOffer] = useState<Offer | null>(null);
  useEffect(() => {
    let on = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    load().then((o) => {
      const left = o ? new Date(o.endsAt).getTime() - Date.now() : 0;
      if (!on || !o || left <= 0) return;
      setOffer(o);
      timer = setTimeout(() => setOffer(null), Math.min(left, 2 ** 31 - 1));
    });
    return () => { on = false; clearTimeout(timer); };
  }, []);
  return offer;
}

/** Coupon discount in whole rupees, rounded up. Keep in step with Coupon.DiscountOn in the API. */
export const couponDiscount = (subtotal: number, percent: number) => Math.min(subtotal, Math.ceil((subtotal * percent) / 100));

/** Cart totals including the applied coupon, if it is still running. */
export function useCartTotals(lines: CartLine[]) {
  const offer = useOffer();
  const applied = useCart((s) => s.coupon);
  const t = cartTotals(lines);
  const coupon = offer && applied === offer.code ? offer : null;
  const couponOff = coupon ? couponDiscount(t.subtotal, coupon.percent) : 0;
  return { ...t, offer, coupon, couponOff, total: t.total - couponOff, savings: t.savings + couponOff };
}

/** Last day of the offer in Indian time, e.g. "7 January". */
export const lastDay = (o: Offer) =>
  new Date(new Date(o.endsAt).getTime() - 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
