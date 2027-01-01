'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { Check, ChevronLeft, Download, FileText, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import { api } from '@/lib/api';
import { API_BASE_URL } from '@/lib/constants';
import { Book, useCart, discountPct, inr, galleryImages, splitLines } from '@/store/useCart';
import { BookCover } from '@/features/books/components/BookCover';
import { couponDiscount, lastDay, useOffer } from '@/lib/offer';

const COMMON_ROWS: [string, string][] = [
  ['Provider', 'UPSC with Eshwar'],
  ['Format', 'Digital PDF: searchable, with a clickable contents page and bookmarks'],
  ['Language', 'English'],
  ['Edition', '2027 edition · facts current to November 2026'],
  ['Access', 'Instant download after payment; read on phone, tablet or laptop'],
  ['Updates', 'Free corrigendum and update notes for this edition'],
  ['Licence', 'Personal copy: your mobile number is printed on every page; copying and sharing are blocked'],
  ['Refunds', 'As per our Refund Policy.'],
];

const FAQS: [string, string][] = [
  ['Is this a printed book?', 'It is a digital PDF, downloaded right after payment. Print editions will be announced on the website.'],
  ['Can I read it on my phone?', 'Yes. The PDF is searchable and has a clickable contents page, so you can jump to any chapter.'],
  ['Why is my mobile number on every page?', 'Each copy is licensed to its buyer. Your number is stamped on every page so the book cannot be shared or resold. Copying text and editing are also locked.'],
  ['Is the content up to date?', 'Facts are current to November 2026. Updates and corrections for this edition are free.'],
  ['Are the PYQs genuine?', 'Yes. All PYQs are taken from UPSC papers. Practice questions written by us are clearly marked "not a PYQ".'],
  ['Is this enough, or do I need other books?', 'Each subject pair (Book A + Book B) is designed to cover the full UPSC syllabus for that subject, checked against every past question.'],
  ['Do you offer mentorship?', 'Yes. UPSC with Eshwar offers one-to-one mentorship; message us on WhatsApp to know more.'],
];

function SampleModal({ book, onClose }: { book: Book; onClose: () => void }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', consent: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (f.name.trim().length < 2) return setErr('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Enter a valid email.');
    if (!/^[6-9]\d{9}$/.test(f.phone.trim())) return setErr('Enter a valid 10-digit mobile number.');
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/books/${encodeURIComponent(book.slug)}/sample`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message ?? 'Could not get the sample.');
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: `FREE_SAMPLE_${book.fileKey ?? book.slug}.pdf` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setDone(true);
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const input = 'w-full rounded-lg border border-slate-200 px-3.5 py-3 text-sm outline-none focus:ring-2 focus:ring-gold';
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-bold text-navy">Download free sample</h2><p className="text-sm text-slate-500 line-clamp-2">{book.title}{book.samplePages ? ` · ${book.samplePages} pages` : ''}</p></div>
          <button aria-label="Close" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        {done ? (
          <div className="mt-6 text-center">
            <Check className="mx-auto w-10 h-10 text-emerald-600" />
            <p className="mt-2 font-semibold">Your sample is downloading.</p>
            <p className="text-sm text-slate-500">We have also emailed you the link. Liked it? Get the full book below.</p>
            <button onClick={onClose} className="mt-4 rounded-xl bg-gold px-6 py-2.5 font-semibold text-white">Continue</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-5 space-y-3">
            <input className={input} placeholder="Full name" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <input className={input} placeholder="Email" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <input className={input} placeholder="10-digit mobile number" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" className="mt-1" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> Send me updates from UPSC with Eshwar
            </label>
            {err && <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-600">{err}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-gold py-3 font-bold text-white hover:bg-gold-dark disabled:opacity-60 inline-flex items-center justify-center gap-2">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Get free sample
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function BookDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const add = useCart((s) => s.add);
  const cartLines = useCart((s) => s.lines);
  const offer = useOffer();
  const coupon = useCart((s) => s.coupon);
  const setCoupon = useCart((s) => s.setCoupon);
  const [all, setAll] = useState<Book[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [img, setImg] = useState(0);
  const [sample, setSample] = useState(false);

  useEffect(() => { api<Book[]>('/books').then(setAll).catch((e) => setError(e.message)); }, []);

  const book = all?.find((b) => b.slug === slug);
  const bySlug = useMemo(() => new Map((all ?? []).map((b) => [b.slug, b])), [all]);
  const bundleBooks = (b?: Book) => (b?.bundleSlugs ?? '').split(',').map((s) => bySlug.get(s.trim())).filter(Boolean) as Book[];

  useEffect(() => {
    if (!book) return;
    document.title = book.seoTitle ?? `${book.title} | UPSC with Eshwar`;
    if (book.metaDescription) {
      let m = document.querySelector('meta[name="description"]');
      if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'description'); document.head.appendChild(m); }
      m.setAttribute('content', book.metaDescription);
    }
    setImg(0);
  }, [book]);

  if (error) return <div className="min-h-screen pt-32 text-center text-slate-500">{error} <Link href="/books" className="text-gold underline">Back to books</Link></div>;
  if (!all) return <div className="min-h-screen pt-32 max-w-5xl mx-auto px-4"><div className="h-96 rounded-2xl bg-slate-100 animate-pulse" /></div>;
  if (!book) return <div className="min-h-screen pt-32 text-center text-slate-500">Book not found. <Link href="/books" className="text-gold underline">Back to books</Link></div>;

  const bundle = book.kind === 'Bundle';
  const off = discountPct(book.price, book.mrp);
  const inCart = cartLines.some((l) => l.bookId === book.id);
  const images = bundle ? [book.imageUrl] : galleryImages(book);
  const contents = bundleBooks(book);
  // Combos that include this book: the smallest one is the natural "buy together" offer.
  const combos = bundle ? [] : all.filter((b) => b.kind === 'Bundle' && bundleBooks(b).some((x) => x.id === book.id)).sort((a, b) => bundleBooks(a).length - bundleBooks(b).length);
  const pair = combos[0];
  const pairOthers = pair ? bundleBooks(pair).filter((x) => x.id !== book.id) : [];

  const glance: [string, string][] = [
    ...(book.bookType ? [['Book', bundle ? `${contents.length} books` : `${book.exam ?? ''} · ${book.bookType}`] as [string, string]] : []),
    ...(book.pages ? [['Pages', bundle ? `${book.pages} in total` : String(book.pages)] as [string, string]] : []),
    ...(book.samplePages ? [['Free sample', `${book.samplePages} pages`] as [string, string]] : []),
    ...(pairOthers.length ? [['Best paired with', pairOthers.map((x) => x.title).join(', ')] as [string, string]] : []),
    ...COMMON_ROWS,
  ];

  const buy = () => { if (!inCart) add(book); router.push('/cart/checkout'); };

  return (
    <div className="min-h-screen bg-background pt-28 md:pt-32 pb-28 md:pb-20">
      <Toaster position="bottom-center" />
      {sample && <SampleModal book={book} onClose={() => setSample(false)} />}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link href="/books" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy mb-6">
          <ChevronLeft className="w-4 h-4" /> All books
        </Link>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12 bg-white rounded-3xl border border-slate-200 p-5 sm:p-8">
          {/* Gallery */}
          <div className="min-w-0">
            <div className="bg-slate-50 rounded-2xl p-4"><BookCover key={images[img]} src={images[img]} title={book.title} subtitle={book.bookType} /></div>
            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-5 gap-2">
                {images.map((src, i) => (
                  <button key={src} onClick={() => setImg(i)} aria-label={`Image ${i + 1}`} className={`rounded-lg border-2 bg-slate-50 p-1 ${i === img ? 'border-gold' : 'border-transparent'}`}>
                    <BookCover src={src} title={['Cover', 'Contents', 'Inside', 'Visuals', 'Revision'][i]} subtitle="" className="!p-1 !text-[8px]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Buy box */}
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2 mb-3">
              {book.badge && <span className="rounded-full bg-gold/10 px-3 py-1 text-xs font-bold text-gold">{book.badge}</span>}
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Edition 2027 · facts to Nov 2026</span>
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{bundle ? 'Bundle' : `${book.category} · ${book.exam} · ${book.bookType}`}</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-navy break-words">{book.title}</h1>
            {book.promise && <p className="mt-3 text-slate-700">{book.promise}</p>}

            <div className="mt-5 flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl font-bold text-slate-900">{inr(book.price)}</span>
              {off > 0 && <>
                <span className="text-lg text-slate-400 line-through">MRP {inr(book.mrp)}</span>
                <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-sm font-semibold text-emerald-700">Save {inr(book.mrp - book.price)}</span>
              </>}
            </div>
            <p className="mt-1 text-xs text-slate-500">Inclusive of all taxes · Digital PDF{book.pages ? ` · ${book.pages} pages` : ''} · Instant download</p>
            {offer && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#d8bd7a] bg-[#fdf7e6] px-4 py-3 text-sm text-[#3a2410]">
                <p><b className="text-[#a32a17]">{inr(book.price - couponDiscount(book.price, offer.percent))} with code {offer.code}</b><br />{offer.percent}% off till {lastDay(offer)}</p>
                <button onClick={() => setCoupon(offer.code)} disabled={coupon === offer.code} className="shrink-0 rounded-lg bg-black px-4 py-2 font-semibold text-[#f6d98b]">{coupon === offer.code ? 'Applied' : 'Apply'}</button>
              </div>
            )}

            <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-slate-200 bg-white p-3 md:static md:mt-6 md:border-0 md:p-0 md:gap-3">
              <button onClick={() => { if (inCart) return router.push('/cart'); add(book); toast.success('Added to cart'); }}
                className="rounded-xl border-2 border-navy py-3 font-semibold text-navy hover:bg-navy hover:text-white transition-colors">
                {inCart ? 'Go to cart' : 'Add to cart'}
              </button>
              <button onClick={buy} className="rounded-xl bg-gold py-3 font-semibold text-white hover:bg-gold-dark transition-colors">Buy now</button>
            </div>

            {!bundle && (
              <button onClick={() => setSample(true)} className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-navy hover:border-gold">
                <Download className="w-4 h-4" /> Download free sample{book.samplePages ? ` (${book.samplePages} pages)` : ''}
              </button>
            )}

            <div className="mt-5 space-y-2 text-sm text-slate-600">
              <p className="flex items-center gap-2"><FileText className="w-4 h-4 text-gold" /> Read on phone, tablet or laptop. Download again any time from My Orders.</p>
              <p className="flex items-center gap-2"><Lock className="w-4 h-4 text-gold" /> Your personal copy: your mobile number is printed on every page.</p>
              <p className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-gold" /> Secure payment via Razorpay · Invoice emailed instantly</p>
            </div>

            {pair && (
              <div className="mt-6 rounded-2xl border-2 border-dashed border-gold/50 bg-gold/5 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-gold">Buy together & save</p>
                <p className="mt-1 font-semibold text-navy">{pair.title}</p>
                <p className="text-sm text-slate-600">{inr(pair.price)} <span className="line-through text-slate-400">{inr(pair.mrp)}</span> · {pair.promise}</p>
                <div className="mt-3 flex gap-2">
                  <Link href={`/books/${pair.slug}`} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-navy">View</Link>
                  <button onClick={() => { add(pair); toast.success('Combo added to cart'); }} className="rounded-lg bg-navy px-3 py-2 text-sm font-semibold text-white hover:bg-gold">Add combo</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6 min-w-0">
            {book.description && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
                <h2 className="text-lg font-bold text-navy mb-3">About this {bundle ? 'bundle' : 'book'}</h2>
                <div className="space-y-3 text-slate-600 leading-relaxed">{book.description.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}</div>
              </section>
            )}
            {bundle && contents.length > 0 && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
                <h2 className="text-lg font-bold text-navy mb-3">What&apos;s inside ({contents.length} books)</h2>
                <ul className="divide-y divide-slate-100">
                  {contents.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                      <Link href={`/books/${b.slug}`} className="text-sm font-medium text-slate-800 hover:text-gold">{b.title} <span className="text-slate-400">· {b.bookType}</span></Link>
                      <span className="text-sm text-slate-400 line-through shrink-0">{inr(b.mrp)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!bundle && splitLines(book.features).length > 0 && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
                <h2 className="text-lg font-bold text-navy mb-3">What you get</h2>
                <ul className="grid sm:grid-cols-2 gap-2.5">
                  {splitLines(book.features).map((x) => <li key={x} className="flex gap-2 text-sm text-slate-700"><Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />{x}</li>)}
                </ul>
              </section>
            )}
            {!bundle && splitLines(book.includes).length > 0 && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
                <h2 className="text-lg font-bold text-navy mb-3">Chapters inside</h2>
                <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-slate-700">
                  {splitLines(book.includes).map((x, i) => (
                    <li key={x} className="flex gap-2"><span className="w-5 shrink-0 text-right font-semibold text-gold">{i + 1}.</span><span>{x}</span></li>
                  ))}
                </ol>
              </section>
            )}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
              <h2 className="text-lg font-bold text-navy mb-3">FAQs</h2>
              <div className="divide-y divide-slate-100">
                {FAQS.map(([q, a]) => (
                  <details key={q} className="py-3 group"><summary className="cursor-pointer font-medium text-slate-800">{q}</summary><p className="mt-2 text-sm text-slate-600">{a}</p></details>
                ))}
              </div>
            </section>
          </div>

          <aside className="h-fit bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-navy mb-3">{bundle ? 'Bundle' : 'Book'} at a glance</h2>
            <dl className="text-sm divide-y divide-slate-100">
              {glance.map(([k, v]) => (
                <div key={k} className="grid grid-cols-3 gap-2 py-2"><dt className="text-slate-500">{k}</dt><dd className="col-span-2 text-slate-800">{k === 'Refunds' ? <>{v} <Link href="/refund" className="text-gold underline">Policy</Link></> : v}</dd></div>
              ))}
            </dl>
          </aside>
        </div>
      </div>
    </div>
  );
}
