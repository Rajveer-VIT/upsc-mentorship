'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** /dashboard has no page of its own: customers land on My Orders, admins on the Admin Panel. */
export default function DashboardHome() {
  const router = useRouter();
  useEffect(() => {
    const role = localStorage.getItem('user_role') || localStorage.getItem('userRole');
    router.replace(role === 'Admin' ? '/dashboard/admin' : '/dashboard/orders');
  }, [router]);
  return <div className="max-w-4xl mx-auto px-4 py-8"><div className="h-40 rounded-2xl bg-slate-100 animate-pulse" /></div>;
}
