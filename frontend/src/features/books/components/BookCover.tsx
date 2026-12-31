'use client';

import React, { useState } from 'react';
import { flatCover } from '@/store/useCart';

/**
 * Book image with a branded fallback (until the gallery JPGs are uploaded to /public/books/<folder>/).
 * `flat` shows the portrait front cover (listings, cart, orders) instead of the square gallery image.
 */
export function BookCover({ src, title, subtitle, flat = false, className = '' }: { src: string; title: string; subtitle?: string; flat?: boolean; className?: string }) {
  const [failed, setFailed] = useState(!src);
  const shape = flat ? 'aspect-[3/4]' : 'aspect-square';
  if (failed) {
    return (
      <div className={`${shape} w-full flex flex-col justify-between rounded-xl bg-gradient-to-br from-navy to-[#1e3a6e] p-4 text-left text-white ${className}`}>
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">UPSC with Eshwar</span>
        <span className="font-serif text-sm sm:text-base font-bold leading-snug line-clamp-4">{title}</span>
        <span className="text-[11px] text-white/70">{subtitle ?? 'Edition 2027'}</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={flat ? flatCover(src) : src} alt={`${title} – UPSC with Eshwar, Edition 2027`} loading="lazy" onError={() => setFailed(true)} className={`${shape} w-full object-contain ${className}`} />;
}
