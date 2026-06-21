'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-xl2 bg-white border border-danger-500/30 p-6 shadow-card">
      <div className="font-display text-lg text-danger-700">Something went wrong</div>
      <pre className="mt-2 text-xs text-ink-600 whitespace-pre-wrap">{error.message}</pre>
      <button onClick={reset} className="mt-3 px-3 py-1.5 rounded-lg bg-ink-900 text-white text-sm">Try again</button>
    </div>
  );
}
