'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileText, ShieldCheck, Trash2 } from 'lucide-react';
import { warmUpApi } from '@/lib/api';
import { useCart } from '@/store/useCart';
import { useCartTotals } from '@/lib/offer';
import { BookCover } from '@/features/books/components/BookCover';
import { useUserAuth } from '@/store/useUserAuth';
import { PriceSummary } from '@/features/books/components/PriceSummary';

export default function CartPage() {
  const router = useRouter();
  const { lines, remove } = useCart();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); warmUpApi(); useUserAuth.getState().getUserAuth(); }, []);

  const t = useCartTotals(lines);
  const proceed = () => {
    const loggedIn = !!localStorage.getItem('user_accessToken');
    router.push(loggedIn ? '/cart/checkout' : '/login?redirect=/cart/checkout');
  };

  if (!mounted) return <div className="min-h-screen pt-32" />;

  if (lines.length === 0) {
    return (
      <div className="min-h-screen bg-background pt-32 pb-20 text-center px-4">
        <h1 className="text-2xl font-bold text-navy">Your cart is empty</h1>
        <p className="text-slate-500 mt-2">Add the books you need for your preparation.</p>
        <Link href="/books" className="mt-6 inline-block rounded-xl bg-navy px-6 py-3 text-white font-semibold hover:bg-gold">Browse books</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-28 md:pt-32 pb-28 lg:pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-3 gap-6 lg:gap-8">
        <section className="lg:col-span-2 min-w-0 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 h-fit">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
            <h1 className="text-xl font-bold text-navy">Shopping Cart ({t.count})</h1>
            <p className="text-sm text-slate-600 flex items-center gap-1"><FileText className="w-4 h-4 text-gold" /> Digital PDF · instant download</p>
          </div>
          <ul className="divide-y divide-slate-100">
            {lines.map((l) => (
              <li key={l.bookId} className="flex gap-4 py-4">
                <div className="w-20 shrink-0"><BookCover flat src={l.imageUrl} title={l.title} subtitle={l.bookType} className="rounded-lg bg-slate-50" /></div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 line-clamp-2">{l.title}</p>
                  {l.bookType && <p className="mt-1 text-xs text-slate-500">{l.bookType} · PDF</p>}
                  <p className="mt-1 text-sm"><b>₹{l.price.toLocaleString('en-IN')}</b>{l.mrp > l.price && <span className="ml-2 text-slate-400 line-through">₹{l.mrp.toLocaleString('en-IN')}</span>}</p>
                  <button onClick={() => remove(l.bookId)} className="mt-3 text-sm text-slate-500 hover:text-red-600 inline-flex items-center gap-1"><Trash2 className="w-4 h-4" /> Remove</button>
                </div>
                <p className="hidden sm:block font-semibold shrink-0">₹{l.price.toLocaleString('en-IN')}</p>
              </li>
            ))}
          </ul>
        </section>

        <aside className="lg:sticky lg:top-28 h-fit">
          <PriceSummary lines={lines} />
          {/* Desktop button */}
          <button onClick={proceed} className="hidden lg:block mt-4 w-full rounded-xl bg-gold py-3.5 font-bold text-white hover:bg-gold-dark">
            Proceed to Buy ({t.count} {t.count === 1 ? 'item' : 'items'})
          </button>
          <p className="mt-3 flex items-center justify-center gap-1 text-xs text-slate-500"><ShieldCheck className="w-4 h-4" /> Safe and secure payments · Instant download</p>
        </aside>
      </div>

      {/* Mobile sticky bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-slate-200 bg-white p-3">
        <div><p className="text-lg font-bold">₹{t.total.toLocaleString('en-IN')}</p>{t.savings > 0 && <p className="text-xs text-emerald-700">You save ₹{t.savings.toLocaleString('en-IN')}</p>}</div>
        <button onClick={proceed} className="rounded-xl bg-gold px-6 py-3 font-bold text-white">Proceed to Buy</button>
      </div>
    </div>
  );
}
