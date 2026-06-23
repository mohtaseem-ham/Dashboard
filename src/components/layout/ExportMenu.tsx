'use client';

import { useState, useRef, useEffect } from 'react';
import { Download, FileImage, FileText, Loader2 } from 'lucide-react';
import clsx from 'clsx';

/**
 * Download the current dashboard page as PNG or PDF.
 *
 * Notes on CORS:
 *  - The Products page renders cross-origin <img> tags (Chattels CDN). Browsers
 *    refuse to read their pixels into a canvas, so html-to-image fails.
 *  - Google Fonts loaded via @import are also subject to CORS; we pass
 *    `skipFonts: true` so the snapshot falls back to local system fonts.
 *  - Cross-origin images are filtered out and a placeholder shape stays in
 *    their place. All text, KPI numbers, and charts still render correctly.
 */
export function ExportMenu() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<null | 'png' | 'pdf'>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  /** Wait for every <img> inside the node to finish loading (or fail). */
  async function waitForImages(root: HTMLElement) {
    const imgs = Array.from(root.querySelectorAll('img')) as HTMLImageElement[];
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          // Safety timeout — don't block the export forever on a slow CDN.
          setTimeout(done, 5000);
        });
      })
    );
  }

  async function snapshot(): Promise<string> {
    const main = document.querySelector('main');
    if (!main) throw new Error('Could not find dashboard content (#main)');
    await waitForImages(main as HTMLElement);
    const { toPng } = await import('html-to-image');

    return toPng(main as HTMLElement, {
      backgroundColor: '#f6f8f9',
      pixelRatio: 2,
      cacheBust: true,
      skipFonts: true,             // ← avoids Google Fonts CORS failure
      filter: (node) => {
        if (!(node instanceof HTMLElement)) return true;
        if (node.dataset?.exportHide === 'true') return false;
        // Product images now route through /api/image-proxy (same-origin), so
        // they're safe to capture. Only skip images that are still external
        // (e.g. third-party widgets injected later).
        if (node.tagName === 'IMG') {
          const src = (node as HTMLImageElement).src || '';
          const isSameOrigin = src.startsWith(window.location.origin) || src.startsWith('/');
          const isDataUrl = src.startsWith('data:');
          const isProxied = src.includes('/api/image-proxy');
          if (!isSameOrigin && !isDataUrl && !isProxied) return false;
        }
        return true;
      },
    });
  }

  function defaultName(ext: string) {
    const path = (window.location.pathname || '/').replace(/\//g, '_') || '_home';
    return `dashboard${path}-${new Date().toISOString().slice(0, 10)}.${ext}`;
  }

  function describeError(e: unknown): string {
    if (e instanceof Error) {
      return e.message || e.name || 'Unknown error';
    }
    if (typeof e === 'string') return e;
    try { return JSON.stringify(e); } catch { return String(e); }
  }

  async function exportPng() {
    try {
      setBusy('png');
      const dataUrl = await snapshot();
      const link = document.createElement('a');
      link.download = defaultName('png');
      link.href = dataUrl;
      link.click();
    } catch (e) {
      const msg = describeError(e);
      console.error('PNG export failed:', msg, e);
      alert(`Could not generate PNG.\n\nReason: ${msg}\n\nTip: try the Executive Summary page first — the Products page has external images that some browsers block.`);
    } finally {
      setBusy(null);
      setOpen(false);
    }
  }

  async function exportPdf() {
    try {
      setBusy('pdf');
      const dataUrl = await snapshot();
      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load snapshot image'));
      });
      const { default: jsPDF } = await import('jspdf');

      // ── A4 landscape with comfortable margins ──
      const pageWidth = 297;   // mm
      const pageHeight = 210;  // mm
      const marginX = 10;
      const marginY = 10;
      const footerH = 6;
      const usableWidth = pageWidth - marginX * 2;
      const usableHeight = pageHeight - marginY * 2 - footerH;

      // Scale: fit image width to usable width
      const mmPerPx = usableWidth / img.width;
      const pageCount = Math.max(1, Math.ceil((img.height * mmPerPx) / usableHeight));
      const pxPerPage = usableHeight / mmPerPx; // image pixels per page

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      // Source canvas — drawn once, sliced into pages
      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = img.width;
      sourceCanvas.height = img.height;
      const ctx = sourceCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      ctx.drawImage(img, 0, 0);

      const generatedAt = new Date().toLocaleString();
      const pageLabel = (window.location.pathname.replace(/\//g, '').toUpperCase()) || 'EXECUTIVE SUMMARY';

      for (let p = 0; p < pageCount; p++) {
        if (p > 0) pdf.addPage();

        const sliceY = p * pxPerPage;
        const sliceH = Math.min(pxPerPage, img.height - sliceY);

        // Slice this page's portion
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = img.width;
        sliceCanvas.height = sliceH;
        const sliceCtx = sliceCanvas.getContext('2d');
        if (!sliceCtx) throw new Error('Slice canvas context unavailable');
        sliceCtx.drawImage(sourceCanvas, 0, sliceY, img.width, sliceH, 0, 0, img.width, sliceH);

        const sliceDataUrl = sliceCanvas.toDataURL('image/png');
        const sliceHeightMm = sliceH * mmPerPx;

        pdf.addImage(sliceDataUrl, 'PNG', marginX, marginY, usableWidth, sliceHeightMm, undefined, 'FAST');

        // Footer
        pdf.setFontSize(8);
        pdf.setTextColor(140);
        pdf.text(
          pageLabel || 'Dashboard',
          marginX,
          pageHeight - 4,
        );
        pdf.text(
          `Page ${p + 1} of ${pageCount}`,
          pageWidth / 2,
          pageHeight - 4,
          { align: 'center' }
        );
        pdf.text(
          `Generated ${generatedAt}`,
          pageWidth - marginX,
          pageHeight - 4,
          { align: 'right' }
        );
      }

      pdf.save(defaultName('pdf'));
    } catch (e) {
      const msg = describeError(e);
      console.error('PDF export failed:', msg, e);
      alert(`Could not generate PDF.\n\nReason: ${msg}\n\nTip: try the Executive Summary page first — the Products page has external images that some browsers block.`);
    } finally {
      setBusy(null);
      setOpen(false);
    }
  }

  return (
    <div className="relative" ref={ref} data-export-hide="true">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={busy != null}
        className="inline-flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 transition disabled:opacity-60"
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
        Export
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1.5 bg-white border border-ink-100 rounded-md shadow-cardHover py-1 z-30 min-w-[180px]">
          <button
            type="button"
            onClick={exportPng}
            disabled={busy != null}
            className={clsx(
              'w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-teal-50 hover:text-teal-700',
              busy === 'png' && 'opacity-60'
            )}
          >
            <FileImage size={14} /> Download as PNG
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={busy != null}
            className={clsx(
              'w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-teal-50 hover:text-teal-700',
              busy === 'pdf' && 'opacity-60'
            )}
          >
            <FileText size={14} /> Download as PDF
          </button>
        </div>
      )}
    </div>
  );
}
