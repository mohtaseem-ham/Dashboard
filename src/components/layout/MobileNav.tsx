'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Target,
  MessageCircle,
  BarChart3,
  Truck,
  Trophy,
  Menu,
  X,
} from 'lucide-react';
import clsx from 'clsx';

/**
 * Mobile-only nav: hamburger button in the header that opens a slide-in drawer
 * with the same nav items as the desktop Sidebar. Hidden on lg+ where the
 * permanent Sidebar takes over.
 */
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

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [logoOk, setLogoOk] = useState(true);

  // Close the drawer whenever the route changes
  useEffect(() => { setOpen(false); }, [pathname]);

  // Lock body scroll while drawer is open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        className="lg:hidden inline-flex items-center justify-center rounded-lg border border-ink-200 p-2 text-ink-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 transition shrink-0"
      >
        <Menu size={18} />
      </button>

      {open && (
        <div
          className="lg:hidden fixed inset-0 z-[100] flex"
          data-export-hide="true"
          role="dialog"
          aria-modal="true"
        >
          <aside className="relative z-10 w-[78vw] max-w-[280px] h-[100dvh] bg-white shadow-2xl flex flex-col">
            <div className="px-4 py-3 border-b border-ink-100 flex items-center justify-between gap-2 shrink-0">
              {logoOk ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/logo.svg"
                  alt="Chattels & More"
                  className="h-8 w-auto object-contain max-w-[150px]"
                  onError={() => setLogoOk(false)}
                />
              ) : (
                <div className="text-sm font-semibold text-ink-900">Dashboard</div>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="p-2 text-ink-500 hover:text-ink-900 hover:bg-ink-50 rounded-md shrink-0"
              >
                <X size={20} />
              </button>
            </div>
            <nav className="px-2 py-3 flex-1 overflow-y-auto bg-white">
              {nav.map(({ href, label, icon: Icon }) => {
                const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className={clsx(
                      'flex items-center gap-3 px-3 py-3 my-0.5 rounded-lg text-sm font-medium transition',
                      active
                        ? 'bg-teal-600 text-white'
                        : 'text-ink-700 hover:bg-teal-50 hover:text-teal-700 active:bg-teal-100'
                    )}
                  >
                    <Icon size={18} className={active ? 'text-white' : 'text-ink-400'} strokeWidth={2} />
                    <span className="truncate">{label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="flex-1 bg-black/50"
          />
        </div>
      )}
    </>
  );
}
