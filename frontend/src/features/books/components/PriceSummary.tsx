'use client';

import React, { useState } from 'react';
import { Tag } from 'lucide-react';
import { CartLine, useCart } from '@/store/useCart';
import { lastDay, useCartTotals } from '@/lib/offer';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Flipkart-style "Price details" card shared by cart and checkout, with the coupon box. */
export const PriceSummary = ({ lines }: { lines: CartLine[] }) => {
  const t = useCartTotals(lines);
  const setCoupon = useCart((s) => s.setCoupon);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c) return setError('Enter a coupon code.');
    if (c !== t.offer?.code) return setError('This code is not valid or has expired.');
    setError(null);
    setCode('');
    setCoupon(c);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
      {t.coupon ? (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm">
          <p className="text-emerald-800"><b>{t.coupon.code}</b> applied · {t.coupon.percent}% off</p>
          <button type="button" onClick={() => setCoupon(undefined)} className="font-semibold text-slate-600 hover:text-red-600">Remove</button>
        </div>
      ) : t.offer && (
        <form onSubmit={apply} className="mb-5">
          <label htmlFor="coupon" className="text-sm font-semibold text-navy">Have a coupon code?</label>
          <div className="mt-2 flex gap-2">
            <input id="coupon" value={code} onChange={(e) => { setCode(e.target.value); setError(null); }} placeholder="Enter code" autoComplete="off" autoCapitalize="characters"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm uppercase placeholder:normal-case outline-none focus:ring-2 focus:ring-gold" />
            <button type="submit" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-gold">Apply</button>
          </div>
          {error && <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>}
          <button type="button" onClick={() => { setError(null); setCoupon(t.offer!.code); }} className="mt-2 flex items-start gap-1.5 text-left text-xs text-slate-600 hover:text-navy">
            <Tag className="w-3.5 h-3.5 mt-0.5 shrink-0 text-gold" /><span>Use <b>{t.offer.code}</b> for {t.offer.percent}% off till {lastDay(t.offer)}. <u>Apply</u></span>
          </button>
        </form>
      )}
      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">Price details</h2>
      <dl className="space-y-3 text-sm">
        <div className="flex justify-between"><dt>Price ({t.count} {t.count === 1 ? 'item' : 'items'})</dt><dd>{inr(t.mrpTotal)}</dd></div>
        {t.savings > t.couponOff && <div className="flex justify-between"><dt>Discount</dt><dd className="text-emerald-700">− {inr(t.savings - t.couponOff)}</dd></div>}
        {t.coupon && <div className="flex justify-between"><dt>Coupon ({t.coupon.code})</dt><dd className="text-emerald-700">− {inr(t.couponOff)}</dd></div>}
        <div className="flex justify-between"><dt>Delivery</dt><dd className="text-emerald-700">Instant PDF download</dd></div>
        <div className="flex justify-between border-t border-dashed border-slate-200 pt-3 text-base font-bold"><dt>Total amount</dt><dd>{inr(t.total)}</dd></div>
      </dl>
      {t.savings > 0 && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">You will save {inr(t.savings)} on this order</p>}
    </div>
  );
};
