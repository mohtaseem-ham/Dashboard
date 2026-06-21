import { NextResponse } from 'next/server';
import { fetchGa4 } from '@/lib/ga4/client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function defaultRange(): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(end.getTime() - 29 * 86400000);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const startDate = url.searchParams.get('startDate') || defaultRange().startDate;
  const endDate = url.searchParams.get('endDate') || defaultRange().endDate;
  try {
    const data = await fetchGa4({ startDate, endDate });
    return NextResponse.json({ ok: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
