import type { PdfItem } from './pdfLayout';

/**
 * Lecture des fragments de texte d'un PDF avec pdf.js (Mozilla, Apache-2.0), page par page.
 * Le module pdf.js est injecté pour pouvoir exécuter la même fonction dans l'application
 * (composant DOM) et dans les tests sous Node.
 */

type TextItem = { str: string; transform: number[]; width: number };
type PdfJs = {
  getDocument: (src: { data: Uint8Array; isEvalSupported?: boolean; disableFontFace?: boolean; useSystemFonts?: boolean }) => {
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: unknown[] }>; cleanup: () => void }>;
    }>;
    destroy: () => Promise<void>;
  };
};

export const MAX_PDF_PAGES = 300;

export async function extractPdfItems(pdfjs: PdfJs, data: Uint8Array, onProgress?: (done: number, total: number) => void): Promise<{ pages: PdfItem[][]; numPages: number }> {
  const task = pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false });
  const doc = await task.promise;
  const total = Math.min(doc.numPages, MAX_PDF_PAGES);
  const pages: PdfItem[][] = [];
  try {
    for (let n = 1; n <= total; n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items: PdfItem[] = [];
      for (const raw of content.items) {
        const it = raw as TextItem;
        if (typeof it.str !== 'string' || !Array.isArray(it.transform)) continue;
        const [a, b, , d, e, f] = it.transform;
        const size = Math.hypot(a, b) || Math.abs(d) || 10;
        items.push({ str: it.str, x: e, y: f, size, width: it.width });
      }
      pages.push(items);
      page.cleanup();
      onProgress?.(n, total);
    }
  } finally {
    await task.destroy();
  }
  return { pages, numPages: doc.numPages };
}

/** Décode du base64 (transmis par le pont natif → WebView) en octets. */
export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}
