'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { CheckCircle2, FileText, Search, ShoppingCart } from 'lucide-react';
import { api } from '@/lib/api';
import { Book, useCart, discountPct, inr } from '@/store/useCart';
import { BookCover } from '@/features/books/components/BookCover';
import { OfferBanner } from '@/features/books/components/OfferBanner';

const PROOF = [
  ['PYQ-first', 'every chapter opens with what UPSC has actually asked from it.'],
  ['Every PYQ solved', 'Prelims PYQs with option-wise explanations; Mains PYQs with full model answers within the word limit.'],
  ['Simple language', 'written to be understood in one reading and reproduced in the exam.'],
  ['Original diagrams and maps', 'drawn for this series; maps of India follow the official boundary.'],
  ['Current to November 2026', 'latest schemes, reports, COPs, counts and judgments.'],
  ['No dumping', 'practice questions are clearly marked "not a PYQ", and corrected answer keys are listed openly.'],
];

function BookCard({ book }: { book: Book }) {
  const add = useCart((s) => s.add);
  const inCart = useCart((s) => s.lines.some((l) => l.bookId === book.id));
  const router = useRouter();
  const off = discountPct(book.price, book.mrp);
  const bundle = book.kind === 'Bundle';

  return (
    <div className="group flex flex-col rounded-2xl bg-white border border-slate-200 overflow-hidden hover:shadow-xl transition-shadow">
      <Link href={`/books/${book.slug}`} className="relative block bg-slate-50 p-3 sm:p-4">
        {book.badge && <span className="mb-2.5 inline-block rounded-full bg-gold px-2.5 py-1 text-[10px] sm:text-xs font-bold text-white">{book.badge}</span>}
        <BookCover flat src={book.imageUrl} title={book.title} subtitle={book.bookType} className="transition-transform group-hover:scale-[1.03]" />
      </Link>
      <div className="flex flex-1 flex-col p-4 sm:p-5 border-t border-slate-100">
        <p className="text-[11px] font-bold uppercase tracking-wider text-gold line-clamp-1">{bundle ? (book.bookType === 'Combo' ? `Combo · ${book.badge ?? ''}` : `Bundle · ${book.badge ?? ''}`) : `${book.exam ?? ''} · ${book.bookType ?? ''}`}</p>
        <Link href={`/books/${book.slug}`} className="mt-1 text-sm sm:text-base font-semibold text-slate-900 line-clamp-2 min-h-[2.75rem] hover:text-gold">
          {book.title}
        </Link>
        {book.promise && <p className="mt-1 hidden sm:block text-xs text-slate-500 line-clamp-2">{book.promise}</p>}
        <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><FileText className="w-3.5 h-3.5" /> PDF{book.pages ? ` · ${book.pages} pages` : ''}</p>
        <div className="mt-3 flex items-baseline gap-2 flex-wrap">
          <span className="text-lg sm:text-xl font-bold text-slate-900">{inr(book.price)}</span>
          {off > 0 && <span className="text-sm text-slate-400 line-through">{inr(book.mrp)}</span>}
          {off > 0 && <span className="text-xs font-semibold text-emerald-700">{off}% off</span>}
        </div>
        <div className="mt-auto pt-4">
          <button
            onClick={() => { if (inCart) return router.push('/cart'); add(book); toast.success('Added to cart'); }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-gold transition-colors"
          >
            <ShoppingCart className="w-4 h-4" /> {inCart ? 'Go to cart' : 'Add to cart'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BooksPage() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [exam, setExam] = useState<'All' | 'Prelims' | 'Mains' | 'Bundles'>('All');
  const [subject, setSubject] = useState('All');
  const [sort, setSort] = useState('relevance');

  useEffect(() => {
    document.title = 'UPSC Books PDF 2027: Notes + PYQs | UPSC with Eshwar';
    api<Book[]>('/books').then(setBooks).catch((e) => setError(e.message));
  }, []);

  const all = books ?? [];
  const singles = all.filter((b) => b.kind !== 'Bundle');
  // Big bundles first, then the subject combos (Book A + Book B).
  const bundles = all.filter((b) => b.kind === 'Bundle').sort((a, b) => Number(b.bookType === 'Bundle') - Number(a.bookType === 'Bundle'));

  const subjects = useMemo(() => ['All', ...Array.from(new Set(singles.map((b) => b.category).filter(Boolean) as string[]))], [singles]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const base = exam === 'Bundles' ? bundles : singles.filter((b) => exam === 'All' || b.exam === exam);
    const list = base.filter(
      (b) => (exam === 'Bundles' || subject === 'All' || b.category === subject) &&
        (!term || [b.title, b.category, b.bookType, b.exam].some((v) => (v ?? '').toLowerCase().includes(term)))
    );
    const sorters: Record<string, (a: Book, b: Book) => number> = {
      priceAsc: (a, b) => a.price - b.price,
      priceDesc: (a, b) => b.price - a.price,
      discount: (a, b) => discountPct(b.price, b.mrp) - discountPct(a.price, a.mrp),
    };
    return sorters[sort] ? [...list].sort(sorters[sort]) : list;
  }, [singles, bundles, q, exam, subject, sort]);

  return (
    <div className="min-h-screen bg-[#EEF3FB] pt-28 md:pt-32 pb-20">
      <Toaster position="bottom-center" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <OfferBanner className="mb-6" />

        {/* Brand positioning */}
        <section className="mb-10 rounded-3xl bg-navy text-white p-6 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold mb-3">UPSC with Eshwar · Book Store · Edition 2027</p>
          <h1 className="text-3xl md:text-5xl font-serif font-bold">One subject. Two books. Everything UPSC asks.</h1>
          <p className="mt-4 max-w-3xl text-white/80">
            Every UPSC with Eshwar subject comes as a pair: <b className="text-white">Book A</b> teaches the full syllabus in simple language with original diagrams,
            and <b className="text-white">Book B</b> solves every past question UPSC has asked on it. Read a chapter of Book A, then test yourself on the same chapter in Book B.
          </p>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PROOF.map(([h, t]) => (
              <p key={h} className="flex gap-2 text-sm text-white/80"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-gold" /><span><b className="text-white">{h}:</b> {t}</span></p>
            ))}
          </div>
          <p className="mt-6 text-xs text-white/60">Digital PDF · instant download after payment · free sample for every book · licensed to you (your mobile number on every page)</p>
        </section>

        <div className="mb-6 flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(['All', 'Prelims', 'Mains', 'Bundles'] as const).map((e) => (
              <button key={e} onClick={() => setExam(e)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold border ${exam === e ? 'bg-gold text-white border-gold' : 'bg-white text-slate-600 border-slate-200'}`}>
                {e === 'Bundles' ? 'Bundles & combos' : e}
              </button>
            ))}
          </div>
          <div className="relative md:ml-auto w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search book, subject, Book A / B" aria-label="Search books"
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-gold" />
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="relevance">Sort: Recommended</option>
            <option value="priceAsc">Price: Low to High</option>
            <option value="priceDesc">Price: High to Low</option>
            <option value="discount">Biggest Discount</option>
          </select>
        </div>

        {exam !== 'Bundles' && subjects.length > 2 && (
          <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
            {subjects.map((c) => (
              <button key={c} onClick={() => setSubject(c)}
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs sm:text-sm font-medium border ${subject === c ? 'bg-navy text-white border-navy' : 'bg-white text-slate-600 border-slate-200'}`}>
                {c}
              </button>
            ))}
          </div>
        )}

        {exam === 'Bundles' && (
          <p className="mb-6 rounded-2xl bg-white border border-slate-200 p-4 text-sm text-slate-600">
            Most aspirants buy five books for one subject and still feel something is missing. A UPSC with Eshwar bundle gives you one notes book and one PYQ book per subject,
            written in the same style and the same chapter order, so you always know where to look.
          </p>
        )}

        {error && <p className="rounded-xl bg-red-50 p-4 text-red-600">{error}</p>}

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
          {books === null && !error
            ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-80 sm:h-96 rounded-2xl bg-white animate-pulse" />)
            : filtered.map((b) => <BookCard key={b.id} book={b} />)}
        </div>

        {books && filtered.length === 0 && <p className="text-center text-slate-500 py-16">No books found.</p>}
      </div>
    </div>
  );
}
