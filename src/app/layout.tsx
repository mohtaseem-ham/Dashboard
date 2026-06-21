import './globals.css';
import type { Metadata } from 'next';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { FilterProvider } from '@/components/filters/FilterContext';
import { DataProvider } from '@/components/filters/DataContext';

export const metadata: Metadata = {
  title: 'Ecommerce Executive Dashboard',
  description: 'Live ecommerce KPIs, sales, products, chat & GA4 — wired to Google Sheets.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DataProvider>
          <FilterProvider>
            <div className="min-h-screen flex bg-ink-50">
              <Sidebar />
              <div className="flex-1 flex flex-col min-w-0">
                <Header />
                <main className="flex-1 px-4 md:px-8 py-6">{children}</main>
              </div>
            </div>
          </FilterProvider>
        </DataProvider>
      </body>
    </html>
  );
}
