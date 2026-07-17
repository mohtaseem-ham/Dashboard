'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Target,
  MessageCircle,
  BarChart3,
  Truck,
  Trophy,
} from 'lucide-react';
import clsx from 'clsx';

const nav = [
  { href: '/',           label: 'Executive Summary',     icon: LayoutDashboard },
  { href: '/sales',      label: 'Ecommerce Sales',       icon: ShoppingCart },
  { href: '/products',   label: 'Products & Categories', icon: Package },
  { href: '/targets',    label: 'Targets vs Achieved',   icon: Target },
  { href: '/chat',       label: 'Chat Sales & Leads',    icon: MessageCircle },
  { href: '/recap',      label: 'Quarterly Recap',       icon: Trophy },
  { href: '/ga4',        label: 'Website Analytics',     icon: BarChart3 },
  { href: '/operations', label: 'Operations',            icon: Truck },
];

export function Sidebar() {
  const pathname = usePathname();
  const [logoOk, setLogoOk] = useState(true);
  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-ink-100 bg-white sticky top-0 h-screen">
      <div className="px-5 py-4 border-b border-ink-100">
        <div className="flex items-center gap-3">
          {logoOk ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/logo.svg"
              alt="Chattels & More"
              className="h-10 w-auto object-contain max-w-[200px]"
              onError={() => setLogoOk(false)}
            />
          ) : (
            <>
              <div className="w-9 h-9 rounded-md bg-teal-600 flex items-center justify-center text-white font-semibold text-sm">EX</div>
              <div>
                <div className="text-sm font-semibold text-ink-900 leading-tight">Executive</div>
                <div className="text-[11px] uppercase tracking-[0.18em] text-teal-700">Dashboard</div>
              </div>
            </>
          )}
        </div>
      </div>
      <nav className="px-3 py-4 flex-1 overflow-y-auto">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 my-0.5 rounded-lg text-sm transition font-medium',
                active
                  ? 'bg-teal-600 text-white shadow-card'
                  : 'text-ink-600 hover:bg-teal-50 hover:text-teal-700'
              )}
            >
              <Icon size={16} className={active ? 'text-teal-100' : 'text-ink-400'} strokeWidth={2} />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="px-5 py-3 border-t border-ink-100 text-[11px] text-ink-400">
        Live · auto-refresh every {Math.round(Number(process.env.NEXT_PUBLIC_REFRESH_INTERVAL || 600) / 60) || 0} min
      </div>
    </aside>
  );
}
