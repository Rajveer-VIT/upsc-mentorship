'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** A digital (PDF) book or a bundle of books. */
export interface Book {
  id: string;
  title: string;
  slug: string;
  author: string;
  publisher?: string;
  category?: string;
  description?: string;
  imageUrl: string;
  price: number;
  mrp: number;
  stock: number;
  isActive: boolean;
  kind?: 'Book' | 'Bundle';
  bookType?: string;
  exam?: string;
  badge?: string;
  promise?: string;
  features?: string;
  includes?: string;
  pages?: number;
  samplePages?: number;
  fileFolder?: string;
  fileKey?: string;
  bundleSlugs?: string;
  seoTitle?: string;
  metaDescription?: string;
  sortOrder?: number;
}

export interface CartLine {
  bookId: string;
  title: string;
  imageUrl: string;
  price: number;
  mrp: number;
  stock: number;
  quantity: number; // always 1 for digital books
  bookType?: string;
}

interface CartState {
  lines: CartLine[];
  coupon?: string; // applied code; only counts while that offer is running (see lib/offer.ts)
  setCoupon: (code?: string) => void;
  add: (b: Book, qty?: number) => void;
  setQty: (bookId: string, qty: number) => void;
  remove: (bookId: string) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      setCoupon: (coupon) => set({ coupon }),
      add: (b) =>
        set((s) =>
          s.lines.some((l) => l.bookId === b.id)
            ? s
            : { lines: [...s.lines, { bookId: b.id, title: b.title, imageUrl: b.imageUrl, price: b.price, mrp: b.mrp, stock: 1, quantity: 1, bookType: b.kind === 'Bundle' ? 'Bundle' : b.bookType }] }
        ),
      setQty: () => {}, // digital: one licence per book
      remove: (bookId) => set((s) => ({ lines: s.lines.filter((l) => l.bookId !== bookId) })),
      clear: () => set({ lines: [], coupon: undefined }),
    }),
    {
      name: 'upsc_cart',
      version: 2,
      migrate: () => ({ lines: [] }) as unknown as CartState, // drop old physical-book carts
    }
  )
);

export const FREE_SHIPPING_ABOVE = 0; // digital: no shipping
export const SHIPPING_FEE = 0;

export function cartTotals(lines: CartLine[]) {
  const subtotal = lines.reduce((s, l) => s + l.price, 0);
  const mrpTotal = lines.reduce((s, l) => s + l.mrp, 0);
  return { subtotal, mrpTotal, savings: mrpTotal - subtotal, shipping: 0, total: subtotal, count: lines.length };
}

/** @deprecated physical delivery estimate (kept for old imports). */
export const deliveryBy = (days = 5) =>
  new Date(Date.now() + days * 86400000).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export const discountPct = (price: number, mrp: number) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Gallery images 1–5 for a book, from frontend/public/books/<folder>/. */
const GALLERY = ['cover', 'contents', 'inside', 'visuals', 'revision'];
export const galleryImages = (b: Pick<Book, 'fileFolder' | 'fileKey' | 'imageUrl'>) =>
  b.fileFolder && b.fileKey ? GALLERY.map((g, i) => `/books/${b.fileFolder}/${i + 1}_${g}_${b.fileKey}.jpg`) : [b.imageUrl];

/** Portrait front cover (0_book_cover_*) that sits next to a book's 3D gallery image (1_cover_*). Other URLs are unchanged. */
export const flatCover = (url: string) => (url ?? '').replace('/1_cover_', '/0_book_cover_');

export const splitLines = (s?: string) => (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
