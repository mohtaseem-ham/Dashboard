import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-[60vh] text-center">
      <div className="font-display text-6xl text-ink-300">404</div>
      <p className="text-ink-500 mt-2">Page not found</p>
      <Link href="/" className="mt-4 text-sm underline text-ink-700">Back to dashboard</Link>
    </div>
  );
}
