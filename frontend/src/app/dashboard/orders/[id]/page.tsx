'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronLeft, Download, FileText, Loader2, Lock, Truck } from 'lucide-react';
import { api } from '@/lib/api';
import { OrderDto, OrderDownload, openInvoice, isDigitalOrder, downloadBook } from '@/lib/orders';
import { BookCover } from '@/features/books/components/BookCover';
import { flatCover } from '@/store/useCart';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const INVOICE_READY = ['Paid', 'Shipped', 'Delivered'];

function DigitalOrder({ o, placed }: { o: OrderDto; placed: boolean }) {
  const [list, setList] = useState<OrderDownload[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const paid = INVOICE_READY.includes(o.status);

  useEffect(() => { if (paid) api<OrderDownload[]>(`/orders/${o.id}/downloads`, { auth: 'user' }).then(setList).catch(() => setList([])); }, [o.id, paid]);

  const get = async (d: OrderDownload) => {
    setBusy(d.bookId);
    try { await downloadBook(o.id, d); } catch (e) { alert((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
      <Link href="/dashboard/orders" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy"><ChevronLeft className="w-4 h-4" /> My orders</Link>
      {placed && paid && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
          <h1 className="mt-2 text-xl font-bold text-emerald-800">Payment successful, your books are ready!</h1>
          <p className="text-sm text-emerald-700">Download them below. Receipt sent to {o.customerEmail}. Order #{o.orderNumber}</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Order #{o.orderNumber}</p>
            <p className="text-sm text-slate-500">Placed on {fmt(o.createdAt)} · {o.status === 'Delivered' ? 'Paid' : o.status}</p>
          </div>
          {paid && (
            <button onClick={() => openInvoice(o.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-gold">
              <FileText className="w-4 h-4" /> Invoice
            </button>
          )}
        </div>
        {o.status === 'Cancelled' && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><b>Cancelled</b>{o.cancelReason ? ` — ${o.cancelReason}` : ''}. Refund of {inr(o.total)} initiated.</p>}
      </div>

      {paid && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
          <h2 className="font-bold text-navy">Your books</h2>
          <p className="mt-1 mb-3 flex items-center gap-1.5 text-xs text-slate-500"><Lock className="w-3.5 h-3.5" /> Personal copies licensed to {o.address.shipName} · {o.address.shipPhone} (printed on every page). Please do not share.</p>
          {list === null ? <div className="h-24 rounded-xl bg-slate-100 animate-pulse" /> : (
            <ul className="divide-y divide-slate-100">
              {list.map((d) => (
                <li key={d.bookId} className="flex items-center gap-4 py-3">
                  <div className="w-14 shrink-0"><BookCover flat src={d.imageUrl} title={d.title} subtitle={d.bookType} className="rounded bg-slate-50" /></div>
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium line-clamp-2">{d.title}</p><p className="text-xs text-slate-500">{d.bookType}{d.pages ? ` · ${d.pages} pages` : ''}</p></div>
                  {d.ready ? (
                    <button onClick={() => get(d)} disabled={busy !== null} className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-white hover:bg-gold-dark disabled:opacity-60">
                      {busy === d.bookId ? <><Loader2 className="w-4 h-4 animate-spin" /> Preparing…</> : <><Download className="w-4 h-4" /> PDF</>}
                    </button>
                  ) : <span className="shrink-0 text-xs text-amber-700">Uploading soon</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-slate-400">The first download of a book takes a few seconds while we prepare your personal copy.</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 text-sm">
        <h2 className="font-bold text-navy mb-2">Payment summary</h2>
        <dl className="space-y-1.5">
          {o.items.map((it) => <div key={it.bookId} className="flex justify-between gap-3"><dt className="line-clamp-1">{it.title}</dt><dd>{inr(it.unitPrice)}</dd></div>)}
          {o.subtotal > o.total && <div className="flex justify-between text-emerald-700"><dt>Coupon discount</dt><dd>− {inr(o.subtotal - o.total)}</dd></div>}
          <div className="flex justify-between border-t pt-2 font-bold"><dt>Total paid</dt><dd>{inr(o.total)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-slate-500">Paid online via Razorpay · Inclusive of all taxes</p>
      </div>
    </div>
  );
}

export default function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [o, setO] = useState<OrderDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState(false);

  const load = () => api<OrderDto>(`/orders/${id}`, { auth: 'user' }).then(setO).catch((e) => setError(e.message));
  useEffect(() => { setPlaced(new URLSearchParams(window.location.search).has('placed')); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className="max-w-3xl mx-auto px-4 py-10 text-red-600">{error}</p>;
  if (!o) return <div className="max-w-3xl mx-auto px-4 py-10"><div className="h-64 rounded-2xl bg-slate-100 animate-pulse" /></div>;
  if (isDigitalOrder(o)) return <DigitalOrder o={o} placed={placed} />;

  const steps = [
    { label: 'Order placed', date: o.paidAt ?? o.createdAt, done: true },
    { label: 'Shipped', date: o.shippedAt, done: !!o.shippedAt },
    { label: 'Delivered', date: o.deliveredAt, done: !!o.deliveredAt },
  ];
  const cancelled = o.status === 'Cancelled';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
      <Link href="/dashboard/orders" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy"><ChevronLeft className="w-4 h-4" /> My orders</Link>

      {placed && !cancelled && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
          <h1 className="mt-2 text-xl font-bold text-emerald-800">Order placed, thank you!</h1>
          <p className="text-sm text-emerald-700">Confirmation sent to {o.customerEmail}. Order #{o.orderNumber}</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Order #{o.orderNumber}</p>
            <p className="text-sm text-slate-500">Placed on {fmt(o.createdAt)}</p>
          </div>
          <div className="flex gap-2">
            {INVOICE_READY.includes(o.status) && (
              <button onClick={() => openInvoice(o.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-gold">
                <FileText className="w-4 h-4" /> Download invoice
              </button>
            )}
          </div>
        </div>

        {cancelled ? (
          <div className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <b>Cancelled</b>{o.cancelReason ? ` — ${o.cancelReason}` : ''}. Refund of {inr(o.total)} initiated; reaches your account in 5-7 working days.
          </div>
        ) : (
          <ol className="mt-6 grid grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.label} className="relative text-center">
                {i > 0 && <span className={`absolute top-3 right-1/2 w-full h-0.5 ${s.done ? 'bg-emerald-500' : 'bg-slate-200'}`} />}
                <span className={`relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full ${s.done ? 'bg-emerald-500 text-white' : 'bg-slate-200'}`}>{s.done && <CheckCircle2 className="w-4 h-4" />}</span>
                <p className={`mt-2 text-xs sm:text-sm ${s.done ? 'font-semibold text-emerald-700' : 'text-slate-400'}`}>{s.label}</p>
                <p className="text-[11px] text-slate-400">{fmt(s.date)}</p>
              </li>
            ))}
          </ol>
        )}
        {o.trackingNumber && (
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><Truck className="w-4 h-4" /> {o.courier} · Tracking no. <b>{o.trackingNumber}</b></p>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <h2 className="font-bold text-navy mb-3">Items</h2>
        <ul className="divide-y divide-slate-100">
          {o.items.map((it) => (
            <li key={it.bookId} className="flex items-center gap-4 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={flatCover(it.imageUrl)} alt="" className="h-20 w-14 object-contain bg-slate-50 rounded shrink-0" />
              <div className="flex-1 min-w-0"><p className="text-sm font-medium line-clamp-2">{it.title}</p><p className="text-xs text-slate-500">Qty {it.quantity} × {inr(it.unitPrice)}</p></div>
              <p className="text-sm font-semibold">{inr(it.unitPrice * it.quantity)}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 text-sm">
          <h2 className="font-bold text-navy mb-2">Shipping address</h2>
          <p className="font-semibold">{o.address.shipName}</p>
          <p className="text-slate-600">{o.address.shipLine1}{o.address.shipLine2 ? `, ${o.address.shipLine2}` : ''}<br />{o.address.shipCity}, {o.address.shipState} - {o.address.shipPincode}</p>
          <p className="mt-1 text-slate-600">Phone: {o.address.shipPhone}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 text-sm">
          <h2 className="font-bold text-navy mb-2">Payment summary</h2>
          <dl className="space-y-1.5">
            <div className="flex justify-between"><dt>Items</dt><dd>{inr(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Delivery</dt><dd>{o.shippingFee ? inr(o.shippingFee) : 'FREE'}</dd></div>
            {o.subtotal + o.shippingFee > o.total && <div className="flex justify-between text-emerald-700"><dt>Coupon discount</dt><dd>− {inr(o.subtotal + o.shippingFee - o.total)}</dd></div>}
            <div className="flex justify-between border-t pt-2 font-bold"><dt>Total paid</dt><dd>{inr(o.total)}</dd></div>
          </dl>
          <p className="mt-2 text-xs text-slate-500">Paid online via Razorpay</p>
        </div>
      </div>
    </div>
  );
}
