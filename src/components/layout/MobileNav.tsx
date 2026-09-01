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
        <div className="lg:hidden fixed inset-0 z-50" data-export-hide="true">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <aside className="relative w-64 max-w-[85vw] h-full bg-white shadow-xl flex flex-col">
            <div className="px-5 py-4 border-b border-ink-100 flex items-center justify-between gap-3">
              {logoOk ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/logo.svg"
                  alt="Chattels & More"
                  className="h-8 w-auto object-contain max-w-[160px]"
                  onError={() => setLogoOk(false)}
                />
              ) : (
                <div className="text-sm font-semibold text-ink-900">Dashboard</div>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="p-1.5 text-ink-500 hover:text-ink-900 hover:bg-ink-50 rounded-md"
              >
                <X size={18} />
              </button>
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
              Tap outside to close
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
