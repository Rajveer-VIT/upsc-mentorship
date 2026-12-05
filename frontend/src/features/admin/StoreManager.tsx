'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast, { Toaster } from 'react-hot-toast';
import { Download, ExternalLink, FileText, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { OrderDto, openInvoice } from '@/lib/orders';
import type { Book } from '@/store/useCart';

type BookForm = Omit<Book, 'id' | 'slug'>;
type Tab = 'orders' | 'books' | 'leads';
type Lead = { id: string; bookTitle: string; name: string; email: string; phone: string; consent: boolean; createdAt: string };
type Summary = { paidTotal: number; refunded: number; revenue30d: number; orders30d: number; leads30d: number; activeBooks: number };

const EMPTY: BookForm = { title: '', author: 'UPSC with Eshwar', publisher: 'UPSC with Eshwar', category: '', description: '', imageUrl: '', price: 0, mrp: 0, stock: 0, isActive: true, kind: 'Book' };
const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gold';
const STATUS: Record<string, [string, string]> = {
  Paid: ['Paid', 'bg-emerald-50 text-emerald-700'], Shipped: ['Paid', 'bg-emerald-50 text-emerald-700'], Delivered: ['Paid', 'bg-emerald-50 text-emerald-700'],
  Cancelled: ['Refunded', 'bg-red-50 text-red-700'], PaymentFailed: ['Payment failed', 'bg-slate-100 text-slate-600'],
};
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const when = (d: string) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

function Field({ label, className = '', children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`block text-xs font-medium text-slate-500 ${className}`}>{label}<div className="mt-1">{children}</div></label>;
}

export function StoreManager({ initialTab = 'orders', embedded = false }: { initialTab?: Tab; embedded?: boolean }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [q, setQ] = useState('');
  const [books, setBooks] = useState<Book[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [files, setFiles] = useState<Record<string, { full: boolean; sample: boolean }>>({});
  const [filter, setFilter] = useState('');
  const [kind, setKind] = useState<'All' | 'Book' | 'Bundle'>('All');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [editing, setEditing] = useState<{ id?: string; slug?: string; form: BookForm } | null>(null);

  const load = useCallback(() => {
    api<Summary>('/orders/admin/summary', { auth: 'admin' }).then(setSummary).catch(() => {});
    api<Book[]>('/books?all=true', { auth: 'admin' }).then(setBooks).catch((e) => toast.error(e.message));
    api<{ id: string; full: boolean; sample: boolean }[]>('/books/admin/files', { auth: 'admin' })
      .then((r) => setFiles(Object.fromEntries(r.map((x) => [x.id, x])))).catch(() => {});
    api<OrderDto[]>(`/orders/admin${filter ? `?status=${filter}` : ''}`, { auth: 'admin' }).then(setOrders).catch((e) => toast.error(e.message));
    api<Lead[]>('/books/admin/leads', { auth: 'admin' }).then(setLeads).catch(() => {});
  }, [filter]);
  useEffect(load, [load]);

  const saveBook = async () => {
    if (!editing) return;
    try {
      await api(editing.id ? `/books/${editing.id}` : '/books', { method: editing.id ? 'PUT' : 'POST', auth: 'admin', body: JSON.stringify(editing.form) });
      toast.success('Saved'); setEditing(null); load();
    } catch (e) { toast.error((e as Error).message); }
  };

  const deleteBook = async (b: Book) => {
    if (!confirm(`Delete "${b.title}"? It disappears from the store; past orders keep working.`)) return;
    try { await api(`/books/${b.id}`, { method: 'DELETE', auth: 'admin' }); toast.success('Deleted'); load(); }
    catch (e) { toast.error((e as Error).message); }
  };

  const refund = async (o: OrderDto) => {
    const reason = prompt(`Cancel order #${o.orderNumber} and refund ${inr(o.total)} in full via Razorpay?\nThe customer's download links stop working.\n\nReason (shown to the customer):`, 'Refund approved');
    if (reason === null) return;
    try { await api(`/orders/${o.id}/status`, { method: 'PUT', auth: 'admin', body: JSON.stringify({ status: 'Cancelled', reason }) }); toast.success('Cancelled, refund initiated'); load(); }
    catch (e) { toast.error((e as Error).message); }
  };

  const term = q.trim().toLowerCase();
  const has = (...v: (string | null | undefined)[]) => !term || v.some((x) => x?.toLowerCase().includes(term));
  const shownOrders = orders.filter((o) => has(o.orderNumber, o.customer, o.customerEmail, o.address.shipPhone, ...o.items.map((i) => i.title)));
  const shownBooks = books.filter((b) => (kind === 'All' || (b.kind ?? 'Book') === kind) && has(b.title, b.category, b.bookType, b.slug));
  const shownLeads = leads.filter((l) => has(l.name, l.email, l.phone, l.bookTitle));

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: unknown[][] = tab === 'orders'
      ? [['Order', 'Date', 'Status', 'Customer', 'Email', 'Licence phone', 'Books', 'Total', 'Refund ID'],
         ...shownOrders.map((o) => [o.orderNumber, when(o.createdAt), STATUS[o.status]?.[0] ?? o.status, o.address.shipName, o.customerEmail, o.address.shipPhone,
           o.items.map((i) => i.title).join('; '), o.total, o.refundId])]
      : tab === 'books'
      ? [['Title', 'Slug', 'Type', 'Subject', 'Exam', 'Pages', 'Sample pages', 'Price', 'MRP', 'Visible'],
         ...shownBooks.map((b) => [b.title, b.slug, b.bookType, b.category, b.exam, b.pages, b.samplePages, b.price, b.mrp, b.isActive ? 'Yes' : 'No'])]
      : [['Date', 'Name', 'Email', 'Phone', 'Book', 'Consent to updates'],
         ...shownLeads.map((l) => [when(l.createdAt), l.name, l.email, l.phone, l.bookTitle, l.consent ? 'Yes' : 'No'])];
    const BOM = '﻿'; // so Excel opens UTF-8 (₹, Hindi names) correctly
    const blob = new Blob([BOM + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const f = editing?.form;
  const set = (k: keyof BookForm, v: string | number | boolean) => editing && setEditing({ ...editing, form: { ...editing.form, [k]: v } });
  const missingFiles = books.filter((b) => b.kind !== 'Bundle' && b.fileFolder && b.isActive && files[b.id] && (!files[b.id].full || !files[b.id].sample)).length;

  return (
    <div className={embedded ? 'text-slate-900' : 'max-w-6xl mx-auto px-4 py-8'}>
      <Toaster />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        {!embedded && <h1 className="text-2xl font-bold text-navy">Book Store</h1>}
        <div className="flex rounded-xl bg-slate-100 p-1">
          {([['orders', 'Orders'], ['books', 'Books'], ['leads', 'Sample leads']] as const).map(([t, label]) => (
            <button key={t} onClick={() => { setTab(t); setQ(''); }} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${tab === t ? 'bg-white shadow text-navy' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>
      </div>

      {summary && (
        <div className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Revenue (30 days)', value: inr(summary.revenue30d), sub: `${summary.orders30d} paid orders`, tone: 'text-emerald-700', onClick: () => { setTab('orders'); setFilter('Paid'); } },
            { label: 'Paid orders (all time)', value: summary.paidTotal, sub: `${summary.refunded} refunded`, tone: 'text-navy', onClick: () => { setTab('orders'); setFilter(''); } },
            { label: 'Sample leads (30 days)', value: summary.leads30d, sub: `${leads.length} in total`, tone: 'text-blue-700', onClick: () => setTab('leads') },
            { label: 'Live in store', value: summary.activeBooks, sub: missingFiles ? `${missingFiles} missing PDF files` : 'All PDF files uploaded', tone: missingFiles ? 'text-red-600' : 'text-slate-700', onClick: () => setTab('books') },
          ].map((c) => (
            <button key={c.label} onClick={c.onClick} className="text-left rounded-2xl border border-slate-200 bg-white p-4 hover:border-gold transition-colors">
              <p className="text-xs uppercase tracking-wider text-slate-500">{c.label}</p>
              <p className={`mt-1 text-2xl font-bold ${c.tone}`}>{c.value}</p>
              <p className="text-xs text-slate-400">{c.sub}</p>
            </button>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={tab === 'orders' ? 'Search order no, name, email, phone, book' : tab === 'books' ? 'Search title, subject, type' : 'Search name, email, phone, book'}
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gold" />
        </div>
        {tab === 'orders' && (
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Order status" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="">All orders</option><option value="Paid">Paid</option><option value="Cancelled">Refunded</option><option value="PaymentFailed">Payment failed</option>
          </select>
        )}
        {tab === 'books' && (
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Kind" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="All">Books + bundles</option><option value="Book">Books</option><option value="Bundle">Bundles & combos</option>
          </select>
        )}
        <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-navy hover:border-gold">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {tab === 'books' && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">{shownBooks.length} shown. Catalog books come from <code>books-catalog.json</code>; your edits here are kept until that book&apos;s catalog entry changes.</p>
            <button onClick={() => setEditing({ form: EMPTY })} className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-gold"><Plus className="w-4 h-4" /> Add book</button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-sm min-w-[760px]">
              <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-3">Book</th><th className="p-3">Pages</th><th className="p-3">Price</th><th className="p-3">PDF files</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
              <tbody>
                {shownBooks.map((b) => (
                  <tr key={b.id} className="border-t border-slate-100">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={b.imageUrl} alt="" className="h-12 w-12 rounded object-cover bg-slate-50" />
                        <div className="min-w-0"><p className="line-clamp-2 font-medium">{b.title}</p><p className="text-xs text-slate-500">{b.kind === 'Bundle' ? `${b.bookType} · ${b.badge ?? ''}` : `${b.category ?? ''} · ${b.exam ?? ''} · ${b.bookType ?? ''}`}</p></div>
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap text-xs">{b.pages || '—'}{b.samplePages ? <span className="text-slate-400"> · sample {b.samplePages}</span> : ''}</td>
                    <td className="p-3 whitespace-nowrap">{inr(b.price)}<span className="block text-xs text-slate-400 line-through">{inr(b.mrp)}</span></td>
                    <td className="p-3 text-xs whitespace-nowrap">
                      {b.kind === 'Bundle' ? <span className="text-slate-400">n/a</span>
                        : !b.fileFolder ? <span className="text-slate-400">—</span>
                        : <>
                            <span className={files[b.id]?.full ? 'text-emerald-600' : 'text-red-600 font-semibold'}>Full {files[b.id]?.full ? '✓' : '✗'}</span>{' · '}
                            <span className={files[b.id]?.sample ? 'text-emerald-600' : 'text-red-600 font-semibold'}>Sample {files[b.id]?.sample ? '✓' : '✗'}</span>
                          </>}
                    </td>
                    <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${b.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{b.isActive ? 'Live' : 'Hidden'}</span></td>
                    <td className="p-3 whitespace-nowrap text-right">
                      <Link aria-label="View in store" href={`/books/${b.slug}`} target="_blank" className="inline-block p-2 text-slate-500 hover:text-navy"><ExternalLink className="w-4 h-4" /></Link>
                      <button aria-label="Edit" onClick={() => { const { id, slug, ...form } = b; setEditing({ id, slug, form }); }} className="p-2 text-slate-500 hover:text-navy"><Pencil className="w-4 h-4" /></button>
                      <button aria-label="Delete" onClick={() => deleteBook(b)} className="p-2 text-slate-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
                {shownBooks.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No books found.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {shownOrders.map((o) => {
            const [label, tone] = STATUS[o.status] ?? [o.status, 'bg-slate-100 text-slate-600'];
            const paid = ['Paid', 'Shipped', 'Delivered'].includes(o.status);
            return (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy">#{o.orderNumber} <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${tone}`}>{label}</span></p>
                    <p className="text-xs text-slate-500">{when(o.createdAt)} · {o.address.shipName || o.customer} · {o.customerEmail} · licence {o.address.shipPhone}</p>
                  </div>
                  <p className="font-bold">{inr(o.total)}</p>
                </div>
                <p className="mt-2 text-sm text-slate-600">{o.items.map((i) => i.title).join(', ')}</p>
                {o.status === 'Cancelled' && <p className="mt-1 text-xs text-red-600">{o.cancelReason}{o.refundId ? ` · Refund ${o.refundId}` : ' · Refund not confirmed: check the Razorpay dashboard'}</p>}
                {paid && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => openInvoice(o.id, 'admin')} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold"><FileText className="w-3 h-3" /> Invoice</button>
                    <button onClick={() => refund(o)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">Cancel &amp; refund</button>
                  </div>
                )}
              </div>
            );
          })}
          {shownOrders.length === 0 && <p className="py-12 text-center text-slate-400">No orders.</p>}
        </div>
      )}

      {tab === 'leads' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Phone</th><th className="p-3">Sample of</th><th className="p-3">Updates</th></tr></thead>
            <tbody>
              {shownLeads.map((l) => (
                <tr key={l.id} className="border-t border-slate-100">
                  <td className="p-3 whitespace-nowrap text-xs text-slate-500">{when(l.createdAt)}</td>
                  <td className="p-3">{l.name}</td>
                  <td className="p-3"><a href={`mailto:${l.email}`} className="text-navy hover:text-gold">{l.email}</a></td>
                  <td className="p-3 whitespace-nowrap"><a href={`https://wa.me/91${l.phone}`} target="_blank" rel="noreferrer" className="text-navy hover:text-gold">{l.phone}</a></td>
                  <td className="p-3 text-xs">{l.bookTitle}</td>
                  <td className="p-3 text-xs">{l.consent ? <span className="text-emerald-700">Yes</span> : <span className="text-slate-400">No</span>}</td>
                </tr>
              ))}
              {shownLeads.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No sample downloads yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {editing && f && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={() => setEditing(null)}>
          <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold text-navy">{editing.id ? `Edit ${f.kind === 'Bundle' ? 'bundle' : 'book'}` : 'Add book'}</h2>
                {editing.slug && <p className="text-xs text-slate-500">URL: /books/{editing.slug} (does not change when you rename)</p>}
              </div>
              <button aria-label="Close" onClick={() => setEditing(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Title *" className="col-span-2"><input className={input} value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
              <Field label="Subject"><input className={input} placeholder="e.g. Polity" value={f.category ?? ''} onChange={(e) => set('category', e.target.value)} /></Field>
              <Field label="Exam"><select className={input} value={f.exam ?? ''} onChange={(e) => set('exam', e.target.value)}><option value="">—</option><option>Prelims</option><option>Mains</option></select></Field>
              <Field label="Type"><input className={input} placeholder="Book A · Notes" value={f.bookType ?? ''} onChange={(e) => set('bookType', e.target.value)} /></Field>
              <Field label="Badge"><input className={input} placeholder="e.g. 125 PYQs mapped" value={f.badge ?? ''} onChange={(e) => set('badge', e.target.value)} /></Field>
              <Field label="Price ₹ *"><input type="number" min={0} className={input} value={f.price} onChange={(e) => set('price', Number(e.target.value))} /></Field>
              <Field label="MRP ₹"><input type="number" min={0} className={input} value={f.mrp} onChange={(e) => set('mrp', Number(e.target.value))} /></Field>
              <Field label="Pages"><input type="number" min={0} className={input} value={f.pages ?? 0} onChange={(e) => set('pages', Number(e.target.value))} /></Field>
              <Field label="Free sample pages"><input type="number" min={0} className={input} value={f.samplePages ?? 0} onChange={(e) => set('samplePages', Number(e.target.value))} /></Field>
              <Field label="Cover image URL *" className="col-span-2"><input className={input} placeholder="/books/01_.../1_cover_....jpg" value={f.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} /></Field>
              {f.kind === 'Bundle'
                ? <Field label="Included book slugs (comma-separated)" className="col-span-2"><input className={input} value={f.bundleSlugs ?? ''} onChange={(e) => set('bundleSlugs', e.target.value)} /></Field>
                : <Field label="PDF folder (Storage/Books/…)" className="col-span-2"><input className={input} placeholder="01_Polity_Prelims_BookA_Notes" value={f.fileFolder ?? ''} onChange={(e) => set('fileFolder', e.target.value)} /></Field>}
              <Field label="One-line promise" className="col-span-2"><input className={input} value={f.promise ?? ''} onChange={(e) => set('promise', e.target.value)} /></Field>
              <Field label="Description (blank line = new paragraph)" className="col-span-2"><textarea className={input} rows={4} value={f.description ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
              <Field label="What you get (one per line)"><textarea className={input} rows={6} value={f.features ?? ''} onChange={(e) => set('features', e.target.value)} /></Field>
              <Field label="Chapters inside (one per line)"><textarea className={input} rows={6} value={f.includes ?? ''} onChange={(e) => set('includes', e.target.value)} /></Field>
              <Field label="SEO title" className="col-span-2"><input className={input} value={f.seoTitle ?? ''} onChange={(e) => set('seoTitle', e.target.value)} /></Field>
              <Field label="Meta description" className="col-span-2"><textarea className={input} rows={2} value={f.metaDescription ?? ''} onChange={(e) => set('metaDescription', e.target.value)} /></Field>
              <Field label="Sort order"><input type="number" className={input} value={f.sortOrder ?? 0} onChange={(e) => set('sortOrder', Number(e.target.value))} /></Field>
              <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={f.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Visible in store</label>
            </div>
            <button onClick={saveBook} className="mt-4 w-full rounded-xl bg-gold py-3 font-semibold text-white hover:bg-gold-dark">Save</button>
          </div>
        </div>
      )}
    </div>
  );
}
